"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, BookOpen, FlaskConical, Layers, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { LiveAiSearch } from "@/components/live-ai-search";
import { TimetableBoard } from "@/components/timetable-board";
import { getSubjectVisual } from "@/lib/subject-covers";
import { cn } from "@/lib/utils";
import type { CollegeScheduleItem, Stage, Subject } from "@/lib/types";

const stageAccents = [
  { pill: "bg-blue-600 text-white", chip: "bg-blue-50 text-blue-700" },
  { pill: "bg-cyan-600 text-white", chip: "bg-cyan-50 text-cyan-700" },
  { pill: "bg-emerald-600 text-white", chip: "bg-emerald-50 text-emerald-700" },
  { pill: "bg-violet-600 text-white", chip: "bg-violet-50 text-violet-700" },
  { pill: "bg-amber-600 text-white", chip: "bg-amber-50 text-amber-700" },
];

export function StageExplorer({
  stages,
  subjects,
  stage2Schedule = [],
  signedIn,
  userRole = null,
}: {
  stages: Stage[];
  subjects: Subject[];
  stage2Schedule?: CollegeScheduleItem[];
  signedIn: boolean;
  userRole?: "student" | "teacher" | "admin" | null;
}) {
  const defaultStage = stages.some((s) => s.id === 2) ? 2 : (stages[0]?.id ?? 1);
  const [activeStage, setActiveStage] = useState<number>(defaultStage);
  const [typeFilter, setTypeFilter] = useState<"all" | "theory" | "practical">("all");

  function subjectHref(subjectId: string) {
    if (!signedIn) return "/login";
    if (userRole === "admin") return `/admin/subjects/${subjectId}`;
    if (userRole === "teacher") return "/teacher";
    return `/student/subjects/${subjectId}`;
  }

  const stageSubjects = subjects.filter((s) => s.stage_id === activeStage);
  const currentSubjects = stageSubjects.filter((s) => {
    const type = s.course_type ?? "theory";
    if (typeFilter === "all") return true;
    return type === typeFilter;
  });

  const theoryCount = stageSubjects.filter((s) => (s.course_type ?? "theory") === "theory").length;
  const practicalCount = stageSubjects.filter((s) => s.course_type === "practical").length;

  return (
    <section id="stages" className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-l from-brand-600 to-teal-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm">
          <Sparkles className="size-3.5" />
          مناهج كلية طب الأسنان التفاعلية · نظري وعملي منفصلان
        </span>
        <h2 className="mt-4 text-3xl font-extrabold text-slate-900 dark:text-white md:text-4xl">
          اختر مرحلتك وابدأ التعلّم فوراً
        </h2>
        <p className="mt-2.5 text-slate-500 dark:text-slate-300">
          المواد النظرية والمختبرات/العيادات العملية مفصولة كمواد مستقلة باللغتين العربية والإنكليزية
        </p>
      </div>

      {/* البحث الحي المدعوم بالذكاء الاصطناعي (+224 مهارة) */}
      <div className="mt-7">
        <LiveAiSearch variant="inline" />
      </div>

      {/* بطاقة بصرية تفاعلية للتعريف بالمختبرات والنظري + زر جدول المرحلة الثانية */}
      <div className="mt-8 overflow-hidden rounded-3xl border border-emerald-200/80 bg-gradient-to-l from-emerald-50 via-white to-blue-50 shadow-soft dark:border-emerald-500/25 dark:from-[#0c2727] dark:via-[#0d1935] dark:to-[#10224a]">
        <div className="grid items-center gap-6 p-5 sm:p-7 lg:grid-cols-[1.2fr_1fr]">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge tone="brand">مواد نظرية مستقلة</Badge>
              <Badge tone="green">مختبرات وعيادات عملية</Badge>
              <Badge tone="amber">93+ ملف وملزمة مرفوعة للمرحلة 2</Badge>
            </div>
            <h3 className="text-xl font-black text-slate-900 dark:text-white sm:text-2xl">
              تعلّم متكامل بالصور والملازم والجدول الرسمي
            </h3>
            <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">
              صُممت كل مادة نظرية وكل مختبر عملي بمساحة مستقلة تضم ملفات PDF وعروض PPTX، مع جدول المرحلة الثانية الرسمي المعتمد لقاعة 4 وقاعة 5 ومجموعات المختبرات.
            </p>
            {stage2Schedule.length > 0 && (
              <div className="pt-1">
                <a
                  href="#stage2-schedule"
                  onClick={() => setActiveStage(2)}
                  className={buttonClass("primary", "md", "rounded-2xl bg-gradient-to-l from-emerald-600 to-teal-600 shadow-md")}
                >
                  عرض الجدول الأسبوعي للمرحلة الثانية ({stage2Schedule.length} حصة)
                </a>
              </div>
            )}
          </div>
          <div className="overflow-hidden rounded-2xl border border-white/80 bg-white/70 p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900/60">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/dental-labs-banner.jpg"
              alt="مختبرات ومناهج كلية طب الأسنان"
              className="h-44 w-full rounded-xl object-cover object-center sm:h-52"
            />
          </div>
        </div>
      </div>

      {/* شريط اختيار المرحلة بأسلوب أبواب */}
      <div className="no-scrollbar -mx-4 mt-10 flex snap-x flex-nowrap gap-2.5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0 sm:pb-0 sm:gap-3">
        {stages.map((st, idx) => {
          const stAccent = stageAccents[idx % stageAccents.length];
          const isActive = activeStage === st.id;
          const count = subjects.filter((s) => s.stage_id === st.id).length;

          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveStage(st.id)}
              className={cn(
                "flex shrink-0 snap-center cursor-pointer items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition-all sm:gap-2.5 sm:px-5 sm:py-3 sm:text-sm",
                isActive
                  ? cn(stAccent.pill, "scale-[1.02] shadow-lg")
                  : "border border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700/90 dark:bg-slate-900/90 dark:text-slate-200 dark:hover:border-brand-500/60 dark:hover:bg-slate-800",
              )}
            >
              <Layers className="size-4" />
              <span>{st.name}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px]",
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300",
                )}
              >
                {count}
              </span>
              {st.id === 2 && stage2Schedule.length > 0 && (
                <span
                  className={cn(
                    "hidden rounded-full px-2 py-0.5 text-[10px] sm:inline-block",
                    isActive
                      ? "bg-amber-400 text-slate-900"
                      : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
                  )}
                >
                  جدول 2026-2027
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* فلتر الفصل بين النظري والعملي */}
      <div className="mt-5 flex flex-wrap justify-center gap-2 sm:mt-6">
        {[
          { id: "all" as const, label: `جميع المواد (${stageSubjects.length})` },
          { id: "theory" as const, label: `المواد النظرية (${theoryCount})` },
          { id: "practical" as const, label: `المواد العملية والسريرية (${practicalCount})` },
        ].map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setTypeFilter(f.id)}
            className={cn(
              "cursor-pointer rounded-full px-4 py-1.5 text-xs font-bold transition",
              typeFilter === f.id
                ? f.id === "practical"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "bg-brand-600 text-white shadow-sm"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-300 dark:hover:bg-slate-800",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* شبكة مواد المرحلة */}
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {currentSubjects.map((sub, idx) => {
          const isPractical = sub.course_type === "practical";
          const theoryGrads = [
            "from-blue-600/80 via-indigo-600/45 to-slate-950/75",
            "from-cyan-600/80 via-sky-600/45 to-slate-950/75",
            "from-violet-600/80 via-purple-600/45 to-slate-950/75",
            "from-indigo-600/80 via-blue-600/45 to-slate-950/75",
          ];
          const practicalGrads = [
            "from-emerald-600/80 via-teal-600/45 to-slate-950/75",
            "from-teal-600/80 via-cyan-600/45 to-slate-950/75",
          ];
          const visual = getSubjectVisual(sub.name, sub.name_en, sub.course_type);
          const overlayGrad = visual.overlay;
          const coverImg = visual.image;

          return (
            <Link
              key={sub.id}
              href={subjectHref(sub.id)}
              className={cn(
                "group relative flex flex-col justify-between overflow-hidden rounded-3xl border bg-white transition-all duration-200 hover:-translate-y-1.5 hover:shadow-xl dark:bg-[#0d1935]",
                isPractical
                  ? "border-emerald-200/90 hover:border-emerald-400 dark:border-emerald-500/30 dark:hover:border-emerald-400/60"
                  : "border-blue-200/80 hover:border-brand-300 dark:border-slate-800 dark:hover:border-brand-500/60",
              )}
            >
              <div>
                <div className="relative h-24 w-full overflow-hidden">
                  <Image
                    src={coverImg}
                    alt={sub.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw"
                    quality={75}
                    className="object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className={cn("absolute inset-0 bg-gradient-to-t", overlayGrad)} />
                  <div className="absolute inset-x-4 top-3 flex items-center justify-between gap-2">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/92 text-slate-900 shadow-sm backdrop-blur transition group-hover:scale-110">
                      {isPractical ? (
                        <FlaskConical className="size-5 text-emerald-600" />
                      ) : (
                        <BookOpen className="size-5 text-blue-600" />
                      )}
                    </span>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {(sub.lecture_count ?? 0) > 0 && (
                        <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-900 shadow-xs">
                          {sub.lecture_count} ملف
                        </span>
                      )}
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-xs backdrop-blur",
                          isPractical ? "bg-emerald-500/90" : "bg-brand-600/90",
                        )}
                      >
                        {isPractical ? "عملي / عيادة" : "نظري"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-6 pt-4">
                  <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-300">
                    {sub.name}
                  </h3>
                  {sub.name_en && (
                    <p
                      dir="ltr"
                      className={cn(
                        "mt-0.5 text-xs font-bold tracking-wide",
                        isPractical ? "text-emerald-600 dark:text-emerald-300" : "text-brand-600 dark:text-brand-300",
                      )}
                    >
                      {sub.name_en}
                    </p>
                  )}
                </div>
              </div>

              <div
                className={cn(
                  "mx-6 mt-5 flex items-center justify-between border-t border-slate-100 py-3.5 text-xs font-bold dark:border-slate-800",
                  isPractical ? "text-emerald-600 dark:text-emerald-300" : "text-brand-600 dark:text-brand-300",
                )}
              >
                <span>{isPractical ? "دخول المختبر والعملي" : "ابدأ دراسة المادة"}</span>
                <span
                  className={cn(
                    "grid size-7 place-items-center rounded-full transition group-hover:text-white",
                    isPractical
                      ? "bg-emerald-50 group-hover:bg-emerald-600 dark:bg-emerald-500/15 dark:group-hover:bg-emerald-500"
                      : "bg-brand-50 group-hover:bg-brand-600 dark:bg-brand-500/15 dark:group-hover:bg-brand-500",
                  )}
                >
                  <ArrowLeft className="size-4" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* الجدول الأسبوعي الرسمي للمرحلة الثانية مباشرة عند اختيارها */}
      {activeStage === 2 && stage2Schedule.length > 0 && (
        <div id="stage2-schedule" className="mt-14">
          <TimetableBoard
            items={stage2Schedule}
            signedIn={signedIn}
            isAdmin={userRole === "admin"}
            title="الجدول الأسبوعي الرسمي للمرحلة الثانية (2026 - 2027)"
          />
        </div>
      )}

      <div className="mt-12 text-center">
        <Link
          href={signedIn ? "/dashboard" : "/login"}
          className={buttonClass("primary", "lg", "rounded-2xl shadow-lg")}
        >
          {signedIn ? "الانتقال إلى لوحة الدراسة" : "سجّل الدخول وابدأ الآن مجاناً"}
          <ArrowLeft className="size-5" />
        </Link>
      </div>
    </section>
  );
}
