import Link from "next/link";
import type { Metadata } from "next";
import { Bell, BookOpen, CalendarCheck, ChartColumn, Library, Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Card, StatCard, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { demoGradeItems, demoLectures, demoStages, demoSubjects } from "@/lib/demo";
import { addSubject } from "./actions";

export const metadata: Metadata = { title: "لوحة الأستاذ" };

export default async function TeacherHome() {
  const { supabase, profile, isDemo } = await requireUser("teacher");

  const [{ data: links }, { data: stages }, { count: lecturesCount }] = isDemo
    ? [
        {
          data: demoSubjects.slice(0, 3).map((s) => ({
            subject: {
              id: s.id,
              name: s.name,
              stage_id: s.stage_id,
              has_practical: s.has_practical,
              stages: { name: "المرحلة الرابعة" },
              enrollments: [{ count: s.enrolledCount }],
              grade_items: [{ count: demoGradeItems.filter((g) => g.subject_id === s.id).length }],
            },
          })),
        },
        { data: demoStages },
        { count: demoLectures.length },
      ]
    : await Promise.all([
        supabase
          .from("teacher_subjects")
          .select("subject:subjects(id, name, name_en, stage_id, has_practical, stages(name), enrollments(count), grade_items(count))")
          .eq("teacher_id", profile.id),
        supabase.from("stages").select("id, name").order("id"),
        supabase.from("lectures").select("id", { count: "exact", head: true }).eq("teacher_id", profile.id),
      ]);

  type Row = {
    subject: {
      id: string;
      name: string;
      name_en?: string | null;
      stage_id: number;
      has_practical: boolean;
      stages: { name: string } | null;
      enrollments: { count: number }[];
      grade_items: { count: number }[];
    } | null;
  };
  const subjects = ((links ?? []) as unknown as Row[])
    .map((l) => l.subject)
    .filter((s) => s !== null)
    .sort((a, b) => a.stage_id - b.stage_id);
  const totalStudents = subjects.reduce((n, s) => n + (s.enrollments[0]?.count ?? 0), 0);
  const totalGradeItems = subjects.reduce((n, s) => n + (s.grade_items[0]?.count ?? 0), 0);

  return (
    <AppShell profile={profile}>
      <PageTitle title={`أهلاً ${profile.academic_title ?? ""} ${profile.full_name ?? ""}`} subtitle="لوحة تحكم الأستاذ" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="موادي" value={subjects.length} icon={<Library className="size-6" />} />
        <StatCard label="الطلاب" value={totalStudents} icon={<BookOpen className="size-6" />} hint="مجموع طلاب موادي" />
        <StatCard label="محاضراتي" value={lecturesCount ?? 0} icon={<CalendarCheck className="size-6" />} />
        <StatCard label="بنود الدرجات" value={totalGradeItems} icon={<ChartColumn className="size-6" />} />
      </div>

      <h2 id="subjects" className="mt-10 mb-4 text-xl font-bold text-slate-900">موادي الدراسية</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {subjects.map((s) => (
          <Card key={s.id} className="flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{s.name}</h3>
                  {s.name_en && <p dir="ltr" className="text-xs font-medium text-brand-600">{s.name_en}</p>}
                </div>
                <Badge>{s.stages?.name}</Badge>
              </div>
              <p className="mt-2 text-sm text-slate-500">{s.enrollments[0]?.count ?? 0} طالب مسجّل</p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2 text-xs font-semibold">
              <Link
                href={`/teacher/subjects/${s.id}/lectures`}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-50 py-2.5 text-brand-700 transition hover:bg-brand-600 hover:text-white"
              >
                <BookOpen className="size-4" /> المحاضرات
              </Link>
              <Link
                href={`/teacher/subjects/${s.id}/attendance`}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-50 py-2.5 text-brand-700 transition hover:bg-brand-600 hover:text-white"
              >
                <CalendarCheck className="size-4" /> الحضور (QR)
              </Link>
              <Link
                href={`/teacher/subjects/${s.id}/grades`}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-50 py-2.5 text-brand-700 transition hover:bg-brand-600 hover:text-white"
              >
                <ChartColumn className="size-4" /> الدرجات
              </Link>
              <Link
                href={`/teacher/subjects/${s.id}/announcements`}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-50 py-2.5 text-brand-700 transition hover:bg-brand-600 hover:text-white"
              >
                <Bell className="size-4" /> الإعلانات
              </Link>
            </div>
          </Card>
        ))}

        {/* إضافة مادة */}
        <Card className="border-dashed">
          <h3 className="flex items-center gap-2 font-bold text-slate-900">
            <Plus className="size-5 text-brand-600" /> إضافة مادة أخرى
          </h3>
          <form action={addSubject} className="mt-4 space-y-3">
            <select name="stage_id" className="input">
              {(stages ?? []).map((st) => (
                <option key={st.id} value={st.id}>{st.name}</option>
              ))}
            </select>
            <input name="name" required minLength={2} placeholder="اسم المادة" className="input" />
            <Button type="submit" variant="secondary" className="w-full">إضافة</Button>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
