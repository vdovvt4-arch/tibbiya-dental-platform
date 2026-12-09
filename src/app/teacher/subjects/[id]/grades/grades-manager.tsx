"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Download,
  Eye,
  EyeOff,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { sections as allSections } from "@/lib/site";
import { downloadCsv, parseCsv } from "@/lib/csv";
import { printOfficialReport } from "@/lib/print-report";
import { cn } from "@/lib/utils";
import type { Grade, GradeCategory, GradeItem } from "@/lib/types";
import {
  createGradeItem,
  deleteGradeItem,
  saveGradesBulk,
  toggleGradeItemPublished,
} from "./actions";

export interface GradeStudent {
  id: string;
  full_name: string | null;
  email: string | null;
  section: string | null;
  university_id?: string | null;
  study_type?: string | null;
}

const categoryLabels: Record<GradeCategory, string> = {
  daily: "يومي",
  monthly: "شهري",
  practical: "عملي / سريري",
  midterm: "نصف السنة",
  final: "نهائي",
};

export function GradesManager({
  subjectId,
  subjectName,
  students,
  gradeItems,
  grades,
}: {
  subjectId: string;
  subjectName: string;
  students: GradeStudent[];
  gradeItems: GradeItem[];
  grades: Grade[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // إضافة بند تقييم
  const [showAdd, setShowAdd] = useState(gradeItems.length === 0);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<GradeCategory>("monthly");
  const [maxScore, setMaxScore] = useState("20");
  const [published, setPublished] = useState(false);
  const [itemError, setItemError] = useState<string | null>(null);

  // فلاتر الطلاب
  const [search, setSearch] = useState("");
  const [secFilter, setSecFilter] = useState("all");

  // شبكة الدرجات: المفتاح `${itemId}:${studentId}`
  const [cells, setCells] = useState<Record<string, string>>({});
  const [dirtyKeys, setDirtyKeys] = useState<Set<string>>(new Set());
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const initial: Record<string, string> = {};
    for (const g of grades) {
      if (g.score !== null && g.score !== undefined) {
        initial[`${g.grade_item_id}:${g.student_id}`] = String(g.score);
      }
    }
    setCells(initial);
    setDirtyKeys(new Set());
  }, [grades]);

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    setItemError(null);
    const res = await createGradeItem(subjectId, {
      title,
      category,
      max_score: Number(maxScore),
      published,
    });
    if (res.error) {
      setItemError(res.error);
      return;
    }
    setTitle("");
    setShowAdd(false);
    router.refresh();
  }

  function updateCell(itemId: string, studentId: string, val: string) {
    const key = `${itemId}:${studentId}`;
    setCells((prev) => ({ ...prev, [key]: val }));
    setDirtyKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
    setStatusMsg(null);
  }

  function handleSaveAll() {
    if (dirtyKeys.size === 0) return;

    const entries: { grade_item_id: string; student_id: string; score: number | null }[] = [];
    for (const key of dirtyKeys) {
      const [grade_item_id, student_id] = key.split(":");
      const raw = (cells[key] ?? "").trim();
      const score = raw === "" ? null : Number(raw);
      if (score !== null && Number.isNaN(score)) {
        alert("تأكد من إدخال أرقام صحيحة في جميع الخانات");
        return;
      }
      entries.push({ grade_item_id, student_id, score });
    }

    startTransition(async () => {
      const res = await saveGradesBulk(subjectId, entries);
      if (res.error) {
        alert(res.error);
      } else {
        setDirtyKeys(new Set());
        setStatusMsg(`تم حفظ ${entries.length} درجة بنجاح ✓`);
        router.refresh();
      }
    });
  }

  function handleExportCsv() {
    const headers = [
      "رقم الهوية الجامعية",
      "الاسم الكامل",
      "الشعبة",
      "الدراسة",
      "البريد الإلكتروني",
      ...gradeItems.map((it) => `${it.title} (${it.max_score})`),
      "المجموع",
      "من أصل",
      "النسبة %",
    ];

    const totalMax = gradeItems.reduce((sum, it) => sum + Number(it.max_score), 0);

    const rows = students.map((st) => {
      let sum = 0;
      const itemVals = gradeItems.map((it) => {
        const v = (cells[`${it.id}:${st.id}`] ?? "").trim();
        if (v !== "" && !Number.isNaN(Number(v))) sum += Number(v);
        return v;
      });
      const pct = totalMax > 0 ? Math.round((sum / totalMax) * 100) : 0;
      return [
        st.university_id ?? "",
        st.full_name ?? "",
        st.section ?? "",
        st.study_type ?? "صباحي",
        st.email ?? "",
        ...itemVals,
        sum,
        totalMax,
        pct,
      ];
    });

    downloadCsv(`درجات-${subjectName}`, headers, rows);
  }

  function handleExportPdf() {
    const totalMax = gradeItems.reduce((sum, it) => sum + Number(it.max_score), 0);
    const columns = [
      "رقم الهوية",
      "اسم الطالب",
      "الشعبة",
      ...gradeItems.map((it) => `${it.title} (${it.max_score})`),
      `المجموع (${totalMax})`,
      "النسبة %",
    ];
    const rows = students.map((st) => {
      let sum = 0;
      const itemVals = gradeItems.map((it) => {
        const v = (cells[`${it.id}:${st.id}`] ?? "").trim();
        if (v !== "" && !Number.isNaN(Number(v))) sum += Number(v);
        return v || "—";
      });
      const pct = totalMax > 0 ? `${Math.round((sum / totalMax) * 100)}%` : "0%";
      return [
        st.university_id ?? "—",
        st.full_name ?? "طالب",
        st.section ? `شعبة ${st.section}` : "—",
        ...itemVals,
        sum,
        pct,
      ];
    });

    printOfficialReport({
      title: `كشف الدرجات والتقييمات — ${subjectName}`,
      subtitle: "سجل رسمي بدرجات الطلبة في التقييمات المعتمدة",
      meta: [
        { label: "المادة", value: subjectName },
        { label: "عدد بنود التقييم", value: String(gradeItems.length) },
        { label: "الدرجة الكلية", value: String(totalMax) },
      ],
      summaryCards: [
        { label: "عدد الطلبة", value: students.length },
        { label: "بنود التقييم", value: gradeItems.length },
        { label: "الدرجة العظمى", value: totalMax },
      ],
      columns,
      rows,
    });
  }

  async function handleImportCsv(file: File | undefined) {
    if (!file || gradeItems.length === 0) return;
    const text = await file.text();
    const table = parseCsv(text);
    if (table.length < 2) {
      alert("ملف CSV فارغ أو غير صالح");
      return;
    }

    const headerRow = table[0];
    // مطابقة الأعمدة مع بنود التقييم حسب الاسم
    const colToItem = new Map<number, GradeItem>();
    headerRow.forEach((colName, idx) => {
      const cleanCol = colName.replace(/\(\d+(\.\d+)?\)$/, "").trim();
      const matched = gradeItems.find(
        (it) => it.title === cleanCol || colName.startsWith(it.title),
      );
      if (matched) colToItem.set(idx, matched);
    });

    if (colToItem.size === 0) {
      alert("لم يتم العثور على أعمدة تطابق أسماء بنود التقييم الحالية. صدّر القالب أولاً ثم عدّل عليه.");
      return;
    }

    const emailIdx = headerRow.findIndex((h) => h.includes("البريد") || h.toLowerCase().includes("email"));
    const nameIdx = headerRow.findIndex((h) => h.includes("الاسم") || h.toLowerCase().includes("name"));

    let importedCount = 0;
    const nextCells = { ...cells };
    const nextDirty = new Set(dirtyKeys);

    for (let r = 1; r < table.length; r++) {
      const row = table[r];
      const emailVal = emailIdx >= 0 ? (row[emailIdx] ?? "").toLowerCase() : "";
      const nameVal = nameIdx >= 0 ? (row[nameIdx] ?? "").trim() : "";

      const student = students.find(
        (s) =>
          (emailVal && (s.email ?? "").toLowerCase() === emailVal) ||
          (nameVal && (s.full_name ?? "").trim() === nameVal),
      );
      if (!student) continue;

      colToItem.forEach((item, colIdx) => {
        const val = (row[colIdx] ?? "").trim();
        if (val !== "" && !Number.isNaN(Number(val))) {
          const num = Number(val);
          if (num >= 0 && num <= Number(item.max_score)) {
            const key = `${item.id}:${student.id}`;
            nextCells[key] = String(num);
            nextDirty.add(key);
            importedCount++;
          }
        }
      });
    }

    setCells(nextCells);
    setDirtyKeys(nextDirty);
    setStatusMsg(`تم استيراد ${importedCount} درجة إلى الجدول — راجعها ثم اضغط «حفظ الدرجات».`);
  }

  const visibleStudents = students.filter((st) => {
    if (secFilter !== "all" && st.section !== secFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        (st.full_name ?? "").toLowerCase().includes(q) ||
        (st.email ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalMaxAll = gradeItems.reduce((sum, it) => sum + Number(it.max_score), 0);

  return (
    <div className="space-y-6">
      {/* شريط الأزرار العلوي */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setShowAdd((v) => !v)}>
            <Plus className="size-4" />
            بند تقييم جديد
          </Button>
          {gradeItems.length > 0 && (
            <>
              <Button variant="white" onClick={handleExportCsv}>
                <Download className="size-4" />
                تصدير القالب / الدرجات (CSV)
              </Button>
              <Button variant="secondary" onClick={handleExportPdf}>
                <Printer className="size-4" />
                تصدير PDF رسمي
              </Button>
              <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                <Upload className="size-4" />
                استيراد من CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    handleImportCsv(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </>
          )}
        </div>

        {gradeItems.length > 0 && (
          <Button onClick={handleSaveAll} disabled={dirtyKeys.size === 0 || isPending}>
            <Check className="size-4" />
            {isPending ? "جارٍ الحفظ..." : `حفظ الدرجات (${dirtyKeys.size} تعديل)`}
          </Button>
        )}
      </div>

      {statusMsg && (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          {statusMsg}
        </p>
      )}

      {/* نموذج إضافة بند تقييم */}
      {showAdd && (
        <Card className="border-brand-200 shadow-soft">
          <h2 className="text-lg font-bold text-slate-900">إضافة بند تقييم جديد</h2>
          <form onSubmit={handleAddItem} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="label">اسم البند</label>
              <input
                required
                minLength={2}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: امتحان الشهر الأول"
                className="input"
              />
            </div>
            <div>
              <label className="label">الفئة</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as GradeCategory)}
                className="input"
              >
                {(Object.keys(categoryLabels) as GradeCategory[]).map((k) => (
                  <option key={k} value={k}>{categoryLabels[k]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">الدرجة العظمى</label>
              <input
                type="number"
                required
                min={1}
                max={1000}
                step="0.5"
                value={maxScore}
                onChange={(e) => setMaxScore(e.target.value)}
                className="input"
              />
            </div>

            <label className="sm:col-span-2 flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="size-4 accent-brand-600"
              />
              نشر الدرجات للطلاب فور الحفظ (يمكنك إبقاءها مخفية ونشرها لاحقاً)
            </label>

            {itemError && (
              <p className="sm:col-span-2 lg:col-span-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                {itemError}
              </p>
            )}

            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setShowAdd(false)}>
                إلغاء
              </Button>
              <Button type="submit">إضافة البند</Button>
            </div>
          </form>
        </Card>
      )}

      {/* شريط بنود التقييم (للتحكم بالنشر والحذف) */}
      {gradeItems.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {gradeItems.map((it) => (
            <div
              key={it.id}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-2xs"
            >
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-slate-900">{it.title}</span>
                  <Badge tone="brand">{categoryLabels[it.category]}</Badge>
                </div>
                <p className="text-xs text-slate-500">
                  من {it.max_score} · {it.published ? "منشور للطلاب" : "مخفي عن الطلاب"}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(() => toggleGradeItemPublished(subjectId, it.id, !it.published))
                  }
                  className={cn(
                    "cursor-pointer rounded-lg p-1.5 text-xs font-medium transition",
                    it.published
                      ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                  )}
                  title={it.published ? "إخفاء عن الطلاب" : "نشر للطلاب"}
                >
                  {it.published ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    if (confirm(`حذف بند "${it.title}" وجميع درجاته؟`)) {
                      startTransition(() => deleteGradeItem(subjectId, it.id));
                    }
                  }}
                  className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                  title="حذف البند"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* جدول رصد الدرجات */}
      {gradeItems.length === 0 ? (
        <Card className="py-12 text-center text-slate-500">
          أضف بند تقييم أولاً (مثل: يومي، شهري، عملي، نهائي) ليظهر جدول الرصد.
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-56">
                <Search className="pointer-events-none absolute top-3 right-3 size-4 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث باسم الطالب..."
                  className="input pr-9"
                />
              </div>
              <select
                value={secFilter}
                onChange={(e) => setSecFilter(e.target.value)}
                className="input w-36"
              >
                <option value="all">كل الشعب</option>
                {allSections.map((sec) => (
                  <option key={sec} value={sec}>شعبة {sec}</option>
                ))}
              </select>
            </div>
            <span className="text-xs text-slate-500">
              يُحفظ كل تعديل في سجل التدقيق تلقائياً
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 text-xs font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">الطالب</th>
                  <th className="px-3 py-3">الشعبة</th>
                  {gradeItems.map((it) => (
                    <th key={it.id} className="min-w-32 px-3 py-3">
                      <div>{it.title}</div>
                      <div className="font-normal text-slate-400">/ {it.max_score}</div>
                    </th>
                  ))}
                  <th className="px-4 py-3">المجموع (/ {totalMaxAll})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleStudents.length === 0 ? (
                  <tr>
                    <td colSpan={gradeItems.length + 3} className="py-8 text-center text-slate-400">
                      لا يوجد طلاب مسجلون مطابقون.
                    </td>
                  </tr>
                ) : (
                  visibleStudents.map((st) => {
                    let rowTotal = 0;
                    let hasAny = false;
                    for (const it of gradeItems) {
                      const raw = (cells[`${it.id}:${st.id}`] ?? "").trim();
                      if (raw !== "" && !Number.isNaN(Number(raw))) {
                        rowTotal += Number(raw);
                        hasAny = true;
                      }
                    }

                    return (
                      <tr key={st.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-medium text-slate-900">
                          {st.full_name ?? st.email}
                        </td>
                        <td className="px-3 py-2.5 text-slate-500">{st.section ?? "—"}</td>
                        {gradeItems.map((it) => {
                          const key = `${it.id}:${st.id}`;
                          const val = cells[key] ?? "";
                          const isDirty = dirtyKeys.has(key);
                          return (
                            <td key={it.id} className="px-3 py-2">
                              <input
                                type="number"
                                min={0}
                                max={Number(it.max_score)}
                                step="0.5"
                                value={val}
                                onChange={(e) => updateCell(it.id, st.id, e.target.value)}
                                placeholder="—"
                                className={cn(
                                  "w-24 rounded-lg border px-2.5 py-1.5 text-center font-semibold outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100",
                                  isDirty
                                    ? "border-amber-400 bg-amber-50/60"
                                    : "border-slate-200 bg-white",
                                )}
                              />
                            </td>
                          );
                        })}
                        <td className="px-4 py-2.5 font-bold text-brand-700">
                          {hasAny ? (
                            <span>
                              {rowTotal}{" "}
                              <span className="text-xs font-normal text-slate-400">
                                ({Math.round((rowTotal / totalMaxAll) * 100)}%)
                              </span>
                            </span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
