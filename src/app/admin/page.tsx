import type { Metadata } from "next";
import { BookOpen, Check, GraduationCap, Library, Presentation, X } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Card, StatCard, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { setTeacherStatus } from "./actions";
import { site } from "@/lib/site";
import { demoLectures, demoPendingTeachers, demoSubjects } from "@/lib/demo";

export const metadata: Metadata = { title: "لوحة العمادة" };

export default async function AdminHome() {
  const { supabase, profile, isDemo } = await requireUser("admin");

  const count = (q: PromiseLike<{ count: number | null }>) => q.then((r) => r.count ?? 0);

  type StageStat = { stage_id: number; stage_name: string; students_count: number };

  const [students, teachers, subjectsCount, lecturesCount, { data: teacherRows }, { data: stageStats }] = isDemo
    ? [
        320,
        18,
        demoSubjects.length,
        demoLectures.length,
        {
          data: demoPendingTeachers.map((t) => ({
            ...t,
            teacher_subjects: t.subjects.map((s) => ({
              subjects: { name: s.name, stages: { name: s.stage } },
            })),
          })),
        },
        {
          data: [
            { stage_id: 1, stage_name: "المرحلة الأولى", students_count: 72 },
            { stage_id: 2, stage_name: "المرحلة الثانية", students_count: 68 },
            { stage_id: 3, stage_name: "المرحلة الثالثة", students_count: 62 },
            { stage_id: 4, stage_name: "المرحلة الرابعة", students_count: 64 },
            { stage_id: 5, stage_name: "المرحلة الخامسة", students_count: 54 },
          ] as StageStat[],
        },
      ]
    : await Promise.all([
        count(supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student")),
        count(supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "teacher").eq("teacher_status", "approved")),
        count(supabase.from("subjects").select("id", { count: "exact", head: true })),
        count(supabase.from("lectures").select("id", { count: "exact", head: true })),
        supabase
          .from("profiles")
          .select("id, full_name, email, academic_title, teacher_status, created_at, teacher_subjects(subjects(name, stages(name)))")
          .eq("role", "teacher")
          .order("created_at", { ascending: false }),
        supabase.rpc("get_students_by_stage"),
      ]);

  const stagesBreakdown = (stageStats ?? []) as StageStat[];

  type T = {
    id: string;
    full_name: string | null;
    email: string | null;
    academic_title: string | null;
    teacher_status: "pending" | "approved" | "rejected";
    created_at: string;
    teacher_subjects: { subjects: { name: string; stages: { name: string } | null } | null }[];
  };
  const all = (teacherRows ?? []) as unknown as T[];
  const pending = all.filter((t) => t.teacher_status === "pending");
  const others = all.filter((t) => t.teacher_status !== "pending");

  const statusBadge = {
    approved: <Badge tone="green">موثّق</Badge>,
    rejected: <Badge tone="red">مرفوض</Badge>,
    pending: <Badge tone="amber">بانتظار الموافقة</Badge>,
  };

  const TeacherRow = ({ t }: { t: T }) => (
    <div className="flex flex-col gap-4 border-b border-slate-100 py-4 last:border-0 md:flex-row md:items-center md:justify-between">
      <div>
        <div className="flex items-center gap-2">
          <p className="font-semibold text-slate-900">{t.academic_title} {t.full_name}</p>
          {statusBadge[t.teacher_status]}
        </div>
        <p className="text-sm text-slate-500" dir="ltr">{t.email}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {t.teacher_subjects.map((ts, i) => ts.subjects && (
            <Badge key={i} tone="slate">{ts.subjects.name} · {ts.subjects.stages?.name}</Badge>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        {t.teacher_status !== "approved" && (
          <form action={setTeacherStatus}>
            <input type="hidden" name="teacher_id" value={t.id} />
            <input type="hidden" name="status" value="approved" />
            <Button size="sm"><Check className="size-4" /> موافقة</Button>
          </form>
        )}
        {t.teacher_status !== "rejected" && (
          <form action={setTeacherStatus}>
            <input type="hidden" name="teacher_id" value={t.id} />
            <input type="hidden" name="status" value="rejected" />
            <Button size="sm" variant="danger"><X className="size-4" /> {t.teacher_status === "approved" ? "إلغاء التوثيق" : "رفض"}</Button>
          </form>
        )}
      </div>
    </div>
  );

  return (
    <AppShell profile={profile}>
      <PageTitle title="لوحة العمادة" subtitle={`${site.college} · ${site.university}`} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="إجمالي الطلاب" value={students} icon={<GraduationCap className="size-6" />} />
        <StatCard label="الأساتذة الموثّقون" value={teachers} icon={<Presentation className="size-6" />} />
        <StatCard label="المواد" value={subjectsCount} icon={<Library className="size-6" />} />
        <StatCard label="المحاضرات" value={lecturesCount} icon={<BookOpen className="size-6" />} />
      </div>

      {stagesBreakdown.length > 0 && (
        <Card className="mt-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">توزيع الطلاب حسب المراحل الدراسية</h2>
            <Badge tone="brand">المجموع: {students} طالب</Badge>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {stagesBreakdown.map((st) => {
              const pct = students > 0 ? Math.round((st.students_count / students) * 100) : 0;
              return (
                <div key={st.stage_id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-500">{st.stage_name}</p>
                  <p className="mt-1 text-2xl font-black text-brand-600">{st.students_count}</p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{pct}% من الطلاب</p>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      <Card id="teachers" className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">طلبات توثيق الأساتذة</h2>
          {pending.length > 0 && <Badge tone="amber">{pending.length} طلب جديد</Badge>}
        </div>
        {pending.length === 0 ? (
          <p className="py-8 text-center text-slate-500">لا توجد طلبات معلّقة ✨</p>
        ) : (
          <div className="mt-2">{pending.map((t) => <TeacherRow key={t.id} t={t} />)}</div>
        )}
      </Card>

      {others.length > 0 && (
        <Card className="mt-6">
          <h2 className="text-lg font-bold text-slate-900">جميع الأساتذة</h2>
          <div className="mt-2">{others.map((t) => <TeacherRow key={t.id} t={t} />)}</div>
        </Card>
      )}
    </AppShell>
  );
}
