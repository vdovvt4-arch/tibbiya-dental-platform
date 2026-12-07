"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, FlaskConical, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Stage, Subject } from "@/lib/types";

export function StageExplorer({
  stages,
  subjects,
  signedIn,
}: {
  stages: Stage[];
  subjects: Subject[];
  signedIn: boolean;
}) {
  const [activeStage, setActiveStage] = useState<number>(stages[0]?.id ?? 1);
  const currentSubjects = subjects.filter((s) => s.stage_id === activeStage);

  return (
    <section id="stages" className="mx-auto max-w-7xl px-6 py-20">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-1 text-xs font-bold text-brand-700">
          <Sparkles className="size-3.5" />
          منهج متكامل على غرار منصة أبواب
        </span>
        <h2 className="mt-3 text-3xl font-bold text-slate-900 md:text-4xl">
          اختر مرحلتك واستكشف المواد
        </h2>
        <p className="mt-2 text-slate-500">
          جميع مواد كلية طب الأسنان مرتبة باللغتين العربية والإنكليزية من المرحلة الأولى حتى الخامسة
        </p>
      </div>

      {/* شريط اختيار المرحلة */}
      <div className="mt-10 flex flex-wrap justify-center gap-2.5">
        {stages.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setActiveStage(st.id)}
            className={cn(
              "cursor-pointer rounded-2xl px-5 py-3 text-sm font-bold transition",
              activeStage === st.id
                ? "bg-brand-600 text-white shadow-soft"
                : "border border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50",
            )}
          >
            {st.name}
          </button>
        ))}
      </div>

      {/* شبكة مواد المرحلة */}
      <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {currentSubjects.map((sub) => (
          <Link
            key={sub.id}
            href={signedIn ? `/student/subjects/${sub.id}` : "/login"}
            className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-1 hover:border-brand-300 hover:shadow-soft"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
                  {sub.has_practical ? <FlaskConical className="size-5" /> : <BookOpen className="size-5" />}
                </span>
                <Badge tone={sub.has_practical ? "green" : "slate"}>
                  {sub.has_practical ? "نظري + عملي" : "نظري"}
                </Badge>
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900 group-hover:text-brand-700">
                {sub.name}
              </h3>
              {sub.name_en && (
                <p dir="ltr" className="mt-0.5 text-xs font-semibold text-brand-600">
                  {sub.name_en}
                </p>
              )}
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-semibold text-brand-600">
              <span>تصفح المحاضرات والملازم</span>
              <ArrowLeft className="size-4 transition group-hover:-translate-x-1" />
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-10 text-center">
        <Link href={signedIn ? "/dashboard" : "/login"} className={buttonClass("primary", "lg")}>
          {signedIn ? "الذهاب إلى لوحتي الدراسية" : "سجّل الآن وابدأ التعلّم مجاناً"}
          <ArrowLeft className="size-5" />
        </Link>
      </div>
    </section>
  );
}
