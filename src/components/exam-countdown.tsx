"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Clock, MapPin } from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface StageExamItem {
  id: string;
  stage_id: number;
  subject_name: string;
  title: string;
  exam_type: "quiz" | "midterm" | "practical" | "final";
  exam_at: string;
  location: string;
  notes: string;
}

const examTypeMeta: Record<StageExamItem["exam_type"], { label: string; tone: "brand" | "amber" | "green" | "red" }> = {
  quiz: { label: "كوز سريع", tone: "brand" },
  midterm: { label: "امتحان فصلي / مد", tone: "amber" },
  practical: { label: "امتحان عملي / OSPE", tone: "green" },
  final: { label: "امتحان نهائي", tone: "red" },
};

function formatRemaining(targetIso: string, nowMs: number) {
  const diff = new Date(targetIso).getTime() - nowMs;
  if (diff <= 0) return { label: "اليوم / جارٍ الآن", urgent: true, days: 0 };

  const totalMinutes = Math.floor(diff / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const mins = totalMinutes % 60;

  if (days > 0) {
    return { label: `بعد ${days} يوم و ${hours} ساعة`, urgent: days < 2, days };
  }
  return { label: `بعد ${hours} ساعة و ${mins} دقيقة`, urgent: true, days: 0 };
}

export function ExamCountdown({ exams }: { exams: StageExamItem[] }) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  if (exams.length === 0) return null;

  return (
    <div className="mt-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
          <CalendarClock className="size-5 text-rose-500" />
          عدّاد الامتحانات والكوزات القادمة
        </h2>
        <Badge tone="brand">{exams.length} موعد قادم</Badge>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {exams.map((ex) => {
          const meta = examTypeMeta[ex.exam_type] ?? examTypeMeta.quiz;
          const rem = formatRemaining(ex.exam_at, nowMs);
          const soon = rem.days < 2;
          const mid = rem.days >= 2 && rem.days < 7;

          return (
            <Card
              key={ex.id}
              className={cn(
                "relative overflow-hidden border-r-4 p-4",
                soon
                  ? "border-r-rose-500 bg-gradient-to-l from-rose-50/60 to-white dark:from-rose-950/30 dark:to-slate-900"
                  : mid
                    ? "border-r-amber-500 bg-gradient-to-l from-amber-50/50 to-white dark:from-amber-950/25 dark:to-slate-900"
                    : "border-r-cyan-500",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-brand-600 dark:text-brand-300">
                    {ex.subject_name}
                  </p>
                  <h3 className="mt-0.5 truncate text-base font-extrabold text-slate-900 dark:text-white">
                    {ex.title}
                  </h3>
                </div>
                <Badge tone={meta.tone}>{meta.label}</Badge>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold",
                    soon
                      ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                      : mid
                        ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                        : "bg-cyan-100 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300",
                  )}
                >
                  <Clock className="size-3.5" />
                  {rem.label}
                </span>
                {ex.location && (
                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <MapPin className="size-3.5" />
                    {ex.location}
                  </span>
                )}
              </div>

              <p className="mt-2 text-[11px] text-slate-400">
                {new Date(ex.exam_at).toLocaleString("ar-IQ", {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
