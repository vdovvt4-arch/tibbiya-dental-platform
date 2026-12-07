"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2, CalendarDays, Clock, MapPin, Users } from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { CollegeScheduleItem, ScheduleDay } from "@/lib/types";

const ORDERED_DAYS: ScheduleDay[] = [
  "السبت",
  "الأحد",
  "الإثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
];

const ORDERED_SLOTS = ["8:30-10:00", "10:00-11:30", "11:30-1:00", "1:00-2:30"];

export function matchesSectionFilter(itemSection: string | null, filter: string) {
  if (filter === "all") return true;
  if (!itemSection || !itemSection.trim()) return true;
  const target = itemSection.trim().toUpperCase();
  const sel = filter.trim().toUpperCase();

  if (target === sel) return true;
  if (sel.length === 1) {
    // مثلاً A يعرض محاضرات A + A1 + A2 + A1+A2
    return target.startsWith(sel);
  }
  // مثلاً A1 يعرض مختبرات A1 + محاضرات المجموعة الرئيسية A + مختبرات A1+A2
  const parentGroup = sel.charAt(0);
  if (target === parentGroup) return true;
  if (target === `${parentGroup}1+${parentGroup}2`) return true;
  return false;
}

export function TimetableBoard({
  items,
  defaultSection,
  signedIn = true,
  isAdmin = false,
  title = "الجدول الأسبوعي الرسمي 2026 - 2027",
}: {
  items: CollegeScheduleItem[];
  defaultSection?: string | null;
  signedIn?: boolean;
  isAdmin?: boolean;
  title?: string;
}) {
  const initialFilter = defaultSection && defaultSection.trim() ? defaultSection.trim() : "all";
  const [groupFilter, setGroupFilter] = useState<string>(initialFilter);

  const visibleItems = items.filter((item) => matchesSectionFilter(item.section, groupFilter));

  const activeDays = ORDERED_DAYS.filter((d) => items.some((it) => it.day_of_week === d));
  const displayDays = activeDays.length > 0 ? activeDays : ORDERED_DAYS.slice(0, 4);

  const customSlots = Array.from(new Set(items.map((it) => it.time_slot)));
  const timeCols = [
    ...ORDERED_SLOTS.filter((s) => customSlots.includes(s) || items.length > 0),
    ...customSlots.filter((s) => !ORDERED_SLOTS.includes(s)),
  ];

  const filterChips = [
    ...(defaultSection
      ? [{ id: defaultSection, label: `جدولي (${defaultSection})` }]
      : []),
    { id: "all", label: "الجدول الكامل" },
    { id: "A", label: "المجموعة A (قاعة 4)" },
    { id: "B", label: "المجموعة B (قاعة 5)" },
    { id: "A1", label: "A1" },
    { id: "A2", label: "A2" },
    { id: "B1", label: "B1" },
    { id: "B2", label: "B2" },
  ].filter((chip, index, arr) => arr.findIndex((c) => c.id === chip.id) === index);

  const renderSlotCard = (item: CollegeScheduleItem) => {
    const isPractical = item.course_type === "practical";
    const isBoth = item.course_type === "both";
    const href = isAdmin
      ? item.subject_id
        ? `/admin/subjects/${item.subject_id}`
        : "/admin/subjects"
      : item.subject_id
        ? signedIn
          ? `/student/subjects/${item.subject_id}`
          : "/login"
        : null;

    const cardContent = (
      <div
        className={cn(
          "group flex flex-col justify-between rounded-xl border p-2.5 text-xs transition",
          isPractical
            ? "border-emerald-200 bg-emerald-50/80 hover:border-emerald-400 dark:border-emerald-500/35 dark:bg-[#0d2729] dark:hover:border-emerald-400"
            : isBoth
              ? "border-violet-200 bg-violet-50/80 hover:border-violet-400 dark:border-violet-500/35 dark:bg-[#1b193d] dark:hover:border-violet-400"
              : "border-brand-200 bg-brand-50/80 hover:border-brand-400 dark:border-brand-500/35 dark:bg-[#10224a] dark:hover:border-brand-400",
        )}
      >
        <div className="flex items-start justify-between gap-1.5">
          <p className="font-bold leading-5 text-slate-900 group-hover:text-brand-700 dark:text-white dark:group-hover:text-brand-200">
            {item.subject_name}
          </p>
          {item.section && (
            <span
              className={cn(
                "shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold",
                isPractical
                  ? "bg-emerald-600 text-white"
                  : isBoth
                    ? "bg-violet-600 text-white"
                    : "bg-brand-600 text-white",
              )}
            >
              {item.section}
            </span>
          )}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-300">
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3 text-slate-400 dark:text-slate-400" />
            {item.room}
          </span>
          {item.instructor_name && <span>· {item.instructor_name}</span>}
        </div>
      </div>
    );

    return href ? (
      <Link key={item.id} href={href} className="block">
        {cardContent}
      </Link>
    ) : (
      <div key={item.id}>{cardContent}</div>
    );
  };

  return (
    <Card className="space-y-5 overflow-hidden border-brand-200/80">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <CalendarDays className="size-5 text-brand-600" />
            {title}
          </h3>
          <div className="mt-1.5 flex flex-wrap gap-2 text-xs">
            <Badge tone="brand">نظري (LEC.)</Badge>
            <Badge tone="green">عملي ومختبرات (LAB.)</Badge>
            <Badge tone="slate">نظري + عملي (LEC.+LAB.)</Badge>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filterChips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setGroupFilter(chip.id)}
              className={cn(
                "cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition",
                groupFilter === chip.id
                  ? "bg-brand-600 text-white shadow-soft"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800",
              )}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* عرض الجدول المصفوفي للشاشات المتوسطة والكبيرة */}
      <div className="hidden overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 lg:block">
        <table className="w-full min-w-[820px] border-collapse text-right">
          <thead>
            <tr className="bg-gradient-to-l from-brand-700 to-brand-600 text-white dark:from-brand-800 dark:to-brand-700">
              <th className="w-28 border border-brand-500/40 px-4 py-3 text-sm font-extrabold">
                اليوم
              </th>
              {timeCols.map((slot) => (
                <th
                  key={slot}
                  className="border border-brand-500/40 px-3 py-3 text-center text-sm font-extrabold"
                >
                  <span dir="ltr" className="inline-flex items-center gap-1.5">
                    <Clock className="size-3.5 text-cyan-200" />
                    {slot}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayDays.map((day) => (
              <tr key={day} className="align-top odd:bg-white even:bg-slate-50/40 dark:odd:bg-[#0b152d] dark:even:bg-[#0f1d3d]">
                <td className="border border-slate-200 bg-brand-50/60 px-4 py-4 font-extrabold text-brand-900 dark:border-slate-800 dark:bg-[#132652] dark:text-brand-200">
                  {day}
                </td>
                {timeCols.map((slot) => {
                  const cellItems = visibleItems.filter(
                    (it) => it.day_of_week === day && it.time_slot === slot,
                  );
                  return (
                    <td key={slot} className="border border-slate-200 p-2 align-top dark:border-slate-800">
                      {cellItems.length === 0 ? (
                        <div className="grid min-h-14 place-items-center text-xs text-slate-300 dark:text-slate-600">—</div>
                      ) : (
                        <div className="space-y-1.5">{cellItems.map(renderSlotCard)}</div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* عرض بطاقات متجاوبة للموبايل والتابلت */}
      <div className="space-y-4 lg:hidden">
        {displayDays.map((day) => {
          const dayItems = visibleItems.filter((it) => it.day_of_week === day);
          if (dayItems.length === 0) return null;
          return (
            <div key={day} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-[#0f1c3a]">
              <div className="mb-2.5 flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800">
                <h4 className="font-extrabold text-brand-800 dark:text-brand-300">{day}</h4>
                <Badge tone="brand">{dayItems.length} حصص</Badge>
              </div>
              <div className="space-y-2">
                {dayItems.map((it) => (
                  <div key={it.id} className="space-y-1">
                    <p dir="ltr" className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      <Clock className="size-3 text-brand-600 dark:text-brand-300" /> {it.time_slot}
                    </p>
                    {renderSlotCard(it)}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* ملاحظة القاعات الرسمية من أسفل الجدول */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs font-bold text-amber-900 dark:border-amber-500/30 dark:bg-[#231d12] dark:text-amber-200">
        <span className="inline-flex items-center gap-2">
          <Building2 className="size-4 text-amber-600" />
          ملاحظة القاعات: تُلقى محاضرات المجموعة (A) في قاعة رقم (4) · وتُلقى محاضرات المجموعة (B) في قاعة رقم (5)
        </span>
        <span className="inline-flex items-center gap-1 text-amber-700">
          <Users className="size-3.5" />
          المختبرات مقسمة على المجموعات الفرعية (A1, A2, B1, B2)
        </span>
      </div>
    </Card>
  );
}
