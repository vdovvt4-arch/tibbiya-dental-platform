import Link from "next/link";
import type { Metadata } from "next";
import { BookOpen, FileText, FlaskConical, Plus, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card } from "@/components/ui/card";
import { Button, buttonClass } from "@/components/ui/button";
import { demoStages, demoSubjects } from "@/lib/demo";
import { adminCreateSubject, adminDeleteSubject, adminToggleCourseType } from "./actions";

export const metadata: Metadata = { title: "إدارة المواد والمراحل" };

export default async function AdminSubjectsPage() {
  const { supabase, profile, isDemo } = await requireUser("admin");

  const [{ data: stages }, { data: subjects }] = isDemo
    ? [
        { data: demoStages },
        {
          data: demoSubjects.map((s) => ({
            id: s.id,
            stage_id: s.stage_id,
            name: s.name,
            name_en: s.name_en ?? null,
            course_type: s.course_type ?? "theory",
            enrollments: [{ count: s.enrolledCount }],
            lectures: [{ count: s.lectureCount }],
            teacher_subjects: [
              { profiles: { full_name: s.teacherName, academic_title: null, teacher_status: "approved" } },
            ],
          })),
        },
      ]
    : await Promise.all([
        supabase.from("stages").select("id, name").order("id"),
        supabase
          .from("subjects")
          .select(
            "id, stage_id, name, name_en, course_type, enrollments(count), lectures(count), teacher_subjects(profiles(full_name, academic_title, teacher_status))",
          )
          .order("course_type", { ascending: false })
          .order("name"),
      ]);

  type SubjectRow = {
    id: string;
    stage_id: number;
    name: string;
    name_en?: string | null;
    course_type?: "theory" | "practical";
    enrollments: { count: number }[];
    lectures: { count: number }[];
    teacher_subjects: {
      profiles: { full_name: string | null; academic_title: string | null; teacher_status: string | null } | null;
    }[];
  };

  const allSubjects = (subjects ?? []) as unknown as SubjectRow[];

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="المواد والمراحل الدراسية (عزل النظري والعملي)"
        subtitle="كل مادة نظرية وكل مختبر/عيادة عملية تعتبر مادة مستقلة بذاتها بتدريس وحضور ودرجات منفصلة"
      />

      <Card className="mb-8 border-brand-200">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Plus className="size-5 text-brand-600" />
          إضافة مادة دراسية جديدة
        </h2>
        <form action={adminCreateSubject} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="label">المرحلة</label>
            <select name="stage_id" className="input">
              {(stages ?? []).map((st) => (
                <option key={st.id} value={st.id}>{st.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">اسم المادة (بالعربي)</label>
            <input name="name" required minLength={2} placeholder="مثال: زراعة الأسنان" className="input" />
          </div>
          <div>
            <label className="label">اسم المادة (English)</label>
            <input name="name_en" dir="ltr" placeholder="e.g. Dental Implantology" className="input text-left" />
          </div>
          <div>
            <label className="label">نوع المادة</label>
            <select name="creation_mode" defaultValue="both" className="input">
              <option value="both">نظري + عملي (مادتين منفصلتين)</option>
              <option value="theory">نظري فقط</option>
              <option value="practical">عملي / عيادة فقط</option>
            </select>
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full">إضافة المادة</Button>
          </div>
        </form>
      </Card>

      <div className="space-y-6">
        {(stages ?? []).map((stage) => {
          const stageSubjects = allSubjects.filter((s) => s.stage_id === stage.id);
          const theoryCount = stageSubjects.filter((s) => (s.course_type ?? "theory") === "theory").length;
          const practicalCount = stageSubjects.filter((s) => s.course_type === "practical").length;
          return (
            <Card key={stage.id}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-900">{stage.name}</h2>
                <div className="flex flex-wrap gap-2">
                  <Badge tone="brand">{theoryCount} نظري</Badge>
                  <Badge tone="green">{practicalCount} عملي</Badge>
                  <Badge tone="slate">المجموع: {stageSubjects.length}</Badge>
                </div>
              </div>
              {stageSubjects.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-400">لا توجد مواد في هذه المرحلة.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {stageSubjects.map((sub) => {
                    const isPractical = sub.course_type === "practical";
                    const teachers = sub.teacher_subjects
                      .map((t) => t.profiles)
                      .filter((p) => p?.teacher_status === "approved");
                    return (
                      <div
                        key={sub.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`grid size-8 place-items-center rounded-lg ${
                                isPractical ? "bg-emerald-50 text-emerald-600" : "bg-blue-50 text-blue-600"
                              }`}
                            >
                              {isPractical ? <FlaskConical className="size-4" /> : <BookOpen className="size-4" />}
                            </span>
                            <span className="font-semibold text-slate-900">{sub.name}</span>
                            {sub.name_en && (
                              <span dir="ltr" className="rounded-lg bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                                {sub.name_en}
                              </span>
                            )}
                            <Badge tone={isPractical ? "green" : "brand"}>
                              {isPractical ? "عملي / عيادة" : "نظري"}
                            </Badge>
                            <Badge tone="brand">{sub.lectures?.[0]?.count ?? 0} محاضرة</Badge>
                            <Badge tone="slate">{sub.enrollments[0]?.count ?? 0} طالب</Badge>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {teachers.length > 0
                              ? `الأساتذة: ${teachers.map((t) => `${t!.academic_title ?? ""} ${t!.full_name}`.trim()).join("، ")}`
                              : "لم يُعيّن أستاذ موثّق بعد"}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={`/admin/subjects/${sub.id}`} className={buttonClass("secondary", "sm")}>
                            <FileText className="size-3.5" /> الملفات ({sub.lectures?.[0]?.count ?? 0})
                          </Link>
                          <form action={adminToggleCourseType}>
                            <input type="hidden" name="id" value={sub.id} />
                            <input type="hidden" name="next" value={isPractical ? "theory" : "practical"} />
                            <Button type="submit" size="sm" variant="white">
                              {isPractical ? "تحويل لنظري" : "تحويل لعملي"}
                            </Button>
                          </form>
                          <form action={adminDeleteSubject}>
                            <input type="hidden" name="id" value={sub.id} />
                            <Button type="submit" size="sm" variant="danger" aria-label="حذف المادة">
                              <Trash2 className="size-4" />
                            </Button>
                          </form>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </AppShell>
  );
}
