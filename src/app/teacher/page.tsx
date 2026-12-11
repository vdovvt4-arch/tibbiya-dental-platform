import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import {
  ArrowUpLeft,
  Bell,
  BookOpen,
  CalendarCheck,
  ChartColumn,
  FlaskConical,
  Library,
  MessageSquare,
  Plus,
  QrCode,
  Sparkles,
  Users,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { FavoriteButton } from "@/components/favorite-button";
import { Card, StatCard, Badge } from "@/components/ui/card";
import { Button, buttonClass } from "@/components/ui/button";
import { demoGradeItems, demoLectures, demoStages, demoSubjects } from "@/lib/demo";
import { getSubjectVisual } from "@/lib/subject-covers";
import { cn } from "@/lib/utils";
import { addSubject } from "./actions";

export const metadata: Metadata = { title: "لوحة الأستاذ" };

export default async function TeacherHome() {
  const { supabase, profile, isDemo } = await requireUser("teacher");

  const [{ data: links }, { data: stages }, { count: lecturesCount }, { data: favRows }, { data: catalogRows }] = isDemo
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
        { data: demoSubjects.map((s) => ({ name: s.name })) },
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
        supabase.from("subjects").select("name").order("name"),
      ]);

  const catalogNames = Array.from(new Set((catalogRows ?? []).map((r) => r.name)));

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
  const theoryCount = subjects.filter((s) => s.course_type !== "practical").length;
  const practicalCount = subjects.filter((s) => s.course_type === "practical").length;

  const quickTools = [
    { href: "/teacher/lectures", label: "إدارة المحاضرات", desc: "رفع PDF وعروض وملخصات", icon: BookOpen, tone: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300" },
    { href: "/teacher/attendance", label: "الحضور بالـ QR", desc: "جلسات حضور ذكية مباشرة", icon: QrCode, tone: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300" },
    { href: "/teacher/grades", label: "الدرجات والتقييم", desc: "تحديث السعي والامتحانات", icon: ChartColumn, tone: "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300" },
    { href: "/teacher/students", label: "تخصيصات الطلاب", desc: "بونص، أوسمة، مهام وأعذار", icon: Sparkles, tone: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300" },
    { href: "/teacher/quizzes", label: "بنك الأسئلة والامتحانات", desc: "إضافة أسئلة ومواعيد الكوزات", icon: CalendarCheck, tone: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300" },
  ];

  return (
    <AppShell profile={profile}>
      {/* رأس القيادة الذكي للأستاذ */}
      <div className="relative mb-7 overflow-hidden rounded-3xl bg-gradient-to-l from-[#0b1b3f] via-[#132f6b] to-[#0d4a4c] p-5 text-white shadow-soft sm:p-7">
        <div className="pointer-events-none absolute -top-20 -left-20 size-56 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 right-10 size-56 rounded-full bg-emerald-400/15 blur-3xl" />

        <div className="relative grid items-center gap-6 lg:grid-cols-[1.35fr_0.85fr]">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-cyan-200 backdrop-blur">
                <Sparkles className="size-3.5" /> بوابة عضو الهيئة التدريسية
              </span>
              <span className="inline-flex items-center rounded-full bg-blue-400/20 px-2.5 py-1 text-xs font-bold text-blue-100">
                {theoryCount} نظري
              </span>
              <span className="inline-flex items-center rounded-full bg-emerald-400/20 px-2.5 py-1 text-xs font-bold text-emerald-100">
                {practicalCount} عملي / عيادة
              </span>
            </div>

            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              أهلاً {profile.academic_title ?? "د."} {profile.full_name ?? ""}
            </h1>
            <p className="max-w-2xl text-xs leading-6 text-slate-200 sm:text-sm">
              لوحة منظمة وسريعة لإدارة الملازم، الحضور الفوري بـ QR والباركود، رفع قوائم الغيابات وتصدير PDF، والدرجات.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                href="/teacher/students"
                className={buttonClass("white", "md", "rounded-2xl shadow-sm text-brand-900")}
              >
                <Users className="size-4" /> شؤون وتخصيصات الطلاب
              </Link>
              <Link
                href="/teacher/lectures"
                className={buttonClass("secondary", "md", "rounded-2xl border-white/25 bg-white/12 text-white hover:bg-white/20")}
              >
                <BookOpen className="size-4" /> رفع محاضرة
              </Link>
              <Link
                href="/teacher/attendance"
                className={buttonClass("secondary", "md", "rounded-2xl border-white/25 bg-emerald-500/25 text-white hover:bg-emerald-500/35")}
              >
                <QrCode className="size-4" /> الحضور والغيابات
              </Link>
            </div>
          </div>

          <div className="hidden overflow-hidden rounded-2xl border border-white/20 bg-white/10 p-2 shadow-xl backdrop-blur lg:block">
            <Image
              src="/images/sub-operative.jpg"
              alt="بوابة دكتور المادة"
              width={480}
              height={176}
              quality={75}
              priority
              className="h-44 w-full rounded-xl object-cover"
            />
            <div className="mt-2 flex items-center justify-between px-1 text-[11px] font-semibold text-cyan-100">
              <span>إدارة العيادات والمحاضرات النظرية</span>
              <span>تقارير PDF + QR مباشر</span>
            </div>
          </div>
        </div>
      </div>

      {/* مؤشرات الأداء الملونة */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard tone="brand" label="موادي (نظري / عملي)" value={subjects.length} icon={<Library className="size-6" />} />
        <StatCard tone="green" label="إجمالي طلاب موادي" value={totalStudents} icon={<Users className="size-6" />} />
        <StatCard tone="violet" label="محاضراتي المنشورة" value={lecturesCount ?? 0} icon={<CalendarCheck className="size-6" />} />
        <StatCard tone="amber" label="بنود التقييم والدرجات" value={totalGradeItems} icon={<ChartColumn className="size-6" />} />
      </div>

      {/* شريط الوصول السريع */}
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {quickTools.map(({ href, label, desc, icon: Icon, tone }) => (
          <Link key={href} href={href} className="group block">
            <Card className="h-full p-4 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md dark:hover:border-brand-500/40">
              <div className="flex items-start justify-between gap-2">
                <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", tone)}>
                  <Icon className="size-5" />
                </span>
                <ArrowUpLeft className="size-4 text-slate-300 transition group-hover:text-brand-600 dark:text-slate-600" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">{label}</h3>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{desc}</p>
            </Card>
          </Link>
        ))}
      </div>

      {/* المواد الدراسية */}
      <div id="subjects" className="mt-9 mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">موادي الدراسية</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            كل مادة نظرية ومختبر عملي مفصولان بلوحة إدارة مستقلة
          </p>
        </div>
        <Badge tone="brand">{subjects.length} مادة مسندة</Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {subjects.map((s) => {
          const isPractical = s.course_type === "practical";
          const visual = getSubjectVisual(s.name, s.name_en, s.course_type);
          return (
            <Card
              key={s.id}
              className="flex flex-col justify-between overflow-hidden p-0 transition hover:-translate-y-0.5 hover:shadow-md"
            >
              {/* غلاف علوي مصور ودقيق لكل مادة */}
              <div className="relative h-24 overflow-hidden">
                <Image
                  src={visual.image}
                  alt={s.name}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                  quality={75}
                  className="object-cover"
                />
                <div className={cn("absolute inset-0 bg-gradient-to-t", visual.overlay)} />
                <div className="absolute inset-x-3 top-2.5 flex items-center justify-between">
                  <Badge tone={isPractical ? "green" : "brand"}>
                    {isPractical ? "عملي / عيادة" : "نظري"}
                  </Badge>
                  <FavoriteButton itemType="subject" itemId={s.id} initialFavorited={favSubIds.has(s.id)} compact />
                </div>
                <div className="absolute inset-x-3 bottom-2 text-xs font-semibold text-white/90">
                  {s.stages?.name} · {s.enrollments[0]?.count ?? 0} طالب
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <div className="flex items-start gap-2.5">
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-xl",
                        isPractical
                          ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300"
                          : "bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300",
                      )}
                    >
                      {isPractical ? <FlaskConical className="size-4" /> : <BookOpen className="size-4" />}
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-slate-900 dark:text-white">{s.name}</h3>
                      {s.name_en && (
                        <p dir="ltr" className="truncate text-xs font-medium text-brand-600 dark:text-brand-300">
                          {s.name_en}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-xs font-semibold">
                  <Link
                    href={`/teacher/subjects/${s.id}/lectures`}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-brand-50 py-2.5 text-brand-700 transition hover:bg-brand-600 hover:text-white dark:bg-brand-500/15 dark:text-brand-200 dark:hover:bg-brand-600"
                  >
                    <BookOpen className="size-4" /> المحاضرات
                  </Link>
                  <Link
                    href={`/teacher/subjects/${s.id}/attendance`}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-cyan-50 py-2.5 text-cyan-700 transition hover:bg-cyan-600 hover:text-white dark:bg-cyan-500/15 dark:text-cyan-200 dark:hover:bg-cyan-600"
                  >
                    <CalendarCheck className="size-4" /> الحضور (QR)
                  </Link>
                  <Link
                    href={`/teacher/subjects/${s.id}/grades`}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-violet-50 py-2.5 text-violet-700 transition hover:bg-violet-600 hover:text-white dark:bg-violet-500/15 dark:text-violet-200 dark:hover:bg-violet-600"
                  >
                    <ChartColumn className="size-4" /> الدرجات
                  </Link>
                  <Link
                    href={`/teacher/subjects/${s.id}/announcements`}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-50 py-2.5 text-amber-700 transition hover:bg-amber-600 hover:text-white dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-600"
                  >
                    <Bell className="size-4" /> الإعلانات
                  </Link>
                  <Link
                    href={`/teacher/students?subject=${s.id}`}
                    className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 py-2.5 text-emerald-700 transition hover:bg-emerald-600 hover:text-white dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-600"
                  >
                    <Users className="size-4" /> تخصيص الطلاب
                  </Link>
                </div>
              </div>
            </Card>
          );
        })}

        {/* إضافة أو ربط مادة ثانية */}
        <Card className="flex flex-col justify-center border-dashed border-slate-300 dark:border-slate-700">
          <h3 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
            <span className="grid size-8 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
              <Plus className="size-4" />
            </span>
            {subjects.length === 1 ? "أضف أو اربط مادتك الثانية" : "إضافة أو ربط مادة أخرى"}
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            يدعم المنصة تدريس مادتين أو أكثر — اختر مادة قائمة للربط الفوري أو اكتب اسماً جديداً (نظري أو عملي)
          </p>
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
            <input
              name="name"
              list="teacher-existing-subjects"
              required
              minLength={2}
              placeholder="اسم المادة (أو اختر من القائمة)"
              className="input"
            />
            <datalist id="teacher-existing-subjects">
              {catalogNames.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
            <Button type="submit" variant="secondary" className="w-full">
              <Plus className="size-4" /> حفظ وربط المادة بحسابي
            </Button>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
