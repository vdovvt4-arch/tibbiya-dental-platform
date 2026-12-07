import Link from "next/link";
import { ArrowRight, Bell, BookOpen, CalendarCheck, ChartColumn, MessageSquare, Users } from "lucide-react";
import { Badge } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { CourseType } from "@/lib/types";

type Tab = "lectures" | "attendance" | "grades" | "announcements" | "messages";

export function TeacherSubjectNav({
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
    { key: "messages", label: "رسائل الطلاب", href: `/teacher/subjects/${subjectId}/messages`, icon: MessageSquare },
  ];

  const isPractical = courseType === "practical";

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
