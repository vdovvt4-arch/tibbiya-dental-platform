"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  ChartColumn,
  CheckCircle2,
  Circle,
  ClipboardList,
  CloudDownload,
  Download,
  Eye,
  FileText,
  FolderCheck,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Phone,
  Search,
  Send,
  Star,
  Trash2,
  WifiOff,
  X,
} from "lucide-react";
import { Badge, Card, StatCard } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FavoriteButton } from "@/components/favorite-button";
import { doctorBadgeMeta } from "@/lib/college";
import {
  getOfflineLectureFile,
  listOfflineLectureIds,
  rememberOfflineUserId,
  removeOfflineLectureFile,
  saveLectureFileOffline,
  warmOfflineReaderShell,
} from "@/lib/offline-lectures";
import { cn } from "@/lib/utils";
import { getAbsenceWarning } from "@/lib/absence";
import type {
  AbsenceThresholds,
  Announcement,
  AttendanceRecord,
  AttendanceSession,
  DoctorTask,
  DoctorTaskStatus,
  Grade,
  GradeCategory,
  GradeItem,
  LectureFile,
  SubjectMessage,
  TeacherStudentNote,
} from "@/lib/types";
import { getStudentFileUrl, sendStudentSubjectMessage } from "./actions";

export interface StudentLectureItem {
  id: string;
  title: string;
  description: string | null;
  week: number | null;
  is_practical: boolean;
  visibility: "public" | "private";
  created_at: string;
  lecture_files: LectureFile[];
}

const categoryLabels: Record<GradeCategory, string> = {
  daily: "يومي",
  monthly: "شهري",
  practical: "عملي / سريري",
  midterm: "نصف السنة",
  final: "نهائي",
};

const statusInfo = {
  present: { label: "حاضر", tone: "green" as const },
  absent: { label: "غائب", tone: "red" as const },
  excused: { label: "مجاز", tone: "amber" as const },
  late: { label: "متأخر", tone: "amber" as const },
};

function formatBytes(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function previewKind(fileName: string, mime: string | null): "pdf" | "image" | "video" | null {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (mime?.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return "image";
  if (mime?.startsWith("video/") || ["mp4", "webm"].includes(ext)) return "video";
  return null;
}

export interface SubjectTeacherInfo {
  full_name: string | null;
  academic_title: string | null;
  phone: string | null;
  email: string | null;
}

export function StudentSubjectClient({
  subjectId,
  subjectName = "المادة",
  studentId,
  teachers,
  lectures,
  sessions,
  records,
  thresholds,
  gradeItems,
  grades,
  announcements,
  messages,
  favoriteLectureIds = [],
  doctorNotes = [],
  doctorTasks = [],
  doctorTaskStatuses = [],
}: {
  subjectId: string;
  subjectName?: string;
  studentId: string;
  teachers: SubjectTeacherInfo[];
  lectures: StudentLectureItem[];
  sessions: AttendanceSession[];
  records: AttendanceRecord[];
  thresholds: AbsenceThresholds;
  gradeItems: GradeItem[];
  grades: Grade[];
  announcements: Announcement[];
  messages: SubjectMessage[];
  favoriteLectureIds?: string[];
  doctorNotes?: TeacherStudentNote[];
  doctorTasks?: DoctorTask[];
  doctorTaskStatuses?: DoctorTaskStatus[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<"lectures" | "attendance" | "grades" | "tasks" | "announcements" | "messages">("lectures");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "favorites" | "private">("all");
  const [preview, setPreview] = useState<{ url: string; name: string; kind: "pdf" | "image" | "video"; isBlob?: boolean } | null>(null);
  const [loadingFileId, setLoadingFileId] = useState<string | null>(null);
  const [savedOfflineIds, setSavedOfflineIds] = useState<Set<string>>(new Set());
  const [savingOfflineId, setSavingOfflineId] = useState<string | null>(null);
  const [offlineMsg, setOfflineMsg] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [msgText, setMsgText] = useState("");
  const [msgError, setMsgError] = useState<string | null>(null);
  const [studiedIds, setStudiedIds] = useState<string[]>([]);
  const [activeLectureId, setActiveLectureId] = useState<string | null>(lectures[0]?.id ?? null);
  const favLectureSet = new Set(favoriteLectureIds);
  const taskStatusMap = new Map(doctorTaskStatuses.map((s) => [s.task_id, s]));

  useEffect(() => {
    rememberOfflineUserId(studentId);
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    void listOfflineLectureIds(studentId).then((ids) => {
      setSavedOfflineIds(ids);
      if (ids.size > 0) void warmOfflineReaderShell();
    });

    try {
      const saved = localStorage.getItem(`tibbiya_studied_${subjectId}`);
      if (saved) setStudiedIds(JSON.parse(saved));
    } catch {}

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [subjectId, studentId]);

  useEffect(() => {
    return () => {
      if (preview?.isBlob && preview.url) {
        URL.revokeObjectURL(preview.url);
      }
    };
  }, [preview]);

  function toggleStudied(lectureId: string) {
    setStudiedIds((prev) => {
      const next = prev.includes(lectureId)
        ? prev.filter((id) => id !== lectureId)
        : [...prev, lectureId];
      try {
        localStorage.setItem(`tibbiya_studied_${subjectId}`, JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  const studiedCount = lectures.filter((l) => studiedIds.includes(l.id)).length;
  const studyPct = lectures.length > 0 ? Math.round((studiedCount / lectures.length) * 100) : 0;

  const recordMap = new Map(records.map((r) => [r.session_id, r]));
  const presentCount = records.filter((r) => r.status === "present" || r.status === "late").length;
  const absentCount = records.filter((r) => r.status === "absent").length;
  const excusedCount = records.filter((r) => r.status === "excused").length;
  const warning = getAbsenceWarning(absentCount, thresholds);

  const gradeMap = new Map(grades.map((g) => [g.grade_item_id, g]));
  let earnedSum = 0;
  let maxSum = 0;
  for (const item of gradeItems) {
    const g = gradeMap.get(item.id);
    if (g && g.score !== null) {
      earnedSum += Number(g.score);
      maxSum += Number(item.max_score);
    }
  }

  async function handleFileAction(file: LectureFile, mode: "preview" | "download") {
    if (file.external_url) {
      window.open(file.external_url, "_blank", "noopener,noreferrer");
      return;
    }

    setOfflineMsg(null);
    const kind = previewKind(file.file_name, file.mime_type);

    // التحقق أولاً من النسخة المحفوظة محلياً (تعمل بدون إنترنت تماماً)
    const offlineRec = await getOfflineLectureFile(file.id, studentId);
    if (offlineRec) {
      const blobUrl = URL.createObjectURL(offlineRec.blob);
      if (mode === "preview" && kind) {
        setPreview({ url: blobUrl, name: file.file_name, kind, isBlob: true });
      } else {
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = file.file_name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
      }
      return;
    }

    if (!navigator.onLine) {
      setOfflineMsg("أنت غير متصل بالإنترنت — اضغط «حفظ بدون نت» عند توفر الشبكة لقراءة هذه الملزمة لاحقاً.");
      return;
    }

    if (!file.storage_path) return;
    setLoadingFileId(file.id);
    const res = await getStudentFileUrl(file.storage_path);
    setLoadingFileId(null);
    if (!res.url) {
      alert(res.error ?? "تعذر فتح الملف");
      return;
    }
    if (mode === "preview" && kind) {
      setPreview({ url: res.url, name: file.file_name, kind });
    } else {
      window.open(res.url, "_blank", "noopener,noreferrer");
    }
  }

  async function handleSaveOffline(lecture: StudentLectureItem, file: LectureFile) {
    if (!file.storage_path || file.external_url) return;
    setOfflineMsg(null);
    setSavingOfflineId(file.id);
    try {
      const res = await getStudentFileUrl(file.storage_path);
      if (!res.url) {
        setOfflineMsg(res.error ?? "تعذر جلب رابط الملف للحفظ المحلي");
        setSavingOfflineId(null);
        return;
      }
      await saveLectureFileOffline({
        fileId: file.id,
        userId: studentId,
        subjectId,
        subjectName,
        lectureId: lecture.id,
        lectureTitle: lecture.title,
        week: lecture.week,
        fileName: file.file_name,
        mimeType: file.mime_type,
        signedUrl: res.url,
      });
      setSavedOfflineIds((prev) => new Set(prev).add(file.id));
      setOfflineMsg(`تم حفظ «${file.file_name}» للقراءة بدون إنترنت ✓`);
    } catch {
      setOfflineMsg("تعذر حفظ الملزمة محلياً، حاول مجدداً عند توفر الشبكة.");
    }
    setSavingOfflineId(null);
  }

  async function handleRemoveOffline(file: LectureFile) {
    await removeOfflineLectureFile(file.id);
    setSavedOfflineIds((prev) => {
      const next = new Set(prev);
      next.delete(file.id);
      return next;
    });
    setOfflineMsg(`أُزيلت «${file.file_name}» من الحفظ المحلي.`);
  }

  const filteredLectures = lectures.filter((l) => {
    if (filter === "favorites" && !favLectureSet.has(l.id)) return false;
    if (filter === "private" && l.visibility !== "private") return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        l.title.toLowerCase().includes(q) ||
        (l.description ?? "").toLowerCase().includes(q) ||
        l.lecture_files.some((f) => f.file_name.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* تبويبات المادة */}
      <div className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-px">
        {(
          [
            { key: "lectures", label: `المحاضرات (${lectures.length})`, icon: BookOpen },
            { key: "attendance", label: `الحضور والغياب (${absentCount} غياب)`, icon: CalendarCheck },
            { key: "grades", label: `الدرجات (${gradeItems.length})`, icon: ChartColumn },
            { key: "tasks", label: `توجيهات وتكليفات الدكتور (${doctorNotes.length + doctorTasks.length})`, icon: ClipboardList },
            { key: "announcements", label: `الإعلانات (${announcements.length})`, icon: Bell },
          ] as const
        ).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition",
              tab === key
                ? "border-brand-600 text-brand-700"
                : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700",
            )}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>

      {/* المحاضرات — مساحة تعلّم تفاعلية بأسلوب أبواب */}
      {tab === "lectures" && (
        <div className="space-y-5">
          {!isOnline && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900">
              <span className="flex items-center gap-2">
                <WifiOff className="size-4 shrink-0 text-amber-700" />
                أنت حالياً بدون اتصال بالإنترنت — الملفات المحفوظة مسبقاً تعمل هنا وفي مكتبة القراءة بدون نت.
              </span>
              <Link href="/student/offline" className="underline">
                افتح ملازمي بدون نت ←
              </Link>
            </div>
          )}

          {offlineMsg && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
              <span>{offlineMsg}</span>
              <Link href="/student/offline" className="font-bold underline">
                إدارة الملازم المحفوظة ({savedOfflineIds.size})
              </Link>
            </div>
          )}

          {lectures.length > 0 && (
            <Card className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-l from-brand-50 to-white p-5">
              <div className="min-w-48 flex-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>تقدمك في مذاكرة المادة</span>
                  <span className="text-brand-700">
                    {studiedCount} / {lectures.length} محاضرة ({studyPct}%)
                  </span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-brand-600 to-cyan-500 transition-all"
                    style={{ width: `${studyPct}%` }}
                  />
                </div>
              </div>
              <Link
                href="/student/offline"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <FolderCheck className="size-4 text-emerald-600" />
                ملازمي بدون نت ({savedOfflineIds.size})
              </Link>
            </Card>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-60 flex-1 max-w-md">
              <Search className="pointer-events-none absolute top-3 right-3.5 size-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث في محاضرات المادة..."
                className="input pr-10"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", "الكل"],
                  ["favorites", "المفضلة ⭐"],
                  ["private", "خاصة بي"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={cn(
                    "cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold transition",
                    filter === k
                      ? "bg-brand-600 text-white shadow-soft"
                      : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredLectures.length === 0 ? (
            <Card className="py-12 text-center text-slate-500">
              <BookOpen className="mx-auto mb-3 size-10 text-slate-300" />
              لا توجد محاضرات متاحة حالياً.
            </Card>
          ) : (() => {
            const activeLecture =
              filteredLectures.find((l) => l.id === activeLectureId) ?? filteredLectures[0];
            const activeIdx = filteredLectures.findIndex((l) => l.id === activeLecture.id);
            const nextLecture = filteredLectures[activeIdx + 1] ?? null;
            const activeStudied = studiedIds.includes(activeLecture.id);

            return (
              <div className="grid gap-6 lg:grid-cols-12">
                {/* شجرة الوحدات والأسابيع */}
                <div className="space-y-3 lg:col-span-5">
                  {Object.entries(
                    filteredLectures.reduce<Record<string, StudentLectureItem[]>>((acc, lec) => {
                      const key = lec.week ? `الأسبوع ${lec.week}` : "محاضرات عامة";
                      (acc[key] ??= []).push(lec);
                      return acc;
                    }, {}),
                  ).map(([unitTitle, unitLectures], unitIdx) => {
                    const unitDone = unitLectures.filter((l) => studiedIds.includes(l.id)).length;
                    return (
                      <details
                        key={unitTitle}
                        open={unitIdx === 0 || unitLectures.some((l) => l.id === activeLecture.id) || !!search.trim()}
                        className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
                      >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 bg-slate-50/70 px-4 py-3.5 transition hover:bg-brand-50/50">
                          <div className="flex items-center gap-2.5">
                            <span className="grid size-7 place-items-center rounded-xl bg-brand-600 text-xs font-bold text-white">
                              {unitIdx + 1}
                            </span>
                            <div>
                              <p className="text-sm font-bold text-slate-900">{unitTitle}</p>
                              <p className="text-[11px] text-slate-500">
                                {unitDone}/{unitLectures.length} منجز
                              </p>
                            </div>
                          </div>
                          <span className="text-slate-400 transition group-open:rotate-180">⌄</span>
                        </summary>

                        <div className="divide-y divide-slate-100 p-2">
                          {unitLectures.map((lec) => {
                            const studied = studiedIds.includes(lec.id);
                            const selected = lec.id === activeLecture.id;
                            return (
                              <button
                                key={lec.id}
                                type="button"
                                onClick={() => setActiveLectureId(lec.id)}
                                className={cn(
                                  "flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-right text-sm transition",
                                  selected
                                    ? "bg-brand-600 text-white shadow-soft"
                                    : "hover:bg-slate-50 text-slate-800",
                                )}
                              >
                                <span className="flex min-w-0 items-center gap-2">
                                  {studied ? (
                                    <CheckCircle2 className={cn("size-4 shrink-0", selected ? "text-emerald-300" : "text-emerald-500")} />
                                  ) : (
                                    <Circle className={cn("size-4 shrink-0", selected ? "text-brand-200" : "text-slate-300")} />
                                  )}
                                  <span className="truncate font-semibold">{lec.title}</span>
                                  {favLectureSet.has(lec.id) && (
                                    <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" />
                                  )}
                                </span>
                                <span className={cn("shrink-0 text-[10px]", selected ? "text-brand-100" : "text-slate-400")}>
                                  {lec.lecture_files.length} ملف
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </details>
                    );
                  })}
                </div>

                {/* منصة الدرس النشط */}
                <Card className="flex h-fit flex-col justify-between space-y-5 lg:col-span-7">
                  <div className="space-y-3 border-b border-slate-100 pb-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {activeLecture.week && <Badge tone="brand">الأسبوع {activeLecture.week}</Badge>}
                        {activeLecture.visibility === "private" && (
                          <Badge tone="amber"><Lock className="size-3" /> محاضرة خاصة</Badge>
                        )}
                      </div>
                      <FavoriteButton
                        key={activeLecture.id}
                        itemType="lecture"
                        itemId={activeLecture.id}
                        initialFavorited={favLectureSet.has(activeLecture.id)}
                        label="حفظ بالمفضلة"
                      />
                    </div>
                    <h2 className="text-xl font-extrabold text-slate-900">{activeLecture.title}</h2>
                    {activeLecture.description && (
                      <p className="text-sm leading-7 text-slate-600">{activeLecture.description}</p>
                    )}
                  </div>

                  {/* ملفات الدرس */}
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold text-slate-500">محتوى الدرس والملفات ({activeLecture.lecture_files.length})</p>
                    {activeLecture.lecture_files.length === 0 ? (
                      <p className="rounded-xl bg-slate-50 py-6 text-center text-xs text-slate-400">
                        لم تُرفق ملفات لهذا الدرس بعد.
                      </p>
                    ) : (
                      activeLecture.lecture_files.map((f) => {
                        const canPreview = !f.external_url && previewKind(f.file_name, f.mime_type) !== null;
                        const ext = f.file_name.split(".").pop()?.toUpperCase() || "FILE";
                        const extBadge =
                          ext === "PDF"
                            ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                            : ext === "PPTX" || ext === "PPT"
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              : "bg-blue-500/15 text-blue-700 dark:text-blue-300";
                        return (
                          <div
                            key={f.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-gradient-to-l from-slate-50 to-white px-4 py-3 text-sm transition hover:border-brand-300 dark:border-slate-800 dark:from-slate-900 dark:to-[#0f1d3d]"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className={cn("grid h-8 min-w-11 shrink-0 place-items-center rounded-xl px-2 text-[10px] font-black tracking-wide", extBadge)}>
                                {ext}
                              </span>
                              <span className="truncate font-semibold text-slate-800 dark:text-slate-100">{f.file_name}</span>
                              {f.size_bytes && (
                                <span className="text-xs text-slate-400">({formatBytes(f.size_bytes)})</span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              {canPreview && (
                                <Button
                                  size="sm"
                                  variant="primary"
                                  disabled={loadingFileId === f.id}
                                  onClick={() => handleFileAction(f, "preview")}
                                >
                                  <Eye className="size-3.5" />
                                  {savedOfflineIds.has(f.id) ? "قراءة (جاهز بدون نت)" : "معاينة داخل الموقع"}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="white"
                                disabled={loadingFileId === f.id}
                                onClick={() => handleFileAction(f, "download")}
                              >
                                <Download className="size-3.5" /> {f.external_url ? "فتح الرابط" : "تحميل"}
                              </Button>
                              {!f.external_url && f.storage_path && (
                                savedOfflineIds.has(f.id) ? (
                                  <div className="inline-flex items-center gap-1">
                                    <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                                      <FolderCheck className="size-3.5" /> محفوظة بدون نت ✓
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => void handleRemoveOffline(f)}
                                      className="cursor-pointer rounded-xl border border-slate-200 p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                                      title="حذف النسخة المحفوظة بدون نت"
                                    >
                                      <Trash2 className="size-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <Button
                                    size="sm"
                                    variant="secondary"
                                    disabled={savingOfflineId === f.id}
                                    onClick={() => void handleSaveOffline(activeLecture, f)}
                                  >
                                    {savingOfflineId === f.id ? (
                                      <Loader2 className="size-3.5 animate-spin" />
                                    ) : (
                                      <CloudDownload className="size-3.5" />
                                    )}
                                    {savingOfflineId === f.id ? "جارٍ الحفظ..." : "حفظ بدون نت"}
                                  </Button>
                                )
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* أزرار الإنجاز والانتقال للدرس التالي */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <Button
                      variant={activeStudied ? "secondary" : "primary"}
                      onClick={() => toggleStudied(activeLecture.id)}
                    >
                      {activeStudied ? <CheckCircle2 className="size-4 text-emerald-600" /> : <Circle className="size-4" />}
                      {activeStudied ? "تمت المذاكرة ✓" : "أكملت مذاكرة الدرس"}
                    </Button>

                    {nextLecture && (
                      <Button
                        variant="white"
                        onClick={() => {
                          if (!activeStudied) toggleStudied(activeLecture.id);
                          setActiveLectureId(nextLecture.id);
                        }}
                      >
                        الدرس التالي ←
                      </Button>
                    )}
                  </div>
                </Card>
              </div>
            );
          })()}
        </div>
      )}

      {/* الحضور والغياب */}
      {tab === "attendance" && (
        <div className="space-y-6">
          {warning.level !== "none" && (
            <div
              className={cn(
                "flex items-start gap-3 rounded-2xl border p-4",
                warning.level === "final"
                  ? "border-red-200 bg-red-50 text-red-800"
                  : "border-amber-200 bg-amber-50 text-amber-900",
              )}
            >
              <AlertTriangle className="mt-0.5 size-5 shrink-0" />
              <div>
                <p className="font-bold">{warning.label}</p>
                <p className="mt-0.5 text-sm">
                  {warning.level === "final"
                    ? "وصلت إلى حد الإنذار النهائي في هذه المادة، يرجى مراجعة أستاذ المادة أو العمادة."
                    : `لديك ${absentCount} غيابات — الإنذار النهائي يصدر عند ${thresholds.final_warning} غيابات.`}
                </p>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="مرات الحضور" value={presentCount} icon={<CalendarCheck className="size-6" />} />
            <StatCard
              label="الغيابات"
              value={absentCount}
              icon={<AlertTriangle className="size-6" />}
              hint={`أولي: ${thresholds.first_warning} · نهائي: ${thresholds.final_warning}`}
            />
            <StatCard label="إجازات رسمية" value={excusedCount} icon={<BookOpen className="size-6" />} />
          </div>

          <Card>
            <h3 className="font-bold text-slate-900">سجل الجلسات</h3>
            {sessions.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">لا توجد جلسات حضور مسجلة بعد.</p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {sessions.map((s) => {
                  const rec = recordMap.get(s.id);
                  return (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div>
                        <p className="font-medium text-slate-900">{s.title}</p>
                        <p className="text-xs text-slate-400">
                          {s.session_date} · {s.is_practical ? "عملي" : "نظري"}
                          {s.section ? ` · شعبة ${s.section}` : ""}
                        </p>
                      </div>
                      {rec ? (
                        <Badge tone={statusInfo[rec.status].tone}>{statusInfo[rec.status].label}</Badge>
                      ) : s.is_open ? (
                        <Badge tone="brand">مفتوحة الآن</Badge>
                      ) : (
                        <Badge tone="slate">لم يُسجّل</Badge>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* الدرجات */}
      {tab === "grades" && (
        <div className="space-y-6">
          {maxSum > 0 && (
            <Card className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-l from-brand-600 to-brand-900 text-white">
              <div>
                <p className="text-sm text-brand-100">مجموع درجاتك المنشورة في هذه المادة</p>
                <p className="mt-1 text-3xl font-bold">
                  {earnedSum} <span className="text-lg font-normal text-brand-200">/ {maxSum}</span>
                </p>
              </div>
              <div className="rounded-2xl bg-white/15 px-5 py-3 text-center">
                <p className="text-xs text-brand-100">النسبة</p>
                <p className="text-2xl font-bold">{Math.round((earnedSum / maxSum) * 100)}%</p>
              </div>
            </Card>
          )}

          <Card>
            <h3 className="font-bold text-slate-900">بنود التقييم المنشورة</h3>
            {gradeItems.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">لم ينشر الأستاذ درجات لهذه المادة بعد.</p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {gradeItems.map((item) => {
                  const g = gradeMap.get(item.id);
                  return (
                    <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{item.title}</span>
                          <Badge tone="brand">{categoryLabels[item.category]}</Badge>
                        </div>
                        {g?.note && <p className="mt-1 text-xs text-slate-500">ملاحظة: {g.note}</p>}
                      </div>
                      <div className="text-left">
                        {g && g.score !== null ? (
                          <span className="text-lg font-bold text-brand-700">
                            {g.score} <span className="text-xs font-normal text-slate-400">/ {item.max_score}</span>
                          </span>
                        ) : (
                          <Badge tone="slate">قيد الرصد</Badge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* توجيهات وتكليفات الدكتور */}
      {tab === "tasks" && (
        <div className="space-y-6">
          {doctorNotes.length > 0 && (
            <Card className="space-y-3 border-brand-200 bg-brand-50/40">
              <h3 className="flex items-center gap-2 font-bold text-slate-900">
                <Award className="size-5 text-brand-600" />
                تقييمات وملاحظات الدكتور الخاصة بك
              </h3>
              <div className="space-y-3">
                {doctorNotes.map((n) => (
                  <div key={n.id} className="rounded-2xl border border-slate-100 bg-white p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {n.badge && doctorBadgeMeta[n.badge] && (
                        <Badge tone={doctorBadgeMeta[n.badge].tone}>{doctorBadgeMeta[n.badge].label}</Badge>
                      )}
                      {Number(n.bonus_points) > 0 && (
                        <Badge tone="green">+{n.bonus_points} نقاط بونص</Badge>
                      )}
                    </div>
                    {n.note && <p className="mt-2 text-sm text-slate-700">{n.note}</p>}
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card>
            <h3 className="flex items-center gap-2 font-bold text-slate-900">
              <ClipboardList className="size-5 text-emerald-600" />
              الواجبات والتكليفات المطلوبة
            </h3>
            {doctorTasks.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">لا توجد تكليفات مخصصة لك حالياً.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {doctorTasks.map((tk) => {
                  const st = taskStatusMap.get(tk.id);
                  const statusText =
                    st?.status === "completed"
                      ? { label: "مكتمل ✓", tone: "green" as const }
                      : st?.status === "needs_revision"
                        ? { label: "يحتاج مراجعة", tone: "red" as const }
                        : st?.status === "excused"
                          ? { label: "معفى", tone: "brand" as const }
                          : { label: "قيد المتابعة", tone: "amber" as const };
                  return (
                    <div key={tk.id} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h4 className="font-bold text-slate-900">{tk.title}</h4>
                          {tk.description && <p className="mt-1 text-sm text-slate-600">{tk.description}</p>}
                          <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
                            {tk.due_date && <span>تاريخ التسليم: {tk.due_date}</span>}
                            {tk.max_points && <span>· الدرجة القصوى: {tk.max_points}</span>}
                          </div>
                        </div>
                        <Badge tone={statusText.tone}>{statusText.label}</Badge>
                      </div>
                      {st?.feedback && (
                        <p className="mt-2.5 rounded-xl bg-white p-2.5 text-xs text-slate-700">
                          ملاحظة الدكتور: {st.feedback}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* الإعلانات */}
      {tab === "announcements" && (
        <div className="space-y-4">
          {announcements.length === 0 ? (
            <Card className="py-12 text-center text-slate-500">
              <Bell className="mx-auto mb-3 size-10 text-slate-300" />
              لا توجد إعلانات لهذه المادة حالياً.
            </Card>
          ) : (
            announcements.map((a) => (
              <Card key={a.id}>
                <h3 className="font-bold text-slate-900">{a.title}</h3>
                <p className="mt-1 text-xs text-slate-400">
                  {new Date(a.created_at).toLocaleDateString("ar-IQ", {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </p>
                <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-700">{a.body}</p>
              </Card>
            ))
          )}
        </div>
      )}

      {/* التواصل مع الدكتور */}
      {tab === "messages" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="h-fit space-y-4 lg:col-span-1">
            <h3 className="font-bold text-slate-900">أستاذ / دكتور المادة</h3>
            {teachers.length === 0 ? (
              <p className="text-sm text-slate-500">لم يُعيّن دكتور لهذه المادة بعد.</p>
            ) : (
              <div className="space-y-3">
                {teachers.map((t, i) => (
                  <div key={i} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-sm">
                    <p className="font-bold text-slate-900">
                      {t.academic_title ? `${t.academic_title} ` : ""}
                      {t.full_name}
                    </p>
                    {t.phone && (
                      <a
                        href={`tel:${t.phone}`}
                        dir="ltr"
                        className="mt-2 flex items-center gap-2 text-xs text-brand-700 hover:underline"
                      >
                        <Phone className="size-3.5" /> {t.phone}
                      </a>
                    )}
                    {t.email && !t.email.endsWith("@phone.tibbiya.app") && (
                      <a
                        href={`mailto:${t.email}`}
                        dir="ltr"
                        className="mt-1.5 flex items-center gap-2 text-xs text-slate-500 hover:underline"
                      >
                        <Mail className="size-3.5" /> {t.email}
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="flex flex-col justify-between space-y-4 lg:col-span-2">
            <div>
              <h3 className="font-bold text-slate-900">محادثة خاصة مع دكتور المادة</h3>
              <p className="mt-1 text-xs text-slate-500">
                رسائلك هنا خاصة ولا يراها بقية الطلاب، ويصل إشعار فوري للدكتور عند الإرسال.
              </p>
            </div>

            <div className="max-h-96 space-y-3 overflow-y-auto rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              {messages.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400">
                  لا توجد رسائل بعد. اكتب سؤالك أو استفسارك للدكتور بالأسفل.
                </p>
              ) : (
                messages.map((m) => {
                  const isMine = m.sender_id === studentId;
                  return (
                    <div
                      key={m.id}
                      className={cn(
                        "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm",
                        isMine
                          ? "mr-auto bg-brand-600 text-white"
                          : "ml-auto border border-slate-200 bg-white text-slate-800",
                      )}
                    >
                      <p className="whitespace-pre-line leading-6">{m.body}</p>
                      <p className={cn("mt-1 text-[10px]", isMine ? "text-brand-100" : "text-slate-400")}>
                        {new Date(m.created_at).toLocaleDateString("ar-IQ", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setMsgError(null);
                if (!msgText.trim()) return;
                startTransition(async () => {
                  const res = await sendStudentSubjectMessage(subjectId, msgText);
                  if (res.error) {
                    setMsgError(res.error);
                  } else {
                    setMsgText("");
                    router.refresh();
                  }
                });
              }}
              className="space-y-2"
            >
              <div className="flex gap-2">
                <input
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder="اكتب رسالتك أو استفسارك للدكتور..."
                  className="input flex-1"
                />
                <Button type="submit" disabled={isPending || !msgText.trim()}>
                  <Send className="size-4" />
                  إرسال
                </Button>
              </div>
              {msgError && <p className="text-xs text-red-600">{msgError}</p>}
            </form>
          </Card>
        </div>
      )}

      {/* نافذة معاينة الملفات */}
      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
          <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <span className="truncate font-bold text-slate-900">{preview.name}</span>
              <div className="flex items-center gap-2">
                <a
                  href={preview.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                >
                  فتح في نافذة جديدة
                </a>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="cursor-pointer rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100">
              {preview.kind === "pdf" && (
                <iframe src={preview.url} title={preview.name} className="h-full w-full" />
              )}
              {preview.kind === "image" && (
                <div className="grid h-full place-items-center overflow-auto p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preview.url} alt={preview.name} className="max-h-full rounded-xl shadow" />
                </div>
              )}
              {preview.kind === "video" && (
                <div className="grid h-full place-items-center bg-black p-4">
                  <video src={preview.url} controls className="max-h-full w-full max-w-4xl rounded-xl" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
