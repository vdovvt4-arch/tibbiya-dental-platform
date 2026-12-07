import Link from "next/link";
import type { Metadata } from "next";
import {
  Bell,
  BookOpen,
  CalendarCheck,
  ChartColumn,
  FlaskConical,
  Library,
  MessageSquare,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { FavoriteButton } from "@/components/favorite-button";
import { Card, StatCard, Badge } from "@/components/ui/card";
import { Button, buttonClass } from "@/components/ui/button";
import { demoGradeItems, demoLectures, demoStages, demoSubjects } from "@/lib/demo";
import { cn } from "@/lib/utils";
import { addSubject } from "./actions";

export const metadata: Metadata = { title: "لوحة الأستاذ" };

export default async function TeacherHome() {
  const { supabase, profile, isDemo } = await requireUser("teacher");

  const [{ data: links }, { data: stages }, { count: lecturesCount }, { data: favRows }] = isDemo
    ? [
        {
          data: demoSubjects.slice(0, 4).map((s) => ({
            subject: {
              id: s.id,
              name: s.name,
              name_en: s.name_en,
              stage_id: s.stage_id,
              has_practical: s.has_practical,
              course_type: s.course_type ?? "theory",
              stages: { name: "المرحلة الرابعة" },
              enrollments: [{ count: s.enrolledCount }],
              grade_items: [{ count: demoGradeItems.filter((g) => g.subject_id === s.id).length }],
            },
          })),
        },
        { data: demoStages },
        { count: demoLectures.length },
        { data: [] as { subject_id: string | null }[] },
      ]
    : await Promise.all([
        supabase
          .from("teacher_subjects")
          .select("subject:subjects(id, name, name_en, stage_id, has_practical, course_type, stages(name), enrollments(count), grade_items(count))")
          .eq("teacher_id", profile.id),
        supabase.from("stages").select("id, name").order("id"),
        supabase.from("lectures").select("id", { count: "exact", head: true }).eq("teacher_id", profile.id),
        supabase
          .from("favorites")
          .select("subject_id")
          .eq("user_id", profile.id)
          .eq("item_type", "subject"),
      ]);

  type Row = {
    subject: {
      id: string;
      name: string;
      name_en?: string | null;
      stage_id: number;
      has_practical: boolean;
      course_type?: "theory" | "practical";
      stages: { name: string } | null;
      enrollments: { count: number }[];
      grade_items: { count: number }[];
    } | null;
  };
  const subjects = ((links ?? []) as unknown as Row[])
    .map((l) => l.subject)
    .filter((s) => s !== null)
    .sort((a, b) => a.stage_id - b.stage_id);
  const favSubIds = new Set((favRows ?? []).map((f) => f.subject_id).filter(Boolean));
  const totalStudents = subjects.reduce((n, s) => n + (s.enrollments[0]?.count ?? 0), 0);
  const totalGradeItems = subjects.reduce((n, s) => n + (s.grade_items[0]?.count ?? 0), 0);

  return (
    <AppShell profile={profile}>
      <PageTitle
        title={`أهلاً ${profile.academic_title ?? ""} ${profile.full_name ?? ""}`}
        subtitle="لوحة تحكم دكتور المادة — نظري وعملي مفصولان مع أدوات تخصيص الطلاب"
      >
        <Link href="/teacher/students" className={buttonClass("primary", "md", "rounded-2xl shadow-soft")}>
          <Sparkles className="size-4" /> تخصيصات الدكتور على الطلاب
        </Link>
      </PageTitle>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="موادي (نظري / عملي)" value={subjects.length} icon={<Library className="size-6" />} />
        <StatCard label="الطلاب" value={totalStudents} icon={<BookOpen className="size-6" />} hint="مجموع طلاب موادي" />
        <StatCard label="محاضراتي" value={lecturesCount ?? 0} icon={<CalendarCheck className="size-6" />} />
        <StatCard label="بنود الدرجات" value={totalGradeItems} icon={<ChartColumn className="size-6" />} />
      </div>

      {/* بطاقة تخصيصات الدكتور على الطلاب */}
      <Card className="mt-8 border-brand-200 bg-gradient-to-l from-brand-50/70 via-white to-emerald-50/40">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Users className="size-5 text-brand-600" />
              مركز تخصيصات الدكتور على طلاب مواده
            </h2>
            <p className="text-sm text-slate-600">
              امنح الطلاب نقاط بونص، أوسمة تميّز، ملاحظات علمية سرية أو مرئية، عالج الأعذار، وأسند تكليفات ومهام سريرية لكل طالب أو شعبة.
            </p>
          </div>
          <Link href="/teacher/students" className={buttonClass("primary", "md")}>
            فتح مركز تخصيص الطلاب ←
          </Link>
        </div>
      </Card>

      <h2 id="subjects" className="mt-10 mb-4 text-xl font-bold text-slate-900">موادي الدراسية</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {subjects.map((s) => {
          const isPractical = s.course_type === "practical";
          return (
            <Card
              key={s.id}
              className={cn(
                "flex flex-col justify-between border-t-4",
                isPractical ? "border-t-emerald-500" : "border-t-brand-600",
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "grid size-10 shrink-0 place-items-center rounded-xl",
                        isPractical ? "bg-emerald-50 text-emerald-600" : "bg-brand-50 text-brand-600",
                      )}
                    >
                      {isPractical ? <FlaskConical className="size-5" /> : <BookOpen className="size-5" />}
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{s.name}</h3>
                      {s.name_en && <p dir="ltr" className="text-xs font-medium text-brand-600">{s.name_en}</p>}
                    </div>
                  </div>
                  <FavoriteButton itemType="subject" itemId={s.id} initialFavorited={favSubIds.has(s.id)} compact />
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge>{s.stages?.name}</Badge>
                  <Badge tone={isPractical ? "green" : "brand"}>
                    {isPractical ? "عملي / عيادة" : "نظري"}
                  </Badge>
                  <Badge tone="slate">{s.enrollments[0]?.count ?? 0} طالب</Badge>
                </div>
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
                <Link
                  href={`/teacher/subjects/${s.id}/messages`}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-2.5 text-slate-700 transition hover:bg-brand-600 hover:text-white"
                >
                  <MessageSquare className="size-4" /> الرسائل
                </Link>
                <Link
                  href={`/teacher/students?subject=${s.id}`}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 py-2.5 text-emerald-700 transition hover:bg-emerald-600 hover:text-white"
                >
                  <Users className="size-4" /> تخصيص الطلاب
                </Link>
              </div>
            </Card>
          );
        })}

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
            <select name="course_type" className="input">
              <option value="theory">مادة نظري مستقلة</option>
              <option value="practical">مادة عملي / عيادة مستقلة</option>
            </select>
            <input name="name" required minLength={2} placeholder="اسم المادة" className="input" />
            <Button type="submit" variant="secondary" className="w-full">إضافة</Button>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
