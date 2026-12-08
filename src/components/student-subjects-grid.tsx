"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, FlaskConical, Search, Star } from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { FavoriteButton } from "@/components/favorite-button";
import { cn } from "@/lib/utils";
import type { CourseType } from "@/lib/types";

export interface StudentSubjectCardItem {
  id: string;
  name: string;
  name_en?: string | null;
  course_type?: CourseType;
  teachersText: string;
  lectureCount: number;
  absentCount: number;
  warningLabel: string | null;
  warningTone: "green" | "amber" | "red" | "slate" | "brand";
  isFavorited: boolean;
}

export function StudentSubjectsGrid({ items }: { items: StudentSubjectCardItem[] }) {
  const [tab, setTab] = useState<"all" | "theory" | "practical" | "favorites">("all");
  const [search, setSearch] = useState("");

  const theoryCount = items.filter((s) => (s.course_type ?? "theory") === "theory").length;
  const practicalCount = items.filter((s) => s.course_type === "practical").length;
  const favCount = items.filter((s) => s.isFavorited).length;

  const filtered = items.filter((s) => {
    const type = s.course_type ?? "theory";
    if (tab === "theory" && type !== "theory") return false;
    if (tab === "practical" && type !== "practical") return false;
    if (tab === "favorites" && !s.isFavorited) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        (s.name_en ?? "").toLowerCase().includes(q) ||
        s.teachersText.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "all" as const, label: `الكل (${items.length})` },
            { id: "theory" as const, label: `المواد النظرية (${theoryCount})` },
            { id: "practical" as const, label: `المواد العملية والسريرية (${practicalCount})` },
            { id: "favorites" as const, label: `المفضلة ⭐ (${favCount})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setTab(f.id)}
              className={cn(
                "cursor-pointer rounded-full px-4 py-2 text-xs font-bold transition",
                tab === f.id
                  ? f.id === "practical"
                    ? "bg-emerald-600 text-white shadow-soft"
                    : f.id === "favorites"
                      ? "bg-amber-500 text-white shadow-soft"
                      : "bg-brand-600 text-white shadow-soft"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-56 flex-1 max-w-xs">
          <Search className="pointer-events-none absolute top-3 right-3.5 size-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن مادة..."
            className="input pr-10"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="py-10 text-center text-sm text-slate-500">
          {tab === "favorites" ? (
            <span className="flex flex-col items-center gap-2">
              <Star className="size-8 text-amber-400" />
              لا توجد مواد في المفضلة بعد — اضغط أيقونة النجمة على أي مادة لإضافتها.
            </span>
          ) : (
            "لا توجد مواد مطابقة للفلتر الحالي."
          )}
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((s, idx) => {
            const isPractical = s.course_type === "practical";
            const theoryAccents = [
              "from-blue-600/80 via-indigo-600/45 to-slate-950/75",
              "from-cyan-600/80 via-sky-600/45 to-slate-950/75",
              "from-violet-600/80 via-purple-600/45 to-slate-950/75",
              "from-indigo-600/80 via-blue-600/45 to-slate-950/75",
            ];
            const practicalAccents = [
              "from-emerald-600/80 via-teal-600/45 to-slate-950/75",
              "from-teal-600/80 via-cyan-600/45 to-slate-950/75",
            ];
            const overlayGrad = isPractical
              ? practicalAccents[idx % practicalAccents.length]
              : theoryAccents[idx % theoryAccents.length];
            const coverImg = isPractical
              ? "/images/dental-labs-banner.jpg"
              : "/images/dental-theory-cover.jpg";

            return (
              <Link key={s.id} href={`/student/subjects/${s.id}`} className="group block">
                <Card
                  className={cn(
                    "relative flex h-full flex-col justify-between overflow-hidden p-0 transition-all duration-200 group-hover:-translate-y-1.5 group-hover:shadow-xl",
                    isPractical
                      ? "border-emerald-200/90 group-hover:border-emerald-400 dark:border-emerald-500/30"
                      : "border-blue-200/80 group-hover:border-brand-400 dark:border-blue-500/30",
                  )}
                >
                  <div>
                    {/* غلاف مصوّر ملوّن للمادة */}
                    <div className="relative h-24 w-full overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={coverImg}
                        alt=""
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <div className={cn("absolute inset-0 bg-gradient-to-t", overlayGrad)} />
                      <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                        <span className="grid size-9 place-items-center rounded-xl bg-white/90 text-slate-900 shadow-sm backdrop-blur">
                          {isPractical ? <FlaskConical className="size-4.5 text-emerald-600" /> : <BookOpen className="size-4.5 text-blue-600" />}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5 text-[11px] font-extrabold text-white shadow-xs backdrop-blur",
                              isPractical ? "bg-emerald-500/90" : "bg-brand-600/90",
                            )}
                          >
                            {isPractical ? "عملي / عيادة" : "نظري"}
                          </span>
                          <FavoriteButton
                            itemType="subject"
                            itemId={s.id}
                            initialFavorited={s.isFavorited}
                            compact
                          />
                        </div>
                      </div>
                    </div>

                    <div className="px-5 pt-4">
                      <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-300">
                        {s.name}
                      </h3>
                      {s.name_en && (
                        <p
                          dir="ltr"
                          className={cn(
                            "mt-0.5 text-xs font-bold",
                            isPractical ? "text-emerald-600 dark:text-emerald-300" : "text-brand-600 dark:text-brand-300",
                          )}
                        >
                          {s.name_en}
                        </p>
                      )}
                      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{s.teachersText}</p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3.5 dark:border-slate-800">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone={s.lectureCount > 0 ? "amber" : "brand"}>{s.lectureCount} محاضرة / ملف</Badge>
                      {s.warningLabel ? (
                        <Badge tone={s.warningTone}>{s.warningLabel}</Badge>
                      ) : (
                        <Badge tone="slate">{s.absentCount} غياب</Badge>
                      )}
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 text-xs font-bold",
                        isPractical ? "text-emerald-600 dark:text-emerald-300" : "text-brand-600 dark:text-brand-300",
                      )}
                    >
                      {isPractical ? "دخول العملي" : "ابدأ المذاكرة"}{" "}
                      <ArrowLeft className="size-3.5 transition group-hover:-translate-x-1" />
                    </span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
