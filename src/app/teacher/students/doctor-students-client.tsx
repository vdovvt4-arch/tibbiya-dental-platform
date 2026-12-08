"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  Check,
  ClipboardList,
  Eye,
  EyeOff,
  Plus,
  Search,
  ShieldCheck,
  Sliders,
  Trash2,
  Users,
} from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { doctorBadgeMeta } from "@/lib/college";
import { sections as allSections } from "@/lib/site";
import { cn } from "@/lib/utils";
import type {
  DoctorBadgeType,
  DoctorTask,
  DoctorTaskStatus,
  TeacherStudentNote,
} from "@/lib/types";
import {
  createDoctorTask,
  deleteDoctorTask,
  excuseStudentSession,
  saveDoctorStudentNote,
  teacherExpelStudentFromPlatform,
  teacherRemoveStudentFromSubject,
  updateTaskStatus,
} from "./actions";

export interface TeacherStudentEntry {
  id: string;
  full_name: string | null;
  email: string | null;
  section: string | null;
  absentSessions: { id: string; title: string; session_date: string }[];
}

export function DoctorStudentsClient({
  subjectId,
  students,
  notes,
  tasks,
  taskStatuses,
}: {
  subjectId: string;
  students: TeacherStudentEntry[];
  notes: TeacherStudentNote[];
  tasks: DoctorTask[];
  taskStatuses: DoctorTaskStatus[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<"roster" | "tasks">("roster");
  const [search, setSearch] = useState("");
  const [secFilter, setSecFilter] = useState("all");
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [targetMode, setTargetMode] = useState<"all" | "section" | "student">("all");
  const [activeTaskId, setActiveTaskId] = useState<string | null>(tasks[0]?.id ?? null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const noteMap = new Map(notes.map((n) => [n.student_id, n]));
  const statusMap = new Map(taskStatuses.map((s) => [`${s.task_id}:${s.student_id}`, s]));

  const filteredStudents = students.filter((st) => {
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

  function handleSaveNote(formData: FormData) {
    setFeedbackMsg(null);
    startTransition(async () => {
      const res = await saveDoctorStudentNote(formData);
      if (res.error) {
        alert(res.error);
      } else {
        setEditingStudentId(null);
        setFeedbackMsg("تم حفظ التخصيص والتقييم للطالب وإشعاره بنجاح ✓");
        router.refresh();
      }
    });
  }

  function handleExcuse(sessionId: string, studentId: string) {
    setFeedbackMsg(null);
    startTransition(async () => {
      const res = await excuseStudentSession(subjectId, sessionId, studentId);
      if (res.error) {
        alert(res.error);
      } else {
        setFeedbackMsg("تم تحويل الغياب إلى إجازة رسمية ✓");
        router.refresh();
      }
    });
  }

  function handleCreateTask(formData: FormData) {
    setFeedbackMsg(null);
    startTransition(async () => {
      const res = await createDoctorTask(formData);
      if (res.error) {
        alert(res.error);
      } else {
        setFeedbackMsg("تم نشر التكليف الجديد للطلاب بنجاح ✓");
        router.refresh();
      }
    });
  }

  function handleTaskStudentStatus(formData: FormData) {
    setFeedbackMsg(null);
    startTransition(async () => {
      const res = await updateTaskStatus(formData);
      if (res.error) {
        alert(res.error);
      } else {
        setFeedbackMsg("تم تحديث تقييم الطالب في التكليف ✓");
        router.refresh();
      }
    });
  }

  const activeTask = tasks.find((t) => t.id === activeTaskId) ?? tasks[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="flex gap-2 border-b border-slate-200 pb-px">
        {[
          { key: "roster" as const, label: `ملفات وتخصيصات الطلاب (${students.length})`, icon: Users },
          { key: "tasks" as const, label: `التكليفات والواجبات الخاصة (${tasks.length})`, icon: ClipboardList },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-bold transition",
              tab === key
                ? "border-brand-600 text-brand-700"
                : "border-transparent text-slate-500 hover:border-slate-300",
            )}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>

      {feedbackMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <Check className="size-4" />
          {feedbackMsg}
        </div>
      )}

      {/* التبويب الأول: تخصيصات الدكتور على الطلاب */}
      {tab === "roster" && (
        <div className="space-y-4">
          <Card className="flex flex-wrap items-center gap-3 p-4">
            <div className="relative min-w-60 flex-1">
              <Search className="pointer-events-none absolute top-3 right-3.5 size-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث عن طالب بالاسم أو البريد..."
                className="input pr-10"
              />
            </div>
            <select value={secFilter} onChange={(e) => setSecFilter(e.target.value)} className="input w-40">
              <option value="all">جميع الشعب</option>
              {allSections.map((sec) => (
                <option key={sec} value={sec}>شعبة {sec}</option>
              ))}
            </select>
          </Card>

          {filteredStudents.length === 0 ? (
            <Card className="py-10 text-center text-sm text-slate-500">لا يوجد طلاب مسجلون في هذه المادة.</Card>
          ) : (
            <div className="space-y-3">
              {filteredStudents.map((st) => {
                const existing = noteMap.get(st.id);
                const isEditing = editingStudentId === st.id;
                const badgeInfo = existing?.badge ? doctorBadgeMeta[existing.badge as DoctorBadgeType] : null;

                return (
                  <Card key={st.id} className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">{st.full_name ?? "طالب"}</h3>
                          {st.section && <Badge tone="slate">شعبة {st.section}</Badge>}
                          {badgeInfo && <Badge tone={badgeInfo.tone}>{badgeInfo.label}</Badge>}
                          {existing && Number(existing.bonus_points) > 0 && (
                            <Badge tone="green">+{existing.bonus_points} بونص</Badge>
                          )}
                          {st.absentSessions.length > 0 && (
                            <Badge tone={st.absentSessions.length >= 3 ? "red" : "amber"}>
                              {st.absentSessions.length} غياب
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-500" dir="ltr">{st.email}</p>
                        {existing?.note && (
                          <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-700">
                            {existing.visible_to_student ? (
                              <Eye className="size-3.5 text-emerald-600" />
                            ) : (
                              <EyeOff className="size-3.5 text-slate-400" />
                            )}
                            <span>{existing.note}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant={isEditing ? "primary" : "white"}
                          onClick={() => setEditingStudentId(isEditing ? null : st.id)}
                        >
                          <Sliders className="size-3.5" />
                          {isEditing ? "إغلاق" : "تخصيص وتقييم الطالب"}
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={isPending}
                          onClick={() => {
                            if (!confirm(`إخراج الطالب "${st.full_name ?? "طالب"}" من هذه المادة؟`)) return;
                            startTransition(async () => {
                              const res = await teacherRemoveStudentFromSubject(subjectId, st.id);
                              if (res.error) alert(res.error);
                              else {
                                setFeedbackMsg("تم إخراج الطالب من المادة ✓");
                                router.refresh();
                              }
                            });
                          }}
                        >
                          طرد من المادة
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={isPending}
                          onClick={() => {
                            if (!confirm(`هل أنت متأكد من طرد وحذف الطالب "${st.full_name ?? "طالب"}" نهائياً من المنصة؟ لا يمكن التراجع.`)) return;
                            startTransition(async () => {
                              const res = await teacherExpelStudentFromPlatform(subjectId, st.id);
                              if (res.error) alert(res.error);
                              else {
                                setFeedbackMsg("تم طرد وحذف الطالب نهائياً من المنصة ✓");
                                router.refresh();
                              }
                            });
                          }}
                        >
                          <Trash2 className="size-3.5" /> حذف من المنصة
                        </Button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <form action={handleSaveNote} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          <input type="hidden" name="subject_id" value={subjectId} />
                          <input type="hidden" name="student_id" value={st.id} />

                          <div>
                            <label className="label">الوسام التقديري من الدكتور</label>
                            <select name="badge" defaultValue={existing?.badge ?? ""} className="input">
                              <option value="">بدون وسام</option>
                              <option value="star">⭐ طالب متميز</option>
                              <option value="clinical">🦷 أداء سريري ممتاز</option>
                              <option value="attention">⚠️ تحتاج متابعة</option>
                              <option value="research">🔬 مكلّف بمهمة علمية</option>
                            </select>
                          </div>

                          <div>
                            <label className="label">نقاط البونص (Bonus)</label>
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              max="50"
                              name="bonus_points"
                              defaultValue={existing?.bonus_points ?? 0}
                              className="input"
                            />
                          </div>

                          <div className="flex items-end">
                            <label className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                name="visible_to_student"
                                defaultChecked={existing?.visible_to_student ?? true}
                                className="size-4 accent-brand-600"
                              />
                              مرئي للطالب مع إشعار
                            </label>
                          </div>

                          <div className="sm:col-span-2 lg:col-span-3">
                            <label className="label">ملاحظة / توجيه علمي أو سريري خاص</label>
                            <textarea
                              name="note"
                              rows={2}
                              defaultValue={existing?.note ?? ""}
                              placeholder="اكتب توجيهاً للطالب أو ملاحظة خاصة لتقييم أدائه..."
                              className="input"
                            />
                          </div>

                          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                            <Button type="button" size="sm" variant="ghost" onClick={() => setEditingStudentId(null)}>
                              إلغاء
                            </Button>
                            <Button type="submit" size="sm" disabled={isPending}>
                              <Award className="size-4" /> حفظ التخصيص
                            </Button>
                          </div>
                        </form>

                        {st.absentSessions.length > 0 && (
                          <div className="border-t border-slate-200 pt-3">
                            <p className="mb-2 text-xs font-bold text-slate-700">
                              جلسات مسجل فيها غياب — يمكنك تحويل أي منها إلى مجاز بعذر:
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {st.absentSessions.map((ses) => (
                                <button
                                  key={ses.id}
                                  type="button"
                                  disabled={isPending}
                                  onClick={() => handleExcuse(ses.id, st.id)}
                                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 transition hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700"
                                >
                                  <ShieldCheck className="size-3.5" />
                                  إجازة غياب: {ses.title} ({ses.session_date})
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* التبويب الثاني: التكليفات والمهام السريرية الخاصة */}
      {tab === "tasks" && (
        <div className="space-y-6">
          <Card className="border-brand-200">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Plus className="size-5 text-brand-600" />
              إسناد تكليف أو مهمة جديدة للطلاب
            </h2>
            <form action={handleCreateTask} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <input type="hidden" name="subject_id" value={subjectId} />
              <div className="sm:col-span-2">
                <label className="label">عنوان التكليف / الحالة السريرية</label>
                <input name="title" required minLength={2} placeholder="مثال: تسليم حالة Class II أو تقرير الأسبوع" className="input" />
              </div>
              <div>
                <label className="label">آخر موعد</label>
                <input type="date" name="due_date" className="input" />
              </div>
              <div>
                <label className="label">الدرجة القصوى</label>
                <input type="number" name="max_points" defaultValue="10" min="1" max="100" className="input" />
              </div>

              <div>
                <label className="label">الفئة المستهدفة</label>
                <select
                  name="target_mode"
                  value={targetMode}
                  onChange={(e) => setTargetMode(e.target.value as "all" | "section" | "student")}
                  className="input"
                >
                  <option value="all">جميع طلاب المادة</option>
                  <option value="section">شعبة محددة</option>
                  <option value="student">طالب محدد بالاسم</option>
                </select>
              </div>

              {targetMode === "section" && (
                <div>
                  <label className="label">اختر الشعبة</label>
                  <select name="target_section" className="input">
                    {allSections.map((sec) => (
                      <option key={sec} value={sec}>شعبة {sec}</option>
                    ))}
                  </select>
                </div>
              )}

              {targetMode === "student" && (
                <div className="sm:col-span-2">
                  <label className="label">اختر الطالب</label>
                  <select name="target_student_id" required className="input">
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.full_name} {st.section ? `(شعبة ${st.section})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="sm:col-span-2 lg:col-span-4">
                <label className="label">تفاصيل التكليف (اختياري)</label>
                <textarea name="description" rows={2} placeholder="اشرح المطلوب من الطالب بدقة..." className="input" />
              </div>

              <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
                <Button type="submit" disabled={isPending}>نشر التكليف للطلاب</Button>
              </div>
            </form>
          </Card>

          {tasks.length === 0 ? (
            <Card className="py-10 text-center text-sm text-slate-500">لم تقم بإنشاء تكليفات لهذه المادة بعد.</Card>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-4">
                <h3 className="text-sm font-bold text-slate-700">التكليفات ({tasks.length})</h3>
                {tasks.map((tk) => (
                  <button
                    key={tk.id}
                    type="button"
                    onClick={() => setActiveTaskId(tk.id)}
                    className={cn(
                      "w-full cursor-pointer rounded-2xl border p-4 text-right transition",
                      activeTask?.id === tk.id
                        ? "border-brand-600 bg-brand-50/70 ring-2 ring-brand-100"
                        : "border-slate-200 bg-white hover:bg-slate-50",
                    )}
                  >
                    <p className="font-bold text-slate-900">{tk.title}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {tk.target_student_id
                        ? "موجّه لطالب محدد"
                        : tk.target_section
                          ? `شعبة ${tk.target_section}`
                          : "جميع الطلاب"}
                      {tk.due_date ? ` · ${tk.due_date}` : ""}
                    </p>
                  </button>
                ))}
              </div>

              {activeTask && (
                <Card className="space-y-4 lg:col-span-8">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">{activeTask.title}</h3>
                      {activeTask.description && (
                        <p className="mt-1 text-sm text-slate-600">{activeTask.description}</p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => startTransition(async () => {
                        await deleteDoctorTask(subjectId, activeTask.id);
                        router.refresh();
                      })}
                    >
                      <Trash2 className="size-4" /> حذف التكليف
                    </Button>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {students
                      .filter((st) => {
                        if (activeTask.target_student_id) return st.id === activeTask.target_student_id;
                        if (activeTask.target_section) return st.section === activeTask.target_section;
                        return true;
                      })
                      .map((st) => {
                        const stStatus = statusMap.get(`${activeTask.id}:${st.id}`);
                        return (
                          <form
                            key={st.id}
                            action={handleTaskStudentStatus}
                            className="flex flex-wrap items-center justify-between gap-2 py-3"
                          >
                            <input type="hidden" name="subject_id" value={subjectId} />
                            <input type="hidden" name="task_id" value={activeTask.id} />
                            <input type="hidden" name="student_id" value={st.id} />

                            <div className="min-w-44">
                              <p className="text-sm font-semibold text-slate-900">{st.full_name}</p>
                              {st.section && <p className="text-xs text-slate-400">شعبة {st.section}</p>}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <select
                                name="status"
                                defaultValue={stStatus?.status ?? "pending"}
                                className="input w-36 py-1.5 text-xs"
                              >
                                <option value="pending">قيد المتابعة</option>
                                <option value="completed">مكتمل ✓</option>
                                <option value="needs_revision">يحتاج مراجعة</option>
                                <option value="excused">معفى</option>
                              </select>
                              <input
                                name="feedback"
                                defaultValue={stStatus?.feedback ?? ""}
                                placeholder="ملاحظة قصيرة..."
                                className="input w-44 py-1.5 text-xs"
                              />
                              <Button type="submit" size="sm" variant="white" disabled={isPending}>
                                حفظ
                              </Button>
                            </div>
                          </form>
                        );
                      })}
                  </div>
                </Card>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
