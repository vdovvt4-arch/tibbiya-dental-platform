import Link from "next/link";
import { ArrowRight, Bell, BookOpen, CalendarCheck, ChartColumn, Users } from "lucide-react";
import { Badge } from "@/components/ui/card";
import { getCurrentUser } from "@/lib/auth";
import { demoSubjects } from "@/lib/demo";
import { cn } from "@/lib/utils";
import type { CourseType } from "@/lib/types";

type Tab = "lectures" | "attendance" | "grades" | "announcements" | "messages";

export async function TeacherSubjectNav({
  subjectId,
  subjectName,
  stageName,
  courseType,
  enrolledCount,
  active,
}: {
  subjectId: string;
  subjectName: string;
  stageName?: string | null;
  courseType?: CourseType | null;
  enrolledCount?: number;
  active: Tab;
}) {
  const tabs: { key: Tab; label: string; href: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: "lectures", label: "المحاضرات", href: `/teacher/subjects/${subjectId}/lectures`, icon: BookOpen },
    { key: "attendance", label: "الحضور والغياب", href: `/teacher/subjects/${subjectId}/attendance`, icon: CalendarCheck },
    { key: "grades", label: "الدرجات", href: `/teacher/subjects/${subjectId}/grades`, icon: ChartColumn },
    { key: "announcements", label: "الإعلانات", href: `/teacher/subjects/${subjectId}/announcements`, icon: Bell },
  ];

  // جلب قائمة مواد الأستاذ لتمكين التبديل الفوري بين المادتين أو أكثر دون الرجوع للرئيسية
  const { supabase, profile, isDemo } = await getCurrentUser();
  let teacherSubjects: { id: string; name: string; course_type?: CourseType | null }[] = [];
  if (isDemo) {
    teacherSubjects = demoSubjects.slice(0, 4).map((s) => ({
      id: s.id,
      name: s.name,
      course_type: s.course_type ?? "theory",
    }));
  } else if (profile?.role === "teacher") {
    const { data: links } = await supabase
      .from("teacher_subjects")
      .select("subject:subjects(id, name, course_type, stage_id)")
      .eq("teacher_id", profile.id);
    teacherSubjects = ((links ?? []) as unknown as {
      subject: { id: string; name: string; course_type?: CourseType | null; stage_id: number } | null;
    }[])
      .map((l) => l.subject)
      .filter((s): s is { id: string; name: string; course_type?: CourseType | null; stage_id: number } => s !== null)
      .sort((a, b) => a.stage_id - b.stage_id);
  }

  const isPractical = courseType === "practical";
  const currentTabSlug = active === "messages" ? "lectures" : active;

  return (
    <div className="mb-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/teacher" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-600">
          <ArrowRight className="size-4" />
          العودة إلى لوحة الأستاذ
        </Link>
        <Link
          href={`/teacher/students?subject=${subjectId}`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-600 hover:text-white"
        >
          <Users className="size-3.5" />
          تخصيصات الدكتور على طلاب هذه المادة ←
        </Link>
      </div>

      {teacherSubjects.length > 1 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-2 dark:border-slate-800 dark:bg-slate-900/50">
          <span className="px-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            موادك ({teacherSubjects.length}):
          </span>
          {teacherSubjects.map((ts) => {
            const isCurr = ts.id === subjectId;
            return (
              <Link
                key={ts.id}
                href={`/teacher/subjects/${ts.id}/${currentTabSlug}`}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-bold transition",
                  isCurr
                    ? "bg-brand-600 text-white shadow-xs"
                    : "bg-white text-slate-700 hover:bg-brand-50 dark:bg-slate-800 dark:text-slate-200",
                )}
              >
                <span>{ts.name}</span>
                <span className={cn("text-[10px] opacity-80", isCurr ? "text-cyan-100" : "text-slate-400")}>
                  ({ts.course_type === "practical" ? "عملي" : "نظري"})
                </span>
              </Link>
            );
          })}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{subjectName}</h1>
        {stageName && <Badge tone="brand">{stageName}</Badge>}
        {courseType && (
          <Badge tone={isPractical ? "green" : "brand"}>
            {isPractical ? "عملي / عيادة مستقلة" : "نظري مستقل"}
          </Badge>
        )}
        {typeof enrolledCount === "number" && <Badge tone="slate">{enrolledCount} طالب</Badge>}
      </div>

      <div className="mt-5 flex gap-2 overflow-x-auto border-b border-slate-200 pb-px">
        {tabs.map(({ key, label, href, icon: Icon }) => (
          <Link
            key={key}
            href={href}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition",
              active === key
                ? "border-brand-600 text-brand-700"
                : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700",
            )}
          >
            <Icon className="size-4" />
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}
