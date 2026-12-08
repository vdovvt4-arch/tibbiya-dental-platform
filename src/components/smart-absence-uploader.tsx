"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Sparkles,
  Upload,
  XCircle,
} from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { downloadCsv } from "@/lib/csv";

export interface AbsenceSubjectOption {
  id: string;
  name: string;
  stageLabel?: string;
}

export interface AbsenceUploadReport {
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
    status: "present" | "absent" | "excused" | "late";
    totalAbsent: number;
    warningLabel: string | null;
  }[];
  unmatched: {
    rawLine: string;
    name: string;
    universityId: string | null;
  }[];
}

export function SmartAbsenceUploader({
  subjects,
  fixedSubjectId,
  onUploadAction,
  title = "رفع وتوزيع قوائم الغيابات الذكية",
  subtitle = "ارفع ملف Excel أو CSV أو Word أو PDF وسيقوم التطبيق بمطابقة أسماء الطلبة وأرقامهم الجامعية وتوزيع الغيابات والإشعارات تلقائياً",
}: {
  subjects?: AbsenceSubjectOption[];
  fixedSubjectId?: string;
  onUploadAction: (formData: FormData) => Promise<{ report?: AbsenceUploadReport; error?: string }>;
  title?: string;
  subtitle?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [subjectId, setSubjectId] = useState(fixedSubjectId ?? subjects?.[0]?.id ?? "");
  const [sessionTitle, setSessionTitle] = useState("قائمة غيابات جديدة");
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AbsenceUploadReport | null>(null);

  function handleDownloadTemplate() {
    downloadCsv(
      "نموذج-قائمة-الغيابات.csv",
      ["الاسم الكامل", "الرقم الجامعي", "الحالة"],
      [
        ["عبد الله فاضل عبد عمران", "25101138", "غائب"],
        ["زهراء علي حسن", "25101142", "مجاز"],
      ],
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setReport(null);

    const targetSub = fixedSubjectId ?? subjectId;
    if (!targetSub) {
      setError("يرجى اختيار المادة أولاً");
      return;
    }
    if (!file) {
      setError("يرجى اختيار ملف الغيابات (Excel / CSV / PDF / Word / TXT)");
      return;
    }

    const fd = new FormData();
    fd.append("subject_id", targetSub);
    fd.append("session_title", sessionTitle);
    fd.append("session_date", sessionDate);
    fd.append("file", file);

    startTransition(async () => {
      const res = await onUploadAction(fd);
      if (res.error) {
        setError(res.error);
        return;
      }
      if (res.report) {
        setReport(res.report);
        setFile(null);
        router.refresh();
      }
    });
  }

  return (
    <Card className="space-y-4 border-brand-200/80 bg-gradient-to-l from-brand-50/40 to-white dark:border-brand-500/30 dark:from-brand-500/10 dark:to-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
            <Sparkles className="size-5 text-brand-600" />
            {title}
          </h3>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{subtitle}</p>
        </div>
        <Button type="button" size="sm" variant="white" onClick={handleDownloadTemplate}>
          <Download className="size-3.5" />
          تحميل نموذج جاهز (CSV)
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {!fixedSubjectId && subjects && (
          <div>
            <label className="label text-xs">المادة</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="input text-xs"
              required
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.stageLabel ? `${s.stageLabel} — ` : ""}
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="label text-xs">عنوان القائمة / المحاضرة</label>
          <input
            value={sessionTitle}
            onChange={(e) => setSessionTitle(e.target.value)}
            required
            placeholder="مثال: غيابات محاضرة الأسبوع 5"
            className="input text-xs"
          />
        </div>

        <div>
          <label className="label text-xs">تاريخ المحاضرة</label>
          <input
            type="date"
            value={sessionDate}
            onChange={(e) => setSessionDate(e.target.value)}
            required
            className="input text-xs"
          />
        </div>

        <div>
          <label className="label text-xs">ملف الغيابات (Excel / PDF / Word / TXT)</label>
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-brand-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-brand-50 dark:border-brand-500/40 dark:bg-slate-900 dark:text-slate-200">
            <FileSpreadsheet className="size-4 shrink-0 text-brand-600" />
            <span className="truncate">{file ? file.name : "اختر ملف القائمة..."}</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv,.pdf,.docx,.txt"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>

        <div className="flex items-end md:col-span-2 lg:col-span-4">
          <Button type="submit" disabled={isPending}>
            <Upload className="size-4" />
            {isPending ? "جاري التحليل والمطابقة والتوزيع..." : "تحليل الملف وتوزيع الغيابات تلقائياً"}
          </Button>
        </div>
      </form>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          <XCircle className="size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {report && (
        <div className="space-y-3 rounded-2xl border border-emerald-200 bg-white p-4 dark:border-emerald-500/30 dark:bg-slate-900/90">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="size-5" />
              تم توزيع «{report.sessionTitle}» في مادة {report.subjectName}
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <Badge tone="green">تمت مطابقة {report.matchedCount} طالب</Badge>
              <Badge tone="brand">إشعارات مرسلة: {report.notifiedCount}</Badge>
              {report.unmatchedCount > 0 && (
                <Badge tone="amber">غير مطابق: {report.unmatchedCount}</Badge>
              )}
            </div>
          </div>

          {report.matched.length > 0 && (
            <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-100 dark:border-slate-800">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                  <tr>
                    <th className="px-3 py-2">الطالب</th>
                    <th className="px-3 py-2">الرقم الجامعي</th>
                    <th className="px-3 py-2">الحالة</th>
                    <th className="px-3 py-2">إجمالي الغيابات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {report.matched.map((m) => (
                    <tr key={m.studentId}>
                      <td className="px-3 py-2 font-semibold text-slate-900 dark:text-white">
                        {m.fullName}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-500">
                        {m.universityId ?? "—"}
                      </td>
                      <td className="px-3 py-2">
                        <Badge
                          tone={
                            m.status === "absent"
                              ? "red"
                              : m.status === "excused"
                                ? "amber"
                                : "green"
                          }
                        >
                          {m.status === "absent"
                            ? "غائب"
                            : m.status === "excused"
                              ? "مجاز"
                              : m.status === "late"
                                ? "متأخر"
                                : "حاضر"}
                        </Badge>
                      </td>
                      <td className="px-3 py-2">
                        <span className="font-bold">{m.totalAbsent}</span>
                        {m.warningLabel && (
                          <Badge tone="red" className="mr-2">
                            {m.warningLabel}
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {report.unmatched.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <p className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="size-4" />
                أسماء/أرقام لم تتم مطابقتها مع حسابات مسجلة ({report.unmatchedCount}):
              </p>
              <ul className="mt-1.5 list-disc space-y-0.5 pr-5">
                {report.unmatched.slice(0, 12).map((u, idx) => (
                  <li key={idx}>
                    {u.name || "بدون اسم"} {u.universityId ? `(${u.universityId})` : ""}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
