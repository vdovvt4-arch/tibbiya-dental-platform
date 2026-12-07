import type { Metadata } from "next";
import { Plus, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { demoStages, demoSubjects } from "@/lib/demo";
import { adminCreateSubject, adminDeleteSubject, adminTogglePractical } from "./actions";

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
            has_practical: s.has_practical,
            enrollments: [{ count: s.enrolledCount }],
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
            "id, stage_id, name, name_en, has_practical, enrollments(count), teacher_subjects(profiles(full_name, academic_title, teacher_status))",
          )
          .order("name"),
      ]);

  type SubjectRow = {
    id: string;
    stage_id: number;
    name: string;
    name_en?: string | null;
    has_practical: boolean;
    enrollments: { count: number }[];
    teacher_subjects: {
      profiles: { full_name: string | null; academic_title: string | null; teacher_status: string | null } | null;
    }[];
  };

  const allSubjects = (subjects ?? []) as unknown as SubjectRow[];

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="المواد والمراحل الدراسية"
        subtitle="إضافة المواد وتعديلها؛ أي مادة جديدة يُسجَّل فيها طلاب المرحلة تلقائياً"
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
          <div className="flex flex-col justify-end gap-3 lg:col-span-2">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" name="has_practical" defaultChecked className="size-4 accent-brand-600" />
              تحتوي جزءاً عملياً
            </label>
            <Button type="submit" className="w-full">إضافة المادة</Button>
          </div>
        </form>
      </Card>

      <div className="space-y-6">
        {(stages ?? []).map((stage) => {
          const stageSubjects = allSubjects.filter((s) => s.stage_id === stage.id);
          return (
            <Card key={stage.id}>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-900">{stage.name}</h2>
                <Badge>{stageSubjects.length} مادة</Badge>
              </div>
              {stageSubjects.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-400">لا توجد مواد في هذه المرحلة.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {stageSubjects.map((sub) => {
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
                            <span className="font-semibold text-slate-900">{sub.name}</span>
                            {sub.name_en && (
                              <span dir="ltr" className="rounded-lg bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
                                {sub.name_en}
                              </span>
                            )}
                            <Badge tone={sub.has_practical ? "green" : "slate"}>
                              {sub.has_practical ? "نظري + عملي" : "نظري فقط"}
                            </Badge>
                            <Badge tone="slate">{sub.enrollments[0]?.count ?? 0} طالب</Badge>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {teachers.length > 0
                              ? `الأساتذة: ${teachers.map((t) => `${t!.academic_title ?? ""} ${t!.full_name}`.trim()).join("، ")}`
                              : "لم يُعيّن أستاذ موثّق بعد"}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <form action={adminTogglePractical}>
                            <input type="hidden" name="id" value={sub.id} />
                            <input type="hidden" name="next" value={String(!sub.has_practical)} />
                            <Button type="submit" size="sm" variant="white">
                              {sub.has_practical ? "تحويل لنظري فقط" : "تفعيل العملي"}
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
