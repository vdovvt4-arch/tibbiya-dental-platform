import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import {
  ArrowUpLeft,
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  GraduationCap,
  Library,
  Presentation,
  Settings,
  ShieldCheck,
  Sliders,
  Upload,
  Users,
  X,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { Card, StatCard, Badge } from "@/components/ui/card";
import { Button, buttonClass } from "@/components/ui/button";
import { setTeacherStatus, adminManageTeacher } from "./actions";
import { academicTitles, site } from "@/lib/site";
import { demoLectures, demoPendingTeachers, demoSubjects } from "@/lib/demo";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "لوحة العمادة" };

export default async function AdminHome() {
  const { supabase, profile, isDemo } = await requireUser("admin");

  const count = (q: PromiseLike<{ count: number | null }>) => q.then((r) => r.count ?? 0);

  type StageStat = { stage_id: number; stage_name: string; students_count: number };
  type SubOpt = {
    id: string;
    name: string;
    stage_id: number;
    course_type?: "theory" | "practical";
    stages: { name: string } | null;
  };

  const [students, teachers, subjectsCount, lecturesCount, { data: teacherRows }, { data: stageStats }, { data: allSubjectsRows }] = isDemo
    ? [
        320,
        18,
        demoSubjects.length,
        demoLectures.length,
        {
          data: demoPendingTeachers.map((t) => ({
            ...t,
            teacher_subjects: t.subjects.map((s) => ({
              subject_id: "",
              subjects: { id: "", name: s.name, course_type: "theory", stages: { name: s.stage } },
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
        {
          data: demoSubjects.map((s) => ({
            id: s.id,
            name: s.name,
            stage_id: s.stage_id,
            course_type: s.course_type ?? "theory",
            stages: { name: "المرحلة الرابعة" },
          })) as SubOpt[],
        },
      ]
    : await Promise.all([
        count(supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student")),
        count(supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "teacher").eq("teacher_status", "approved")),
        count(supabase.from("subjects").select("id", { count: "exact", head: true })),
        count(supabase.from("lectures").select("id", { count: "exact", head: true })),
        supabase
          .from("profiles")
          .select("id, full_name, email, academic_title, teacher_status, created_at, teacher_subjects(subject_id, subjects(id, name, course_type, stages(name)))")
          .eq("role", "teacher")
          .order("created_at", { ascending: false }),
        supabase.rpc("get_students_by_stage"),
        supabase
          .from("subjects")
          .select("id, name, stage_id, course_type, stages(name)")
          .order("stage_id")
          .order("course_type", { ascending: false })
          .order("name"),
      ]);

  const stagesBreakdown = (stageStats ?? []) as StageStat[];
  const subjectOptions = (allSubjectsRows ?? []) as unknown as SubOpt[];

  type T = {
    id: string;
    full_name: string | null;
    email: string | null;
    academic_title: string | null;
    teacher_status: "pending" | "approved" | "rejected";
    created_at: string;
    teacher_subjects: {
      subject_id: string;
      subjects: { id: string; name: string; course_type?: "theory" | "practical"; stages: { name: string } | null } | null;
    }[];
  };
  const all = (teacherRows ?? []) as unknown as T[];
  const pending = all.filter((t) => t.teacher_status === "pending");
  const others = all.filter((t) => t.teacher_status !== "pending");

  const statusBadge = {
    approved: <Badge tone="green">موثّق</Badge>,
    rejected: <Badge tone="red">مرفوض</Badge>,
    pending: <Badge tone="amber">بانتظار الموافقة</Badge>,
  };

  const deanShortcuts = [
    { href: "/admin/students", label: "شؤون الطلاب والإنذارات", desc: "ترقية المرحلة، الشعَب، الطرد/الحذف، وتقارير PDF", icon: Users, tone: "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300", img: "/images/dental-hero.jpg" },
    { href: "/admin/absences", label: "قوائم الغيابات الذكية", desc: "رفع Excel أو PDF وتوزيع الغيابات والإشعارات تلقائياً", icon: CalendarDays, tone: "bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300", img: "/images/dental-labs-banner.jpg" },
    { href: "/admin/subjects", label: "المواد (نظري + عملي)", desc: "إدارة المواد المستقلة عبر المراحل الخمس", icon: Library, tone: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300", img: "/images/sub-prostho.jpg" },
    { href: "/admin/schedule", label: "الجدول الأسبوعي الرسمي", desc: "بناء ونشر جداول المحاضرات والعيادات لكل مرحلة", icon: CalendarDays, tone: "bg-violet-50 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300", img: "/images/dental-theory-cover.jpg" },
    { href: "/admin/announcements", label: "التبليغات الرسمية", desc: "توجيه إعلانات مصورة شاملة لكل الكلية أو لمرحلة", icon: Bell, tone: "bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300", img: "/images/sub-operative.jpg" },
    { href: "/admin/import", label: "استيراد الملازم", desc: "رفع حزم ملازم أو روابط تيليغرام لأي مادة", icon: Upload, tone: "bg-cyan-50 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300", img: "/images/sub-pathology.jpg" },
    { href: "/admin/settings", label: "التخصيصات والأمان", desc: "تعميم أعلى الموقع، حدود الغياب، وأمان الإدارة", icon: Settings, tone: "bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300", img: "/images/dental-hero.jpg" },
  ];

  const stageBarColors = [
    "bg-blue-600",
    "bg-cyan-600",
    "bg-emerald-600",
    "bg-violet-600",
    "bg-amber-600",
  ];

  const TeacherRow = ({ t }: { t: T }) => {
    const assignedIds = new Set(t.teacher_subjects.map((ts) => ts.subject_id || ts.subjects?.id).filter(Boolean));
    const initial = (t.full_name ?? "أ").trim().charAt(0);
    return (
      <div className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-600/10 text-base font-black text-brand-700 dark:bg-brand-500/20 dark:text-brand-200">
              {initial}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-bold text-slate-900 dark:text-white">
                  {t.academic_title} {t.full_name}
                </p>
                {statusBadge[t.teacher_status]}
                {t.teacher_subjects.length >= 2 && (
                  <Badge tone="brand">يدرّس {t.teacher_subjects.length} مواد</Badge>
                )}
              </div>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400" dir="ltr">{t.email}</p>
              {t.teacher_subjects.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {t.teacher_subjects.map((ts, i) => ts.subjects && (
                    <Badge key={i} tone={ts.subjects.course_type === "practical" ? "green" : "slate"}>
                      {ts.subjects.name} · {ts.subjects.stages?.name}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {t.teacher_status !== "approved" && (
              <form action={setTeacherStatus}>
                <input type="hidden" name="teacher_id" value={t.id} />
                <input type="hidden" name="status" value="approved" />
                <Button size="sm"><Check className="size-4" /> موافقة وتوثيق</Button>
              </form>
            )}
            {t.teacher_status !== "rejected" && (
              <form action={setTeacherStatus}>
                <input type="hidden" name="teacher_id" value={t.id} />
                <input type="hidden" name="status" value="rejected" />
                <Button size="sm" variant="danger">
                  <X className="size-4" /> {t.teacher_status === "approved" ? "إلغاء التوثيق" : "رفض"}
                </Button>
              </form>
            )}
          </div>
        </div>

        {/* تخصيص المواد واللقب العلمي للأستاذ من العمادة */}
        <details className="mt-3 rounded-2xl border border-slate-200/80 bg-white p-3 dark:border-slate-700/80 dark:bg-slate-900">
          <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-bold text-brand-700 dark:text-brand-300">
            <span className="flex items-center gap-1.5">
              <Sliders className="size-3.5" /> تخصيص اللقب العلمي والمواد المسندة للأستاذ (صلاحية العمادة)
            </span>
            <span className="text-slate-400">تعديل ⌄</span>
          </summary>

          <form action={adminManageTeacher} className="mt-4 space-y-4">
            <input type="hidden" name="teacher_id" value={t.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">حالة الحساب</label>
                <select name="status" defaultValue={t.teacher_status} className="input">
                  <option value="approved">موثّق</option>
                  <option value="pending">بانتظار الموافقة</option>
                  <option value="rejected">مرفوض</option>
                </select>
              </div>
              <div>
                <label className="label">اللقب العلمي</label>
                <select name="academic_title" defaultValue={t.academic_title ?? ""} className="input">
                  <option value="">— اختر —</option>
                  {academicTitles.map((ttl) => (
                    <option key={ttl} value={ttl}>{ttl}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <p className="label">المواد المسندة (النظري والعملي مفصولان)</p>
              <div className="grid max-h-48 gap-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-950/60 sm:grid-cols-2 lg:grid-cols-3">
                {subjectOptions.map((sub) => (
                  <label key={sub.id} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
                    <input
                      type="checkbox"
                      name="subject_ids"
                      value={sub.id}
                      defaultChecked={assignedIds.has(sub.id)}
                      className="size-3.5 accent-brand-600"
                    />
                    <span className="truncate">
                      {sub.name}{" "}
                      <span className={sub.course_type === "practical" ? "font-bold text-emerald-600" : "font-bold text-brand-600"}>
                        [{sub.course_type === "practical" ? "عملي" : "نظري"}]
                      </span>{" "}
                      <span className="text-slate-400">({sub.stages?.name})</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm">حفظ تخصيصات الأستاذ</Button>
            </div>
          </form>
        </details>
      </div>
    );
  };

  return (
    <AppShell profile={profile}>
      {/* رأس القيادة التنفيذي للعمادة */}
      <div className="relative mb-7 overflow-hidden rounded-3xl bg-gradient-to-l from-[#0a1432] via-[#132963] to-[#0d4252] p-5 text-white shadow-soft sm:p-7">
        <div className="pointer-events-none absolute -top-24 -left-24 size-64 rounded-full bg-blue-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-16 size-64 rounded-full bg-cyan-400/15 blur-3xl" />

        <div className="relative grid items-center gap-6 lg:grid-cols-[1.35fr_0.85fr]">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-cyan-200 backdrop-blur">
                <ShieldCheck className="size-3.5" /> مركز تحكم العمادة الشامل
              </span>
              {pending.length > 0 && (
                <a
                  href="#teachers"
                  className="inline-flex items-center rounded-full bg-amber-400/25 px-3 py-1 text-xs font-bold text-amber-200 hover:bg-amber-400/35"
                >
                  {pending.length} طلب توثيق أستاذ بانتظار المراجعة
                </a>
              )}
            </div>

            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              {site.college}
            </h1>
            <p className="max-w-2xl text-xs leading-6 text-slate-200 sm:text-sm">
              {site.university} — بوابة منظمة ومرئية لإدارة الطلبة، قوائم الغيابات الذكية، الأساتذة، الجداول الرسمية، وتقارير الـ PDF.
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                href="/admin/students"
                className={buttonClass("white", "md", "rounded-2xl shadow-sm text-brand-900")}
              >
                <Users className="size-4" /> شؤون الطلاب وتقارير PDF
              </Link>
              <Link
                href="/admin/absences"
                className={buttonClass("secondary", "md", "rounded-2xl border-white/25 bg-emerald-500/25 text-white hover:bg-emerald-500/35")}
              >
                <CalendarDays className="size-4" /> توزيع قوائم الغيابات
              </Link>
              <Link
                href="/admin/settings"
                className={buttonClass("secondary", "md", "rounded-2xl border-white/25 bg-white/12 text-white hover:bg-white/20")}
              >
                <Settings className="size-4" /> الإعدادات
              </Link>
            </div>
          </div>

          <div className="hidden overflow-hidden rounded-2xl border border-white/20 bg-white/10 p-2 shadow-xl backdrop-blur lg:block">
            <Image
              src="/images/dental-hero.jpg"
              alt="عمادة كلية طب الأسنان"
              width={480}
              height={176}
              quality={75}
              priority
              className="h-44 w-full rounded-xl object-cover"
            />
            <div className="mt-2 flex items-center justify-between px-1 text-[11px] font-semibold text-cyan-100">
              <span>إدارة المراحل الخمس · نظري وعملي</span>
              <span>متابعة فورية مباشرة</span>
            </div>
          </div>
        </div>
      </div>

      {/* إحصائيات الكلية الملونة */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard tone="brand" label="إجمالي الطلاب" value={students} icon={<GraduationCap className="size-6" />} />
        <StatCard tone="green" label="الأساتذة الموثّقون" value={teachers} icon={<Presentation className="size-6" />} />
        <StatCard tone="violet" label="المواد (نظري + عملي)" value={subjectsCount} icon={<Library className="size-6" />} />
        <StatCard tone="amber" label="المحاضرات المنشورة" value={lecturesCount} icon={<BookOpen className="size-6" />} />
      </div>

      {/* بوابات تحكم العمادة السريعة المصورة */}
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {deanShortcuts.map(({ href, label, desc, icon: Icon, tone, img }) => (
          <Link key={href} href={href} className="group block">
            <Card className="h-full overflow-hidden p-0 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md dark:hover:border-brand-500/50">
              <div className="relative h-20 w-full overflow-hidden">
                <Image
                  src={img}
                  alt={label}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 25vw"
                  quality={75}
                  className="object-cover transition duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-900/30 to-transparent" />
                <span className={cn("absolute right-3 bottom-2.5 grid size-9 place-items-center rounded-xl shadow-sm backdrop-blur", tone)}>
                  <Icon className="size-4.5" />
                </span>
                <ArrowUpLeft className="absolute left-3 top-2.5 size-4 text-white/80 transition group-hover:text-white" />
              </div>
              <div className="p-4">
                <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-300">{label}</h3>
                <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{desc}</p>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      {/* توزيع الطلاب حسب المراحل */}
      {stagesBreakdown.length > 0 && (
        <Card className="mt-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              توزيع الطلاب حسب المراحل الدراسية
            </h2>
            <Badge tone="brand">المجموع: {students} طالب</Badge>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {stagesBreakdown.map((st, idx) => {
              const pct = students > 0 ? Math.round((st.students_count / students) * 100) : 0;
              return (
                <Link
                  key={st.stage_id}
                  href="/admin/students"
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 transition hover:border-brand-300 dark:border-slate-800 dark:bg-slate-900/60"
                >
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{st.stage_name}</p>
                  <p className="mt-1 text-2xl font-black text-slate-900 dark:text-white">{st.students_count}</p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className={cn("h-full rounded-full", stageBarColors[idx % stageBarColors.length])}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{pct}% من الكلية</p>
                </Link>
              );
            })}
          </div>
        </Card>
      )}

      {/* طلبات توثيق الأساتذة */}
      <Card id="teachers" className="mt-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">طلبات توثيق الأساتذة</h2>
          {pending.length > 0 && <Badge tone="amber">{pending.length} طلب جديد</Badge>}
        </div>
        {pending.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">لا توجد طلبات معلّقة ✨</p>
        ) : (
          <div className="space-y-3">{pending.map((t) => <TeacherRow key={t.id} t={t} />)}</div>
        )}
      </Card>

      {others.length > 0 && (
        <Card className="mt-6">
          <h2 className="mb-4 text-lg font-extrabold text-slate-900 dark:text-white">
            جميع الأساتذة وإسناد المواد ({others.length})
          </h2>
          <div className="space-y-3">{others.map((t) => <TeacherRow key={t.id} t={t} />)}</div>
        </Card>
      )}
    </AppShell>
  );
}
