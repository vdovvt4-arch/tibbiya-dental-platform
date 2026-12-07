import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  FlaskConical,
  QrCode,
  Sparkles,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getAbsenceThresholds, getAbsenceWarning } from "@/lib/absence";
import { AppShell } from "@/components/app-shell";
import { Card, StatCard, Badge } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import {
  demoAnnouncements,
  demoAttendanceRecords,
  demoGradeItems,
  demoLectures,
  demoSessions,
  demoSubjects,
  demoThresholds,
} from "@/lib/demo";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "لوحة الطالب" };

const cardAccents = [
  { bar: "from-blue-500 to-indigo-600", icon: "bg-blue-50 text-blue-600 group-hover:bg-blue-600" },
  { bar: "from-emerald-500 to-teal-600", icon: "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600" },
  { bar: "from-violet-500 to-purple-600", icon: "bg-violet-50 text-violet-600 group-hover:bg-violet-600" },
  { bar: "from-cyan-500 to-sky-600", icon: "bg-cyan-50 text-cyan-600 group-hover:bg-cyan-600" },
  { bar: "from-amber-500 to-orange-600", icon: "bg-amber-50 text-amber-600 group-hover:bg-amber-600" },
  { bar: "from-rose-500 to-pink-600", icon: "bg-rose-50 text-rose-600 group-hover:bg-rose-600" },
];

export default async function StudentHome() {
  const { supabase, profile, isDemo } = await requireUser("student");

  if (isDemo) {
    const absBySub = new Map<string, number>();
    const sesSub = new Map(demoSessions.map((s) => [s.id, s.subject_id]));
    let totalAbs = 0;
    for (const r of demoAttendanceRecords) {
      if (r.status === "absent") {
        totalAbs++;
        const subId = sesSub.get(r.session_id);
        if (subId) absBySub.set(subId, (absBySub.get(subId) ?? 0) + 1);
      }
    }

    return (
      <AppShell profile={profile}>
        {/* بطاقة الترحيب بأسلوب أبواب */}
        <div className="mb-8 overflow-hidden rounded-3xl bg-gradient-to-l from-brand-700 via-brand-600 to-cyan-600 p-6 text-white shadow-xl md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                <Sparkles className="size-3.5" /> المرحلة الرابعة · شعبة A
              </span>
              <h1 className="mt-3 text-2xl font-black sm:text-3xl">
                أهلاً {profile.full_name?.split(" ")[0] ?? ""}، جاهز للمذاكرة اليوم؟ 👋
              </h1>
              <p className="mt-1.5 text-sm text-brand-100">
                لديك {demoSubjects.length} مواد دراسية و{demoLectures.length} محاضرات جاهزة للمراجعة.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/student/attendance" className={buttonClass("white", "md", "rounded-2xl font-bold")}>
                <QrCode className="size-4" /> تسجيل حضور (QR)
              </Link>
              <Link href="/student/quizzes" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
                <ClipboardCheck className="size-4" /> بنك الأسئلة
              </Link>
              <Link href="/student/schedule" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
                <CalendarDays className="size-4" /> الجدول
              </Link>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="موادي" value={demoSubjects.length} icon={<BookOpen className="size-6" />} />
          <StatCard label="المحاضرات المتاحة" value={demoLectures.length} icon={<FlaskConical className="size-6" />} />
          <StatCard
            label="غياباتي"
            value={totalAbs}
            icon={<CalendarCheck className="size-6" />}
            hint={`أولي عند ${demoThresholds.first_warning} · نهائي عند ${demoThresholds.final_warning}`}
          />
          <StatCard label="تقييمات الدرجات" value={demoGradeItems.length} icon={<ChartColumn className="size-6" />} />
        </div>

        <div className="mt-10">
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-slate-900">
            <Bell className="size-5 text-brand-600" />
            آخر التبليغات والإعلانات
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {demoAnnouncements.map((a) => (
              <Card key={a.id} className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900">{a.title}</h3>
                  <Badge tone={a.subject_name ? "brand" : "green"}>{a.subject_name ?? "العمادة"}</Badge>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-slate-600">{a.body}</p>
              </Card>
            ))}
          </div>
        </div>

        <h2 id="subjects" className="mt-10 mb-4 text-xl font-bold text-slate-900">موادي الدراسية</h2>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {demoSubjects.map((s, idx) => {
            const absCount = absBySub.get(s.id) ?? 0;
            const warn = getAbsenceWarning(absCount, demoThresholds);
            const acc = cardAccents[idx % cardAccents.length];
            return (
              <Link key={s.id} href={`/student/subjects/${s.id}`} className="group block">
                <Card className="relative h-full overflow-hidden transition-all duration-200 group-hover:-translate-y-1.5 group-hover:border-brand-300 group-hover:shadow-xl">
                  <div className={cn("absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l", acc.bar)} />
                  <div className="flex items-start justify-between gap-2 pt-1">
                    <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl transition group-hover:text-white", acc.icon)}>
                      {s.has_practical ? <FlaskConical className="size-5" /> : <BookOpen className="size-5" />}
                    </span>
                    {s.has_practical && <Badge tone="green">نظري + عملي</Badge>}
                  </div>
                  <div className="mt-4">
                    <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-brand-700">{s.name}</h3>
                    {s.name_en && <p dir="ltr" className="text-xs font-bold text-brand-600">{s.name_en}</p>}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">{s.teacherName}</p>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="brand">{s.lectureCount} محاضرة</Badge>
                      {warn.label ? <Badge tone={warn.tone}>{warn.label}</Badge> : <Badge tone="slate">{absCount} غياب</Badge>}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-600">
                      ابدأ المذاكرة <ArrowLeft className="size-3.5 transition group-hover:-translate-x-1" />
                    </span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      </AppShell>
    );
  }

  const [
    { data: stage },
    { data: enrollments },
    { data: lectures },
    { data: sessions },
    { data: myRecords },
    { count: publishedGradesCount },
    { data: announcements },
    thresholds,
  ] = await Promise.all([
    supabase.from("stages").select("name").eq("id", profile.stage_id!).single(),
    supabase
      .from("enrollments")
      .select("subject:subjects(id, name, name_en, has_practical, teacher_subjects(profiles(full_name, academic_title, teacher_status)))")
      .eq("student_id", profile.id),
    supabase.from("lectures").select("id, subject_id").eq("published", true),
    supabase.from("attendance_sessions").select("id, subject_id"),
    supabase.from("attendance_records").select("session_id, status").eq("student_id", profile.id),
    supabase.from("grade_items").select("id", { count: "exact", head: true }).eq("published", true),
    supabase
      .from("announcements")
      .select("id, title, body, stage_id, subject_id, created_at, subjects(name)")
      .order("created_at", { ascending: false })
      .limit(10),
    getAbsenceThresholds(supabase),
  ]);

  type Row = {
    subject: {
      id: string;
      name: string;
      name_en?: string | null;
      has_practical: boolean;
      teacher_subjects: { profiles: { full_name: string | null; academic_title: string | null; teacher_status: string | null } | null }[];
    } | null;
  };
  const subjects = ((enrollments ?? []) as unknown as Row[])
    .map((e) => e.subject)
    .filter((s) => s !== null);

  const lectureCountBySubject = new Map<string, number>();
  for (const l of lectures ?? []) {
    lectureCountBySubject.set(l.subject_id, (lectureCountBySubject.get(l.subject_id) ?? 0) + 1);
  }

  const sessionSubject = new Map((sessions ?? []).map((s) => [s.id, s.subject_id]));
  const absentBySubject = new Map<string, number>();
  let totalAbsences = 0;
  for (const r of myRecords ?? []) {
    if (r.status === "absent") {
      totalAbsences++;
      const subId = sessionSubject.get(r.session_id);
      if (subId) absentBySubject.set(subId, (absentBySubject.get(subId) ?? 0) + 1);
    }
  }

  type AnnRow = {
    id: string;
    title: string;
    body: string;
    stage_id: number | null;
    subject_id: string | null;
    created_at: string;
    subjects: { name: string } | null;
  };
  const visibleAnnouncements = ((announcements ?? []) as unknown as AnnRow[])
    .filter((a) => !a.stage_id || a.stage_id === profile.stage_id)
    .slice(0, 4);

  return (
    <AppShell profile={profile}>
      {/* بطاقة الترحيب بأسلوب أبواب */}
      <div className="mb-8 overflow-hidden rounded-3xl bg-gradient-to-l from-brand-700 via-brand-600 to-cyan-600 p-6 text-white shadow-xl md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
              <Sparkles className="size-3.5" /> {stage?.name ?? ""}{profile.section ? ` · شعبة ${profile.section}` : ""}
            </span>
            <h1 className="mt-3 text-2xl font-black sm:text-3xl">
              أهلاً {profile.full_name?.split(" ")[0] ?? ""}، جاهز للمذاكرة اليوم؟ 👋
            </h1>
            <p className="mt-1.5 text-sm text-brand-100">
              لديك {subjects.length} مواد دراسية و{(lectures ?? []).length} محاضرات متاحة لك مجاناً.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/student/attendance" className={buttonClass("white", "md", "rounded-2xl font-bold")}>
              <QrCode className="size-4" /> تسجيل حضور (QR)
            </Link>
            <Link href="/student/quizzes" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
              <ClipboardCheck className="size-4" /> بنك الأسئلة
            </Link>
            <Link href="/student/schedule" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
              <CalendarDays className="size-4" /> الجدول
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="موادي" value={subjects.length} icon={<BookOpen className="size-6" />} />
        <StatCard label="المحاضرات المتاحة" value={(lectures ?? []).length} icon={<FlaskConical className="size-6" />} />
        <StatCard
          label="غياباتي"
          value={totalAbsences}
          icon={<CalendarCheck className="size-6" />}
          hint={`أولي عند ${thresholds.first_warning} · نهائي عند ${thresholds.final_warning}`}
        />
        <StatCard label="تقييمات الدرجات" value={publishedGradesCount ?? 0} icon={<ChartColumn className="size-6" />} />
      </div>

      {visibleAnnouncements.length > 0 && (
        <div className="mt-10">
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-slate-900">
            <Bell className="size-5 text-brand-600" />
            آخر التبليغات والإعلانات
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {visibleAnnouncements.map((a) => (
              <Card key={a.id} className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900">{a.title}</h3>
                  <Badge tone={a.subjects ? "brand" : "green"}>
                    {a.subjects ? a.subjects.name : "العمادة"}
                  </Badge>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-slate-600">{a.body}</p>
                <p className="mt-2 text-xs text-slate-400">
                  {new Date(a.created_at).toLocaleDateString("ar-IQ")}
                </p>
              </Card>
            ))}
          </div>
        </div>
      )}

      <h2 id="subjects" className="mt-10 mb-4 text-xl font-bold text-slate-900">موادي الدراسية</h2>
      {subjects.length === 0 ? (
        <Card className="text-center text-slate-500">لا توجد مواد لمرحلتك بعد.</Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {subjects.map((s, idx) => {
            const teachers = s.teacher_subjects.map((t) => t.profiles).filter((t) => t?.teacher_status === "approved");
            const lecCount = lectureCountBySubject.get(s.id) ?? 0;
            const absCount = absentBySubject.get(s.id) ?? 0;
            const warn = getAbsenceWarning(absCount, thresholds);
            const acc = cardAccents[idx % cardAccents.length];

            return (
              <Link key={s.id} href={`/student/subjects/${s.id}`} className="group block">
                <Card className="relative h-full overflow-hidden transition-all duration-200 group-hover:-translate-y-1.5 group-hover:border-brand-300 group-hover:shadow-xl">
                  <div className={cn("absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l", acc.bar)} />
                  <div className="flex items-start justify-between gap-2 pt-1">
                    <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl transition group-hover:text-white", acc.icon)}>
                      {s.has_practical ? <FlaskConical className="size-5" /> : <BookOpen className="size-5" />}
                    </span>
                    {s.has_practical && <Badge tone="green">نظري + عملي</Badge>}
                  </div>
                  <div className="mt-4">
                    <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-brand-700">{s.name}</h3>
                    {s.name_en && <p dir="ltr" className="text-xs font-bold text-brand-600">{s.name_en}</p>}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {teachers.length
                      ? teachers.map((t) => `${t!.academic_title ?? ""} ${t!.full_name}`.trim()).join("، ")
                      : "لم يُعيَّن دكتور بعد"}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="brand">{lecCount} محاضرة</Badge>
                      {warn.label ? (
                        <Badge tone={warn.tone}>{warn.label}</Badge>
                      ) : (
                        <Badge tone="slate">{absCount} غياب</Badge>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-600">
                      ابدأ المذاكرة <ArrowLeft className="size-3.5 transition group-hover:-translate-x-1" />
                    </span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
