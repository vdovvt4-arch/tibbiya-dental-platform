import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { TimetableBoard } from "@/components/timetable-board";
import { Badge, Card } from "@/components/ui/card";
import { demoSchedule } from "@/lib/demo";
import type { CollegeScheduleItem } from "@/lib/types";

export const metadata: Metadata = { title: "الجدول الأسبوعي" };

export default async function StudentSchedulePage() {
  const { supabase, profile, isDemo } = await requireUser("student");

  const { data: liveRows } = isDemo
    ? {
        data: demoSchedule.map((s, i) => ({
          id: `demo-sch-${i}`,
          stage_id: 2,
          subject_id: null,
          subject_name: s.subject,
          course_type: s.type === "عملي" ? "practical" : s.type === "نظري + عملي" ? "both" : "theory",
          section: s.section ?? null,
          day_of_week: s.day,
          time_slot: s.time,
          room: s.room,
          instructor_name: s.teacher || null,
          created_at: new Date().toISOString(),
        })) as CollegeScheduleItem[],
      }
    : await supabase
        .from("college_schedules")
        .select(
          "id, stage_id, subject_id, subject_name, course_type, section, day_of_week, time_slot, room, instructor_name, created_at",
        )
        .eq("stage_id", profile.stage_id ?? 2)
        .order("time_slot", { ascending: true });

  const stageRows = (liveRows ?? []) as CollegeScheduleItem[];
  const usingOfficial = stageRows.length > 0;

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="الجدول الأسبوعي للمحاضرات والمختبرات"
        subtitle={`المرحلة ${profile.stage_id ?? 2}${profile.section ? ` · مجموعتك/شعبتك: ${profile.section}` : ""}`}
      >
        <Badge tone={usingOfficial ? "green" : "amber"}>
          <ShieldCheck className="size-3.5" />
          {usingOfficial ? "جدول معتمد من عمادة الكلية 2026 - 2027" : "بانتظار نشر جدول هذه المرحلة من العمادة"}
        </Badge>
      </PageTitle>

      {usingOfficial ? (
        <TimetableBoard
          items={stageRows}
          defaultSection={profile.section}
          signedIn
          title={`الجدول الأسبوعي الرسمي للمرحلة ${profile.stage_id ?? 2} (2026 - 2027)`}
        />
      ) : (
        <Card className="py-12 text-center text-sm text-slate-500">
          لم تنشر عمادة الكلية جدولاً رسمياً لهذه المرحلة بعد — الجدول الرسمي الحالي منشور للمرحلة الثانية ويمكن للعمادة إضافة جداول بقية المراحل من لوحتها.
        </Card>
      )}
    </AppShell>
  );
}
