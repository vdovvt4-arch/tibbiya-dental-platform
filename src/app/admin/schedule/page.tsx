import type { Metadata } from "next";
import { CalendarDays, Plus, Sparkles, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { demoStages, demoSubjects } from "@/lib/demo";
import { sections as defaultSections } from "@/lib/site";
import type { CollegeScheduleItem, Stage } from "@/lib/types";
import {
  adminAddScheduleSlot,
  adminAutoGenerateStageSchedule,
  adminDeleteScheduleSlot,
} from "./actions";

export const metadata: Metadata = { title: "باني الجدول الأسبوعي" };

const days = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس"] as const;

export default async function AdminSchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string }>;
}) {
  const { stage } = await searchParams;
  const selectedStage = Math.min(5, Math.max(1, Number(stage ?? 4) || 4));
  const { supabase, profile, isDemo } = await requireUser("admin");

  const [{ data: stages }, { data: subjects }, { data: slots }, { data: secRow }] = isDemo
    ? [
        { data: demoStages },
        { data: demoSubjects },
        { data: [] as CollegeScheduleItem[] },
        { data: { value: defaultSections } },
      ]
    : await Promise.all([
        supabase.from("stages").select("id, name").order("id"),
        supabase
          .from("subjects")
          .select("id, stage_id, name, course_type")
          .eq("stage_id", selectedStage)
          .order("course_type", { ascending: false })
          .order("name"),
        supabase
          .from("college_schedules")
          .select("id, stage_id, subject_id, subject_name, course_type, section, day_of_week, time_slot, room, instructor_name, created_at")
          .eq("stage_id", selectedStage)
          .order("time_slot"),
        supabase.from("app_settings").select("value").eq("key", "sections").maybeSingle(),
      ]);

  const stagesList = (stages ?? demoStages) as Stage[];
  const stageSubjects = (subjects ?? []) as { id: string; stage_id: number; name: string; course_type?: string }[];
  const slotList = (slots ?? []) as CollegeScheduleItem[];
  const sectionsList = Array.isArray(secRow?.value)
    ? (secRow.value as string[])
    : [...defaultSections];

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="الجدول الأسبوعي الرسمي للكلية"
        subtitle="تنسيق المحاضرات النظرية والعيادات العملية لكل مرحلة وشعبة ليظهر تلقائياً في حسابات الطلاب"
      />

      {/* اختيار المرحلة */}
      <div className="mb-6 flex flex-wrap gap-2">
        {stagesList.map((st) => (
          <a
            key={st.id}
            href={`/admin/schedule?stage=${st.id}`}
            className={`rounded-2xl px-4 py-2 text-sm font-bold transition ${
              st.id === selectedStage
                ? "bg-brand-600 text-white shadow-soft"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {st.name}
          </a>
        ))}
      </div>

      {/* نموذج إضافة حصة للجدول */}
      <Card className="mb-8 border-brand-200">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Plus className="size-5 text-brand-600" />
            إضافة حصة أو عيادة إلى جدول المرحلة {selectedStage}
          </h2>
          {slotList.length === 0 && (
            <form action={adminAutoGenerateStageSchedule}>
              <input type="hidden" name="stage_id" value={selectedStage} />
              <Button type="submit" size="sm" variant="secondary">
                <Sparkles className="size-4" /> توليد جدول مبدئي تلقائياً
              </Button>
            </form>
          )}
        </div>

        <form action={adminAddScheduleSlot} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <input type="hidden" name="stage_id" value={selectedStage} />
          <div className="sm:col-span-2">
            <label className="label">المادة (نظري أو عملي)</label>
            <select name="subject_id" required className="input">
              {stageSubjects.map((sub) => {
                const typeHint =
                  sub.name.includes("(نظري)") || sub.name.includes("(عملي)")
                    ? ""
                    : sub.course_type === "practical"
                      ? " (عملي)"
                      : " (نظري)";
                return (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}{typeHint}
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label className="label">اليوم</label>
            <select name="day_of_week" required className="input">
              {days.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">الشعبة</label>
            <select name="section" className="input">
              <option value="">جميع الشعب</option>
              {sectionsList.map((sec) => (
                <option key={sec} value={sec}>شعبة {sec}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">الوقت</label>
            <input name="time_slot" required defaultValue="08:30 - 10:30" className="input" />
          </div>
          <div>
            <label className="label">القاعة / العيادة</label>
            <input name="room" required placeholder="مثال: عيادة التعويضات 2" className="input" />
          </div>
          <div>
            <label className="label">الدكتور / المشرف (اختياري)</label>
            <input name="instructor_name" placeholder="مثال: د. سارة محمود" className="input" />
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full">إضافة للجدول</Button>
          </div>
        </form>
      </Card>

      {/* عرض الجدول حسب الأيام */}
      <div className="space-y-4">
        {days.map((day) => {
          const items = slotList.filter((s) => s.day_of_week === day);
          return (
            <Card key={day}>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="flex items-center gap-2 font-bold text-slate-900">
                  <CalendarDays className="size-4 text-brand-600" />
                  {day}
                </h3>
                <Badge tone="brand">{items.length} حصص</Badge>
              </div>
              {items.length === 0 ? (
                <p className="py-4 text-xs text-slate-400">لا توجد حصص مجدولة في هذا اليوم.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {items.map((item) => (
                    <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={item.course_type === "practical" ? "green" : "brand"}>
                          {item.course_type === "practical" ? "عملي / عيادة" : "نظري"}
                        </Badge>
                        <span className="font-semibold text-slate-900">{item.subject_name}</span>
                        {item.section && <Badge tone="slate">شعبة {item.section}</Badge>}
                        <span className="text-xs text-slate-500">
                          {item.time_slot} · {item.room}{item.instructor_name ? ` · ${item.instructor_name}` : ""}
                        </span>
                      </div>
                      <form action={adminDeleteScheduleSlot}>
                        <input type="hidden" name="id" value={item.id} />
                        <Button type="submit" size="sm" variant="danger" aria-label="حذف">
                          <Trash2 className="size-4" />
                        </Button>
                      </form>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </AppShell>
  );
}
