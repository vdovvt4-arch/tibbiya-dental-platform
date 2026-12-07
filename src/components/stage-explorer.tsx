"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, FlaskConical, Layers, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Stage, Subject } from "@/lib/types";

const stageAccents = [
  { pill: "bg-blue-600 text-white", chip: "bg-blue-50 text-blue-700", bar: "from-blue-500 to-indigo-600" },
  { pill: "bg-cyan-600 text-white", chip: "bg-cyan-50 text-cyan-700", bar: "from-cyan-500 to-blue-600" },
  { pill: "bg-emerald-600 text-white", chip: "bg-emerald-50 text-emerald-700", bar: "from-emerald-500 to-teal-600" },
  { pill: "bg-violet-600 text-white", chip: "bg-violet-50 text-violet-700", bar: "from-violet-500 to-purple-600" },
  { pill: "bg-amber-600 text-white", chip: "bg-amber-50 text-amber-700", bar: "from-amber-500 to-orange-600" },
];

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
  const accent = stageAccents[(activeStage - 1) % stageAccents.length];

  return (
    <section id="stages" className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-4 py-1.5 text-xs font-bold text-brand-700 ring-1 ring-brand-200">
          <Sparkles className="size-3.5" />
          مناهج كلية طب الأسنان التفاعلية
        </span>
        <h2 className="mt-4 text-3xl font-extrabold text-slate-900 md:text-4xl">
          اختر مرحلتك وابدأ التعلّم فوراً
        </h2>
        <p className="mt-2.5 text-slate-500">
          تصفّح جميع المواد الطبية باللغتين العربية والإنكليزية مع الملازم والاختبارات
        </p>
      </div>

      {/* شريط اختيار المرحلة بأسلوب أبواب */}
      <div className="mt-10 flex flex-wrap justify-center gap-3">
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
                "flex cursor-pointer items-center gap-2.5 rounded-2xl px-5 py-3 text-sm font-bold transition-all",
                isActive
                  ? cn(stAccent.pill, "scale-[1.03] shadow-lg")
                  : "border border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50",
              )}
            >
              <Layers className="size-4" />
              <span>{st.name}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px]",
                  isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500",
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* شبكة مواد المرحلة */}
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {currentSubjects.map((sub) => (
          <Link
            key={sub.id}
            href={signedIn ? `/student/subjects/${sub.id}` : "/login"}
            className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 transition-all duration-200 hover:-translate-y-1.5 hover:border-brand-300 hover:shadow-xl"
          >
            <div className={cn("absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l", accent.bar)} />

            <div>
              <div className="flex items-start justify-between gap-2 pt-1">
                <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl transition group-hover:scale-110", accent.chip)}>
                  {sub.has_practical ? <FlaskConical className="size-6" /> : <BookOpen className="size-6" />}
                </span>
                <Badge tone={sub.has_practical ? "green" : "slate"}>
                  {sub.has_practical ? "نظري + عملي" : "نظري"}
                </Badge>
              </div>
              <h3 className="mt-4 text-lg font-extrabold text-slate-900 group-hover:text-brand-700">
                {sub.name}
              </h3>
              {sub.name_en && (
                <p dir="ltr" className="mt-0.5 text-xs font-bold tracking-wide text-brand-600">
                  {sub.name_en}
                </p>
              )}
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs font-bold text-brand-600">
              <span>ابدأ دراسة المادة</span>
              <span className="grid size-7 place-items-center rounded-full bg-brand-50 transition group-hover:bg-brand-600 group-hover:text-white">
                <ArrowLeft className="size-4" />
              </span>
            </div>
          </Link>
        ))}
      </div>

      <div className="mt-12 text-center">
        <Link href={signedIn ? "/dashboard" : "/login"} className={buttonClass("primary", "lg", "rounded-2xl shadow-lg")}>
          {signedIn ? "الانتقال إلى لوحتي الدراسية" : "أنشئ حسابك المجاني وابدأ التعلّم"}
          <ArrowLeft className="size-5" />
        </Link>
      </div>
    </section>
  );
}
