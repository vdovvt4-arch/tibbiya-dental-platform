import type { Metadata } from "next";
import { CalendarDays, Plus, Sparkles, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { TimetableBoard } from "@/components/timetable-board";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { demoStages, demoSubjects } from "@/lib/demo";
import type { CollegeScheduleItem, Stage } from "@/lib/types";
import {
  adminAddScheduleSlot,
  adminAutoGenerateStageSchedule,
  adminDeleteScheduleSlot,
} from "./actions";

export const metadata: Metadata = { title: "باني الجدول الأسبوعي" };

const days = ["السبت", "الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس"] as const;
const groupOptions = ["A", "B", "A1", "A2", "B1", "B2", "A1+A2", "B1+B2", "C", "D"];

export default async function AdminSchedulePage({
  searchParams,
}: {
  searchParams: Promise<{ stage?: string }>;
}) {
  const { stage } = await searchParams;
  const selectedStage = Math.min(5, Math.max(1, Number(stage ?? 2) || 2));
  const { supabase, profile, isDemo } = await requireUser("admin");

  const [{ data: stages }, { data: subjects }, { data: slots }] = isDemo
    ? [
        { data: demoStages },
        { data: demoSubjects },
        { data: [] as CollegeScheduleItem[] },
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
      ]);

  const stagesList = (stages ?? demoStages) as Stage[];
  const stageSubjects = (subjects ?? []) as { id: string; stage_id: number; name: string; course_type?: string }[];
  const slotList = (slots ?? []) as CollegeScheduleItem[];

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="الجدول الأسبوعي الرسمي للكلية (2026 - 2027)"
        subtitle="إدارة جداول المحاضرات والمختبرات بما يشمل يوم السبت والمجموعات (A, B, A1, A2, B1, B2) والقاعات"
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

      {/* المعاينة المصفوفية للجدول */}
      {slotList.length > 0 && (
        <div className="mb-8">
          <TimetableBoard
            items={slotList}
            isAdmin
            title={`الجدول الأسبوعي المعتمد للمرحلة ${selectedStage} (${slotList.length} حصة)`}
          />
        </div>
      )}

      {/* نموذج إضافة حصة للجدول */}
      <Card className="mb-8 border-brand-200">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Plus className="size-5 text-brand-600" />
            إضافة حصة أو مختبر إلى جدول المرحلة {selectedStage}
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
            <label className="label">نوع الحصة</label>
            <select name="course_override" defaultValue="auto" className="input">
              <option value="auto">حسب نوع المادة تلقائياً</option>
              <option value="theory">نظري (LEC.)</option>
              <option value="practical">عملي / مختبر (LAB.)</option>
              <option value="both">نظري + عملي (LEC.+LAB.)</option>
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
            <label className="label">المجموعة / الشعبة</label>
            <select name="section" className="input">
              <option value="">جميع المجموعات</option>
              {groupOptions.map((sec) => (
                <option key={sec} value={sec}>مجموعة {sec}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">الوقت</label>
            <select name="time_slot" className="input">
              <option value="8:30-10:00">8:30-10:00</option>
              <option value="10:00-11:30">10:00-11:30</option>
              <option value="11:30-1:00">11:30-1:00</option>
              <option value="1:00-2:30">1:00-2:30</option>
            </select>
          </div>
          <div>
            <label className="label">القاعة / المختبر</label>
            <input name="room" required defaultValue="قاعة رقم 4" placeholder="مثال: قاعة رقم 4 أو مختبر التشريح" className="input" />
          </div>
          <div>
            <label className="label">الدكتور (اختياري)</label>
            <input name="instructor_name" placeholder="مثال: د. سارة محمود" className="input" />
          </div>
          <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
            <Button type="submit">إضافة للجدول</Button>
          </div>
        </form>
      </Card>

      {/* تحرير وحذف الحصص حسب اليوم */}
      <div className="space-y-4">
        {days.map((day) => {
          const items = slotList.filter((s) => s.day_of_week === day);
          if (items.length === 0 && (day === "الأربعاء" || day === "الخميس")) return null;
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
                        <Badge tone={item.course_type === "practical" ? "green" : item.course_type === "both" ? "amber" : "brand"}>
                          {item.course_type === "practical" ? "عملي / مختبر" : item.course_type === "both" ? "LEC.+LAB." : "نظري"}
                        </Badge>
                        <span className="font-semibold text-slate-900">{item.subject_name}</span>
                        {item.section && <Badge tone="slate">مجموعة {item.section}</Badge>}
                        <span className="text-xs text-slate-500">
                          <span dir="ltr">{item.time_slot}</span> · {item.room}{item.instructor_name ? ` · ${item.instructor_name}` : ""}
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
