"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Download,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Lock,
  Plus,
  Search,
  Settings2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { sections as allSections } from "@/lib/site";
import { cn } from "@/lib/utils";
import type { LectureAccess, LectureFile } from "@/lib/types";
import {
  createLecture,
  deleteLecture,
  deleteLectureFile,
  getLectureFileUrl,
  saveLectureFiles,
  toggleLecturePublished,
  updateLectureVisibility,
} from "./actions";

export interface EnrolledStudent {
  id: string;
  full_name: string | null;
  email: string | null;
  section: string | null;
}

export interface LectureWithDetails {
  id: string;
  title: string;
  description: string | null;
  week: number | null;
  is_practical: boolean;
  visibility: "public" | "private";
  published: boolean;
  created_at: string;
  lecture_files: LectureFile[];
  lecture_access: LectureAccess[];
}

function formatBytes(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function safeExt(filename: string) {
  const parts = filename.split(".");
  if (parts.length < 2) return "bin";
  const ext = parts.pop()!.toLowerCase().replace(/[^a-z0-9]/g, "");
  return ext || "bin";
}

export function LectureManager({
  subjectId,
  hasPractical,
  courseType = "theory",
  students,
  lectures,
}: {
  subjectId: string;
  hasPractical: boolean;
  courseType?: "theory" | "practical";
  students: EnrolledStudent[];
  lectures: LectureWithDetails[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // نموذج إضافة محاضرة
  const [showCreate, setShowCreate] = useState(lectures.length === 0);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [week, setWeek] = useState<string>("1");
  const [isPractical, setIsPractical] = useState(courseType === "practical");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [published, setPublished] = useState(true);
  const [selectedSections, setSelectedSections] = useState<string[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [studentQuery, setStudentQuery] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [uploadingStatus, setUploadingStatus] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // فلاتر البحث
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "theory" | "practical" | "private">("all");

  // تعديل صلاحية محاضرة موجودة
  const [editingAccessId, setEditingAccessId] = useState<string | null>(null);
  const [editVis, setEditVis] = useState<"public" | "private">("public");
  const [editSecs, setEditSecs] = useState<string[]>([]);
  const [editStus, setEditStus] = useState<string[]>([]);

  const filteredStudents = students.filter((s) => {
    if (!studentQuery.trim()) return true;
    const q = studentQuery.toLowerCase();
    return (
      (s.full_name ?? "").toLowerCase().includes(q) ||
      (s.email ?? "").toLowerCase().includes(q)
    );
  });

  function toggleItem(arr: string[], val: string, setter: (v: string[]) => void) {
    setter(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  }

  async function uploadFilesToStorage(lectureId: string, toUpload: File[]) {
    const supabase = createClient();
    const uploadedMeta: {
      storage_path: string;
      file_name: string;
      mime_type: string | null;
      size_bytes: number | null;
    }[] = [];

    for (let i = 0; i < toUpload.length; i++) {
      const file = toUpload[i];
      const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") ?? "";
      const allowed = new Set(["pdf", "pptx", "ppt", "docx", "doc", "xlsx", "xls", "csv", "txt", "md", "jpg", "jpeg", "png", "webp"]);
      if (!allowed.has(ext)) {
        throw new Error(`نوع الملف «${file.name}» غير مسموح به.`);
      }
      if (file.size > 25 * 1024 * 1024) {
        throw new Error(`حجم الملف «${file.name}» يتجاوز 25 ميجابايت.`);
      }
      setUploadingStatus(`جارٍ رفع الملف (${i + 1}/${toUpload.length}): ${file.name}`);
      const path = `${subjectId}/${lectureId}/${crypto.randomUUID()}.${safeExt(file.name)}`;
      const { error } = await supabase.storage.from("lectures").upload(path, file, {
        cacheControl: "3600",
        upsert: false,
      });
      if (error) {
        throw new Error(`فشل رفع الملف ${file.name}: ${error.message}`);
      }
      uploadedMeta.push({
        storage_path: path,
        file_name: file.name,
        mime_type: file.type || null,
        size_bytes: file.size,
      });
    }

    if (uploadedMeta.length > 0) {
      const res = await saveLectureFiles(subjectId, lectureId, uploadedMeta);
      if (res.error) throw new Error(res.error);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    try {
      setUploadingStatus("جارٍ إنشاء المحاضرة...");
      const res = await createLecture(subjectId, {
        title,
        description: description || undefined,
        week: week ? Number(week) : null,
        is_practical: isPractical,
        visibility,
        published,
        sections: selectedSections,
        studentIds: selectedStudents,
      });

      if (res.error || !res.lectureId) {
        setFormError(res.error ?? "تعذر إنشاء المحاضرة");
        setUploadingStatus(null);
        return;
      }

      if (files.length > 0) {
        await uploadFilesToStorage(res.lectureId, files);
      }

      setTitle("");
      setDescription("");
      setFiles([]);
      setSelectedSections([]);
      setSelectedStudents([]);
      setVisibility("public");
      setUploadingStatus(null);
      setShowCreate(false);
      router.refresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "حدث خطأ أثناء الرفع");
      setUploadingStatus(null);
    }
  }

  async function handleAddMoreFiles(lectureId: string, fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    try {
      await uploadFilesToStorage(lectureId, Array.from(fileList));
      setUploadingStatus(null);
      router.refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "فشل رفع الملف");
      setUploadingStatus(null);
    }
  }

  async function handleOpenFile(file: LectureFile) {
    if (file.external_url) {
      window.open(file.external_url, "_blank", "noopener,noreferrer");
      return;
    }
    if (!file.storage_path) return;
    const res = await getLectureFileUrl(file.storage_path);
    if (res.url) {
      window.open(res.url, "_blank", "noopener,noreferrer");
    } else {
      alert(res.error ?? "تعذر فتح الملف");
    }
  }

  function startEditAccess(lec: LectureWithDetails) {
    setEditingAccessId(lec.id);
    setEditVis(lec.visibility);
    setEditSecs(lec.lecture_access.map((a) => a.section).filter((x): x is string => !!x));
    setEditStus(lec.lecture_access.map((a) => a.student_id).filter((x): x is string => !!x));
  }

  async function handleSaveAccess(lectureId: string) {
    const res = await updateLectureVisibility(subjectId, lectureId, editVis, editSecs, editStus);
    if (res.error) {
      alert(res.error);
      return;
    }
    setEditingAccessId(null);
    router.refresh();
  }

  const filteredLectures = lectures.filter((l) => {
    if (typeFilter === "theory" && l.is_practical) return false;
    if (typeFilter === "practical" && !l.is_practical) return false;
    if (typeFilter === "private" && l.visibility !== "private") return false;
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
      {/* شريط التحكم العلوي */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-60 flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-3 right-3.5 size-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث في عناوين المحاضرات أو الملفات..."
              className="input pr-10"
            />
          </div>
          <div className="flex gap-1.5">
            {(
              [
                ["all", "الكل"],
                ["theory", "نظري"],
                ["practical", "عملي"],
                ["private", "خاصة فقط"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTypeFilter(k)}
                className={cn(
                  "cursor-pointer rounded-xl px-3 py-2 text-xs font-semibold transition",
                  typeFilter === k
                    ? "bg-brand-600 text-white"
                    : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <Button onClick={() => setShowCreate((v) => !v)}>
          {showCreate ? <X className="size-4" /> : <Plus className="size-4" />}
          {showCreate ? "إغلاق النموذج" : "محاضرة جديدة"}
        </Button>
      </div>

      {/* حالة الرفع */}
      {uploadingStatus && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50 p-4 text-sm font-medium text-brand-800">
          ⏳ {uploadingStatus}
        </div>
      )}

      {/* نموذج رفع محاضرة جديدة */}
      {showCreate && (
        <Card className="border-brand-200 shadow-soft">
          <h2 className="text-lg font-bold text-slate-900">إضافة محاضرة جديدة</h2>
          <form onSubmit={handleCreate} className="mt-5 space-y-5">
            <div className="grid gap-4 md:grid-cols-4">
              <div className="md:col-span-2">
                <label className="label">عنوان المحاضرة</label>
                <input
                  required
                  minLength={2}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: المحاضرة الأولى — مقدمة في التشريح"
                  className="input"
                />
              </div>
              <div>
                <label className="label">الأسبوع الدراسي</label>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={week}
                  onChange={(e) => setWeek(e.target.value)}
                  className="input"
                />
              </div>
              {hasPractical && (
                <div>
                  <label className="label">النوع</label>
                  <select
                    value={isPractical ? "practical" : "theory"}
                    onChange={(e) => setIsPractical(e.target.value === "practical")}
                    className="input"
                  >
                    <option value="theory">نظري</option>
                    <option value="practical">عملي / سريري</option>
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="label">وصف أو ملاحظات للطلاب (اختياري)</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="نقاط مهمة، صفحات مطلوبة، أو تعليمات للمختبر..."
                className="input"
              />
            </div>

            {/* الخصوصية */}
            <div className="grid gap-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setVisibility("public")}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 text-right transition",
                  visibility === "public" ? "border-brand-600 bg-brand-50" : "border-slate-200",
                )}
              >
                <Globe className="mt-0.5 size-5 shrink-0 text-brand-600" />
                <div>
                  <p className="font-bold text-slate-900">محاضرة عامة لطلاب المادة</p>
                  <p className="text-xs text-slate-500">تظهر لجميع الطلاب المسجلين في المادة مجاناً.</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setVisibility("private")}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 text-right transition",
                  visibility === "private" ? "border-amber-500 bg-amber-50/60" : "border-slate-200",
                )}
              >
                <Lock className="mt-0.5 size-5 shrink-0 text-amber-600" />
                <div>
                  <p className="font-bold text-slate-900">محاضرة خاصة</p>
                  <p className="text-xs text-slate-500">تظهر فقط لشعبة محددة أو لمجموعة طلاب تختارهم.</p>
                </div>
              </button>
            </div>

            {visibility === "private" && (
              <div className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50/40 p-5">
                <div>
                  <p className="text-sm font-bold text-slate-800">تخصيص لشعب محددة:</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {allSections.map((sec) => (
                      <label
                        key={sec}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium",
                          selectedSections.includes(sec)
                            ? "border-brand-600 bg-brand-600 text-white"
                            : "border-slate-200 bg-white text-slate-700",
                        )}
                      >
                        <input
                          type="checkbox"
                          className="hidden"
                          checked={selectedSections.includes(sec)}
                          onChange={() => toggleItem(selectedSections, sec, setSelectedSections)}
                        />
                        شعبة {sec}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-bold text-slate-800">
                    أو تخصيص لطلاب معيّنين ({selectedStudents.length} مختار):
                  </p>
                  <input
                    value={studentQuery}
                    onChange={(e) => setStudentQuery(e.target.value)}
                    placeholder="ابحث باسم الطالب..."
                    className="input mt-2 max-w-sm"
                  />
                  <div className="mt-2 max-h-44 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2">
                    {filteredStudents.length === 0 ? (
                      <p className="p-2 text-xs text-slate-400">لا يوجد طلاب مطابقون</p>
                    ) : (
                      filteredStudents.map((st) => (
                        <label
                          key={st.id}
                          className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-sm hover:bg-slate-50"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={selectedStudents.includes(st.id)}
                              onChange={() => toggleItem(selectedStudents, st.id, setSelectedStudents)}
                              className="size-4 accent-brand-600"
                            />
                            <span>{st.full_name ?? st.email}</span>
                          </span>
                          {st.section && <Badge tone="slate">شعبة {st.section}</Badge>}
                        </label>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* رفع الملفات */}
            <div>
              <label className="label">ملفات المحاضرة (PDF، PowerPoint، فيديو، صور — حتى 200MB للملف)</label>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/40 p-6 text-center transition hover:border-brand-400 hover:bg-brand-50">
                <Upload className="size-8 text-brand-600" />
                <span className="mt-2 text-sm font-semibold text-slate-800">
                  اسحب الملفات إلى هنا أو اضغط للاختيار
                </span>
                <span className="mt-1 text-xs text-slate-500">يمكنك اختيار عدة ملفات دفعة واحدة</span>
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) {
                      setFiles((prev) => [...prev, ...Array.from(e.target.files!)]);
                    }
                  }}
                />
              </label>

              {files.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {files.map((f, idx) => (
                    <li
                      key={`${f.name}-${idx}`}
                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm"
                    >
                      <span className="truncate font-medium text-slate-700">
                        {f.name} <span className="text-xs text-slate-400">({formatBytes(f.size)})</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="cursor-pointer text-red-500 hover:text-red-700"
                      >
                        <X className="size-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="size-4 accent-brand-600"
              />
              نشر المحاضرة فوراً للطلاب
            </label>

            {formError && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{formError}</p>}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setShowCreate(false)}>
                إلغاء
              </Button>
              <Button type="submit" disabled={!!uploadingStatus}>
                {uploadingStatus ? "جارٍ الحفظ والرفع..." : "حفظ ونشر المحاضرة"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* قائمة المحاضرات */}
      {filteredLectures.length === 0 ? (
        <Card className="py-12 text-center text-slate-500">
          <BookOpen className="mx-auto mb-3 size-10 text-slate-300" />
          لا توجد محاضرات مطابقة حالياً.
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredLectures.map((lec) => {
            const accessSecs = lec.lecture_access.map((a) => a.section).filter(Boolean);
            const accessStusCount = lec.lecture_access.filter((a) => a.student_id).length;

            return (
              <Card key={lec.id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold text-slate-900">{lec.title}</h3>
                      {lec.week && <Badge tone="brand">الأسبوع {lec.week}</Badge>}
                      <Badge tone={lec.is_practical ? "green" : "slate"}>
                        {lec.is_practical ? "عملي" : "نظري"}
                      </Badge>
                      {lec.visibility === "private" ? (
                        <Badge tone="amber">
                          <Lock className="size-3" /> خاصة
                          {accessSecs.length > 0 ? ` (شعبة ${accessSecs.join("، ")})` : ""}
                          {accessStusCount > 0 ? ` (${accessStusCount} طالب)` : ""}
                        </Badge>
                      ) : (
                        <Badge tone="brand"><Globe className="size-3" /> عامة</Badge>
                      )}
                      {!lec.published && <Badge tone="red">مخفية (مسودة)</Badge>}
                    </div>
                    {lec.description && (
                      <p className="mt-2 text-sm leading-6 text-slate-600">{lec.description}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(() => toggleLecturePublished(subjectId, lec.id, !lec.published))
                      }
                    >
                      {lec.published ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      {lec.published ? "إخفاء" : "نشر"}
                    </Button>
                    <Button size="sm" variant="white" onClick={() => startEditAccess(lec)}>
                      <Settings2 className="size-4" />
                      الخصوصية
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={isPending}
                      onClick={() => {
                        if (confirm("هل أنت متأكد من حذف هذه المحاضرة وجميع ملفاتها؟")) {
                          startTransition(() => deleteLecture(subjectId, lec.id));
                        }
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>

                {/* تعديل الخصوصية */}
                {editingAccessId === lec.id && (
                  <div className="space-y-3 rounded-2xl border border-brand-200 bg-brand-50/40 p-4">
                    <div className="flex gap-3">
                      <label className="flex items-center gap-2 text-sm font-medium">
                        <input
                          type="radio"
                          checked={editVis === "public"}
                          onChange={() => setEditVis("public")}
                        />
                        عامة لجميع طلاب المادة
                      </label>
                      <label className="flex items-center gap-2 text-sm font-medium">
                        <input
                          type="radio"
                          checked={editVis === "private"}
                          onChange={() => setEditVis("private")}
                        />
                        خاصة (شعب / طلاب محددين)
                      </label>
                    </div>

                    {editVis === "private" && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-2">
                          {allSections.map((sec) => (
                            <label
                              key={sec}
                              className={cn(
                                "cursor-pointer rounded-lg border px-3 py-1 text-xs font-semibold",
                                editSecs.includes(sec)
                                  ? "border-brand-600 bg-brand-600 text-white"
                                  : "border-slate-200 bg-white",
                              )}
                            >
                              <input
                                type="checkbox"
                                className="hidden"
                                checked={editSecs.includes(sec)}
                                onChange={() => toggleItem(editSecs, sec, setEditSecs)}
                              />
                              شعبة {sec}
                            </label>
                          ))}
                        </div>
                        <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2">
                          {students.map((st) => (
                            <label key={st.id} className="flex items-center gap-2 px-2 py-1 text-xs">
                              <input
                                type="checkbox"
                                checked={editStus.includes(st.id)}
                                onChange={() => toggleItem(editStus, st.id, setEditStus)}
                              />
                              <span>{st.full_name ?? st.email}</span>
                              {st.section && <span className="text-slate-400">(شعبة {st.section})</span>}
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="ghost" onClick={() => setEditingAccessId(null)}>
                        إلغاء
                      </Button>
                      <Button size="sm" onClick={() => handleSaveAccess(lec.id)}>
                        حفظ التعديلات
                      </Button>
                    </div>
                  </div>
                )}

                {/* الملفات المرفقة */}
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  {lec.lecture_files.length === 0 ? (
                    <p className="text-xs text-slate-400">لا توجد ملفات مرفقة بهذه المحاضرة.</p>
                  ) : (
                    lec.lecture_files.map((f) => (
                      <div
                        key={f.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="size-4 shrink-0 text-brand-600" />
                          <span className="truncate font-medium text-slate-800">{f.file_name}</span>
                          {f.size_bytes && (
                            <span className="text-xs text-slate-400">({formatBytes(f.size_bytes)})</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenFile(f)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-brand-700 ring-1 ring-slate-200 hover:bg-brand-50"
                          >
                            <Download className="size-3.5" /> فتح / تحميل
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`حذف الملف ${f.file_name}؟`)) {
                                startTransition(() => deleteLectureFile(subjectId, f.id, f.storage_path));
                              }
                            }}
                            className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="حذف الملف"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}

                  <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700">
                    <Plus className="size-3.5" />
                    إرفاق ملفات إضافية
                    <input
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => handleAddMoreFiles(lec.id, e.target.files)}
                    />
                  </label>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
