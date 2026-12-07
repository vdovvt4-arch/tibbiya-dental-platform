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
          {filtered.map((s) => {
            const isPractical = s.course_type === "practical";
            return (
              <Link key={s.id} href={`/student/subjects/${s.id}`} className="group block">
                <Card
                  className={cn(
                    "relative h-full overflow-hidden transition-all duration-200 group-hover:-translate-y-1.5 group-hover:shadow-xl",
                    isPractical
                      ? "border-emerald-200/80 group-hover:border-emerald-400"
                      : "group-hover:border-brand-300",
                  )}
                >
                  <div
                    className={cn(
                      "absolute inset-x-0 top-0 h-1.5 bg-gradient-to-l",
                      isPractical ? "from-emerald-500 to-teal-600" : "from-blue-600 to-indigo-600",
                    )}
                  />
                  <div className="flex items-start justify-between gap-2 pt-1">
                    <span
                      className={cn(
                        "grid size-11 shrink-0 place-items-center rounded-2xl transition group-hover:text-white",
                        isPractical
                          ? "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600"
                          : "bg-blue-50 text-blue-600 group-hover:bg-blue-600",
                      )}
                    >
                      {isPractical ? <FlaskConical className="size-5" /> : <BookOpen className="size-5" />}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Badge tone={isPractical ? "green" : "brand"}>
                        {isPractical ? "عملي / عيادة" : "نظري"}
                      </Badge>
                      <FavoriteButton
                        itemType="subject"
                        itemId={s.id}
                        initialFavorited={s.isFavorited}
                        compact
                      />
                    </div>
                  </div>
                  <div className="mt-4">
                    <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-brand-700">
                      {s.name}
                    </h3>
                    {s.name_en && (
                      <p
                        dir="ltr"
                        className={cn(
                          "text-xs font-bold",
                          isPractical ? "text-emerald-600" : "text-brand-600",
                        )}
                      >
                        {s.name_en}
                      </p>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">{s.teachersText}</p>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone="brand">{s.lectureCount} محاضرة</Badge>
                      {s.warningLabel ? (
                        <Badge tone={s.warningTone}>{s.warningLabel}</Badge>
                      ) : (
                        <Badge tone="slate">{s.absentCount} غياب</Badge>
                      )}
                    </div>
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 text-xs font-bold",
                        isPractical ? "text-emerald-600" : "text-brand-600",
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
