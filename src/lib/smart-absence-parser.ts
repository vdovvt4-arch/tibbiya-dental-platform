import "server-only";
import * as XLSX from "xlsx";
import JSZip from "jszip";
import { extractText } from "unpdf";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAbsenceThresholds, getAbsenceWarning } from "@/lib/absence";
import { getLocalAiMemory, learnStudentNameAliases } from "@/lib/local-ai-engine";
import { normalizeArabicName } from "@/lib/text-utils";
import type { AttendanceStatus } from "@/lib/types";

export { normalizeArabicName };

export interface ParsedAbsenceEntry {
  rawLine: string;
  name: string;
  universityId: string | null;
  status: AttendanceStatus;
}

export interface StudentCandidate {
  id: string;
  full_name: string | null;
  email: string | null;
  university_id: string | null;
  section: string | null;
}

export interface AbsenceDistributionReport {
  sessionId: string;
  sessionTitle: string;
  subjectName: string;
  totalRows: number;
  matchedCount: number;
  notifiedCount: number;
  unmatchedCount: number;
  matched: {
    studentId: string;
    fullName: string;
    universityId: string | null;
    status: AttendanceStatus;
    totalAbsent: number;
    warningLabel: string | null;
  }[];
  unmatched: {
    rawLine: string;
    name: string;
    universityId: string | null;
  }[];
}

function detectStatusFromText(text: string): AttendanceStatus {
  const lower = normalizeArabicName(text);
  if (/(مجاز|اجازه|عذر|excused|sick)/.test(lower)) return "excused";
  if (/(متاخر|تاخير|late)/.test(lower)) return "late";
  if (/(حاضر|حضور|present|attended)/.test(lower)) return "present";
  return "absent";
}

function isHeaderOrNoise(line: string): boolean {
  const n = normalizeArabicName(line);
  if (n.length < 2) return true;
  if (/^(الاسم|اسم الطالب|التسلسل|ت|الرقم الجامعي|الملاحظات|الحاله|الشعبه|القائمه|قائمه|name|student|id|status|date|page \d+)$/.test(n)) {
    return true;
  }
  return false;
}

function parseLineToEntry(line: string): ParsedAbsenceEntry | null {
  const cleaned = line
    .replace(/^\s*\d+\s*[-–.)\]]\s*/, "")
    .replace(/^[•●▪▫–—-]\s*/, "")
    .trim();

  if (!cleaned || isHeaderOrNoise(cleaned)) return null;

  const status = detectStatusFromText(cleaned);
  const idMatch = cleaned.match(/\b(\d{6,14})\b/);
  const universityId = idMatch ? idMatch[1] : null;

  const nameOnly = cleaned
    .replace(/\b\d{6,14}\b/g, " ")
    .replace(/\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b/g, " ")
    .replace(/(غائب|غياب|مجاز|إجازة|اجازة|متأخر|متاخر|حاضر|حضور|absent|excused|late|present)/gi, " ")
    .replace(/[,;|/\\]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!nameOnly && !universityId) return null;

  return {
    rawLine: line.trim(),
    name: nameOnly,
    universityId,
    status,
  };
}

function parseSpreadsheetBuffer(buffer: ArrayBuffer): ParsedAbsenceEntry[] {
  const wb = XLSX.read(buffer, { type: "array" });
  const entries: ParsedAbsenceEntry[] = [];

  for (const sheetName of wb.SheetNames.slice(0, 3)) {
    const sheet = wb.Sheets[sheetName];
    if (!sheet) continue;
    const rows = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(sheet, {
      header: 1,
      defval: "",
    });
    if (rows.length === 0) continue;

    // البحث عن صف العناوين في أول 5 صفوف
    let headerIdx = -1;
    let nameCol = -1;
    let idCol = -1;
    let statusCol = -1;

    for (let r = 0; r < Math.min(rows.length, 5); r++) {
      const row = rows[r].map((c) => normalizeArabicName(String(c ?? "")));
      const foundName = row.findIndex((c) => /(الاسم|اسم الطالب|اسم|student|name)/.test(c));
      const foundId = row.findIndex((c) => /(الرقم الجامعي|رقم الهويه|باركود|university|id|barcode)/.test(c));
      const foundStatus = row.findIndex((c) => /(الحاله|غياب|الحضور|status|absence)/.test(c));

      if (foundName !== -1 || foundId !== -1) {
        headerIdx = r;
        nameCol = foundName;
        idCol = foundId;
        statusCol = foundStatus;
        break;
      }
    }

    const startRow = headerIdx >= 0 ? headerIdx + 1 : 0;
    for (let r = startRow; r < rows.length; r++) {
      const cells = rows[r].map((c) => String(c ?? "").trim()).filter(Boolean);
      if (cells.length === 0) continue;

      if (headerIdx >= 0) {
        const rawRow = rows[r];
        const nameVal = nameCol >= 0 ? String(rawRow[nameCol] ?? "").trim() : "";
        const idRaw = idCol >= 0 ? String(rawRow[idCol] ?? "").trim() : "";
        const statusRaw = statusCol >= 0 ? String(rawRow[statusCol] ?? "").trim() : "";

        const idMatch = idRaw.match(/\d{5,14}/);
        const universityId = idMatch ? idMatch[0] : null;
        const cleanName = nameVal.replace(/^\d+\s*[-.)]\s*/, "").trim();

        if (!cleanName && !universityId) continue;
        if (isHeaderOrNoise(cleanName)) continue;

        entries.push({
          rawLine: cells.join(" | "),
          name: cleanName,
          universityId,
          status: statusRaw ? detectStatusFromText(statusRaw) : "absent",
        });
      } else {
        const parsed = parseLineToEntry(cells.join(" "));
        if (parsed) entries.push(parsed);
      }
    }
  }

  return entries;
}

export async function parseAbsenceFile(
  buffer: ArrayBuffer,
  fileName: string,
  mimeType?: string | null,
): Promise<ParsedAbsenceEntry[]> {
  const lower = fileName.toLowerCase();
  const mime = (mimeType ?? "").toLowerCase();

  if (
    lower.endsWith(".xlsx") ||
    lower.endsWith(".xls") ||
    lower.endsWith(".csv") ||
    mime.includes("spreadsheet") ||
    mime.includes("excel") ||
    mime.includes("csv")
  ) {
    return parseSpreadsheetBuffer(buffer);
  }

  let text = "";
  if (lower.endsWith(".pdf") || mime.includes("pdf")) {
    const res = await extractText(new Uint8Array(buffer), { mergePages: true });
    text = Array.isArray(res.text) ? res.text.join("\n") : String(res.text ?? "");
  } else if (lower.endsWith(".docx") || mime.includes("wordprocessingml")) {
    const zip = await JSZip.loadAsync(buffer);
    const docXml = await zip.file("word/document.xml")?.async("string");
    if (docXml) {
      text = docXml
        .replace(/<\/w:tr>/gi, "\n")
        .replace(/<\/w:p>/gi, "\n")
        .replace(/<\/w:tc>/gi, " ")
        .replace(/<[^>]+>/g, "")
        .replace(/&amp;/g, "&");
    }
  } else {
    text = new TextDecoder("utf-8").decode(buffer);
  }

  const lines = text.split(/\r?\n/);
  const entries: ParsedAbsenceEntry[] = [];
  for (const line of lines) {
    const parsed = parseLineToEntry(line);
    if (parsed) entries.push(parsed);
  }
  return entries;
}

function matchCandidate(
  entry: ParsedAbsenceEntry,
  candidates: StudentCandidate[],
): StudentCandidate | null {
  // 1) مطابقة دقيقة بالرقم الجامعي
  if (entry.universityId) {
    const byId = candidates.find(
      (c) => c.university_id && c.university_id.trim() === entry.universityId,
    );
    if (byId) return byId;
  }

  const normEntry = normalizeArabicName(entry.name);
  if (!normEntry || normEntry.length < 3) return null;

  // 2) مطابقة دقيقة بالاسم الكامل المطبّع
  for (const c of candidates) {
    if (!c.full_name) continue;
    if (normalizeArabicName(c.full_name) === normEntry) return c;
  }

  // 3) مطابقة ذكية بالكلمات (تسامح مع اختلاف الهمزات أو الاسم الرباعي/الثلاثي)
  const entryTokens = normEntry.split(" ").filter((t) => t.length >= 2);
  if (entryTokens.length < 2) return null;

  let best: StudentCandidate | null = null;
  let bestScore = 0;
  let tie = false;

  for (const c of candidates) {
    if (!c.full_name) continue;
    const candTokens = normalizeArabicName(c.full_name)
      .split(" ")
      .filter((t) => t.length >= 2);
    if (candTokens.length === 0) continue;

    let overlap = 0;
    for (const t of entryTokens) {
      if (candTokens.includes(t)) overlap++;
    }

    const denom = Math.min(entryTokens.length, candTokens.length);
    const score = denom > 0 ? overlap / denom : 0;

    if (overlap >= 2 && score >= 0.72) {
      if (score > bestScore) {
        best = c;
        bestScore = score;
        tie = false;
      } else if (score === bestScore) {
        tie = true;
      }
    }
  }

  return tie ? null : best;
}

/**
 * تحليل ملف الغيابات ومطابقة الطلبة وتوزيع الغيابات والإشعارات تلقائياً
 */
export async function distributeAbsenceList(
  admin: SupabaseClient,
  opts: {
    subjectId: string;
    actorId: string;
    sessionTitle: string;
    sessionDate: string;
    isPractical?: boolean;
    fileBuffer: ArrayBuffer;
    fileName: string;
    mimeType?: string | null;
  },
): Promise<{ report?: AbsenceDistributionReport; error?: string }> {
  const entries = await parseAbsenceFile(opts.fileBuffer, opts.fileName, opts.mimeType);
  if (entries.length === 0) {
    return { error: "لم يتم العثور على أسماء أو أرقام جامعية صالحة داخل الملف المرفوع." };
  }

  const { data: subject } = await admin
    .from("subjects")
    .select("id, name, stage_id, course_type")
    .eq("id", opts.subjectId)
    .single();

  if (!subject) {
    return { error: "المادة المختارة غير موجودة" };
  }

  // جلب جميع طلبة المرحلة + المسجلين في المادة لضمان عدم ضياع أي طالب
  const [{ data: enrolledRows }, { data: stageStudents }] = await Promise.all([
    admin
      .from("enrollments")
      .select("student:profiles(id, full_name, email, university_id, section)")
      .eq("subject_id", opts.subjectId),
    admin
      .from("profiles")
      .select("id, full_name, email, university_id, section")
      .eq("role", "student")
      .eq("stage_id", subject.stage_id),
  ]);

  const candMap = new Map<string, StudentCandidate>();
  for (const r of enrolledRows ?? []) {
    const st = (Array.isArray(r.student) ? r.student[0] : r.student) as StudentCandidate | null;
    if (st?.id) candMap.set(st.id, st);
  }
  for (const st of stageStudents ?? []) {
    if (st?.id && !candMap.has(st.id)) {
      candMap.set(st.id, st as StudentCandidate);
    }
  }

  const candidates = Array.from(candMap.values());
  const aiMemory = await getLocalAiMemory(admin).catch(() => null);
  const learnedAliases = aiMemory?.nameAliases ?? {};
  const newlyLearnedAliases: { rawName: string; studentId: string }[] = [];

  const matchedEntries = new Map<string, { student: StudentCandidate; status: AttendanceStatus }>();
  const unmatched: { rawLine: string; name: string; universityId: string | null }[] = [];

  for (const entry of entries) {
    let match = matchCandidate(entry, candidates);
    if (!match && entry.name) {
      const aliasedId = learnedAliases[normalizeArabicName(entry.name)];
      if (aliasedId) {
        match = candMap.get(aliasedId) ?? null;
      }
    }
    if (match) {
      matchedEntries.set(match.id, { student: match, status: entry.status });
      if (entry.name && normalizeArabicName(entry.name) !== normalizeArabicName(match.full_name ?? "")) {
        newlyLearnedAliases.push({ rawName: entry.name, studentId: match.id });
      }
    } else {
      unmatched.push({
        rawLine: entry.rawLine,
        name: entry.name,
        universityId: entry.universityId,
      });
    }
  }

  if (newlyLearnedAliases.length > 0) {
    void learnStudentNameAliases(admin, newlyLearnedAliases);
  }

  const cleanTitle = opts.sessionTitle.trim() || `قائمة غيابات (${opts.sessionDate})`;
  const now = new Date().toISOString();

  // إنشاء جلسة حضور مغلقة توثق هذه القائمة
  const { data: session, error: sessErr } = await admin
    .from("attendance_sessions")
    .insert({
      subject_id: opts.subjectId,
      teacher_id: opts.actorId,
      title: cleanTitle,
      session_date: opts.sessionDate,
      is_practical: opts.isPractical ?? subject.course_type === "practical",
      section: null,
      is_open: false,
      closed_at: now,
    })
    .select("id")
    .single();

  if (sessErr || !session) {
    return { error: sessErr?.message ?? "تعذر إنشاء سجل الغيابات في قاعدة البيانات" };
  }

  const matchedList = Array.from(matchedEntries.values());
  if (matchedList.length > 0) {
    const upsertRows = matchedList.map((m) => ({
      session_id: session.id,
      student_id: m.student.id,
      status: m.status,
      method: "manual" as const,
      recorded_by: opts.actorId,
      recorded_at: now,
    }));

    const { error: recErr } = await admin
      .from("attendance_records")
      .upsert(upsertRows, { onConflict: "session_id,student_id" });

    if (recErr) {
      return { error: recErr.message };
    }
  }

  // حساب إجمالي الغيابات المحدث وإرسال إشعار شخصي لكل طالب متغيب/مجاز/متأخر
  const thresholds = await getAbsenceThresholds(admin);
  const { data: subSessions } = await admin
    .from("attendance_sessions")
    .select("id")
    .eq("subject_id", opts.subjectId);
  const subSessionIds = (subSessions ?? []).map((s) => s.id);

  const matchedStudentIds = matchedList.map((m) => m.student.id);
  const { data: allAbsRecords } =
    subSessionIds.length > 0 && matchedStudentIds.length > 0
      ? await admin
          .from("attendance_records")
          .select("student_id, status")
          .in("session_id", subSessionIds)
          .in("student_id", matchedStudentIds)
          .eq("status", "absent")
      : { data: [] };

  const absentTotals = new Map<string, number>();
  for (const r of allAbsRecords ?? []) {
    absentTotals.set(r.student_id, (absentTotals.get(r.student_id) ?? 0) + 1);
  }

  const notificationsToInsert: {
    user_id: string;
    title: string;
    body: string;
    link: string;
  }[] = [];

  const reportMatched: AbsenceDistributionReport["matched"] = [];
  for (const m of matchedList) {
    const totalAbsent = absentTotals.get(m.student.id) ?? 0;
    const warning = getAbsenceWarning(totalAbsent, thresholds);
    reportMatched.push({
      studentId: m.student.id,
      fullName: m.student.full_name ?? "طالب",
      universityId: m.student.university_id,
      status: m.status,
      totalAbsent,
      warningLabel: warning.label,
    });

    if (m.status !== "present") {
      const statusAr =
        m.status === "absent" ? "غائب" : m.status === "excused" ? "مجاز" : "متأخر";
      const warnText = warning.label ? ` — تنبيه: ${warning.label}` : "";
      notificationsToInsert.push({
        user_id: m.student.id,
        title: `تحديث سجل الغياب: ${subject.name}`,
        body: `تم تسجيل حالتك (${statusAr}) في «${cleanTitle}» بتاريخ ${opts.sessionDate}. مجموع غياباتك في المادة: ${totalAbsent}${warnText}.`,
        link: "/student/absences",
      });
    }
  }

  if (notificationsToInsert.length > 0) {
    await admin.from("notifications").insert(notificationsToInsert);
  }

  return {
    report: {
      sessionId: session.id,
      sessionTitle: cleanTitle,
      subjectName: subject.name,
      totalRows: entries.length,
      matchedCount: reportMatched.length,
      notifiedCount: notificationsToInsert.length,
      unmatchedCount: unmatched.length,
      matched: reportMatched,
      unmatched: unmatched.slice(0, 40),
    },
  };
}
