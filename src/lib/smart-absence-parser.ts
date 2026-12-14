import "server-only";
import JSZip from "jszip";
import { extractText } from "unpdf";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAbsenceThresholds, getAbsenceWarning } from "@/lib/absence";
import { getLocalAiMemory, learnStudentNameAliases } from "@/lib/local-ai-engine";
import { sendPushToUsers } from "@/lib/push-notifications";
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

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)));
}

function colLettersToIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i += 1) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

function parseCsvRows(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const lines = clean.split(/\r?\n/).slice(0, 2500);
  const firstNonEmpty = lines.find((l) => l.trim().length > 0) ?? "";
  const sep =
    (firstNonEmpty.match(/;/g)?.length ?? 0) > (firstNonEmpty.match(/,/g)?.length ?? 0)
      ? ";"
      : firstNonEmpty.includes("\t")
        ? "\t"
        : ",";

  const rows: string[][] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const cells: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === sep && !inQuotes) {
        cells.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    rows.push(cells);
  }
  return rows;
}

function parseRowsToEntries(rows: string[][], entries: ParsedAbsenceEntry[]) {
  if (rows.length === 0) return;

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
    const rawRow = rows[r];
    const cells = rawRow.map((c) => String(c ?? "").trim()).filter(Boolean);
    if (cells.length === 0) continue;

    if (headerIdx >= 0) {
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

async function parseXlsxRowsWithZip(buffer: ArrayBuffer): Promise<string[][][]> {
  const zip = await JSZip.loadAsync(buffer);
  const fileNames = Object.keys(zip.files);
  if (fileNames.length > 250) {
    throw new Error("الملف يتجاوز الحد الآمن لعدد العناصر الداخلية.");
  }

  const sharedStrings: string[] = [];
  const ssFile = zip.file("xl/sharedStrings.xml");
  if (ssFile) {
    const ssXml = await ssFile.async("string");
    const siMatches = ssXml.match(/<si\b[^>]*>[\s\S]*?<\/si>/gi) ?? [];
    for (const si of siMatches.slice(0, 15000)) {
      const tMatches = si.match(/<t\b[^>]*>([\s\S]*?)<\/t>/gi) ?? [];
      const joined = tMatches
        .map((t) => decodeXmlEntities(t.replace(/<t\b[^>]*>|<\/t>/gi, "")))
        .join("");
      sharedStrings.push(joined);
    }
  }

  const sheetPaths = fileNames
    .filter((f) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .slice(0, 3);

  const sheets: string[][][] = [];
  for (const path of sheetPaths) {
    const file = zip.file(path);
    if (!file) continue;
    const xml = await file.async("string");
    if (xml.length > 15 * 1024 * 1024) continue;

    const rows: string[][] = [];
    const rowMatches = xml.match(/<row\b[^>]*>[\s\S]*?<\/row>/gi) ?? [];
    for (const rowXml of rowMatches.slice(0, 2500)) {
      const rowArr: string[] = [];
      const cellMatches = rowXml.match(/<c\b[^>]*(?:\/>|>[\s\S]*?<\/c>)/gi) ?? [];
      for (const cellXml of cellMatches) {
        const refMatch = cellXml.match(/\br="([A-Z]+)\d+"/i);
        const typeMatch = cellXml.match(/\bt="([^"]+)"/i);
        const colIdx = refMatch ? colLettersToIndex(refMatch[1].toUpperCase()) : rowArr.length;
        if (colIdx > 50) continue;

        const cType = typeMatch ? typeMatch[1] : "";
        let value = "";
        if (cType === "inlineStr") {
          const tParts = cellXml.match(/<t\b[^>]*>([\s\S]*?)<\/t>/gi) ?? [];
          value = tParts.map((t) => decodeXmlEntities(t.replace(/<t\b[^>]*>|<\/t>/gi, ""))).join("");
        } else {
          const vMatch = cellXml.match(/<v\b[^>]*>([\s\S]*?)<\/v>/i);
          const rawVal = vMatch ? decodeXmlEntities(vMatch[1]) : "";
          if (cType === "s") {
            const idx = Number(rawVal);
            value = Number.isInteger(idx) && idx >= 0 && idx < sharedStrings.length ? sharedStrings[idx] : "";
          } else {
            value = rawVal;
          }
        }
        rowArr[colIdx] = value.trim();
      }
      if (rowArr.some((c) => Boolean(c))) rows.push(rowArr);
    }
    sheets.push(rows);
  }
  return sheets;
}

async function parseSpreadsheetBuffer(buffer: ArrayBuffer, lowerName: string, mime: string): Promise<ParsedAbsenceEntry[]> {
  const entries: ParsedAbsenceEntry[] = [];

  if (lowerName.endsWith(".csv") || mime.includes("csv")) {
    const csvText = new TextDecoder("utf-8").decode(buffer);
    parseRowsToEntries(parseCsvRows(csvText), entries);
    return entries;
  }

  // التحقق من ترويسة ملفات ZIP (.xlsx الحديثة) ورفض ملفات .xls الثنائية القديمة لأسباب أمنية
  const sig = new Uint8Array(buffer.slice(0, 2));
  if (sig[0] !== 0x50 || sig[1] !== 0x4b) {
    throw new Error("صيغة .xls الثنائية القديمة غير مدعومة لأسباب أمنية؛ يرجى حفظ الملف بصيغة .xlsx الحديثة أو .csv أو PDF.");
  }

  const sheets = await parseXlsxRowsWithZip(buffer);
  for (const sheetRows of sheets) {
    parseRowsToEntries(sheetRows, entries);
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
    return await parseSpreadsheetBuffer(buffer, lower, mime);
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
    await Promise.allSettled(
      notificationsToInsert.map((n) =>
        sendPushToUsers(admin, [n.user_id], {
          title: n.title,
          body: n.body,
          url: n.link,
          tag: `absence-${opts.subjectId}`,
          category: "attendance",
        }),
      ),
    );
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
