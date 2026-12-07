import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { demoSchedule, demoStages, demoSubjects, isDemoAvailable } from "@/lib/demo";
import type { CollegeScheduleItem, Stage, Subject } from "@/lib/types";

export interface PublicLandingData {
  stats: { students: number; teachers: number; subjects: number; lectures: number };
  stages: Stage[];
  subjects: Subject[];
  stage2Schedule: CollegeScheduleItem[];
}

export const getPublicLandingData = unstable_cache(
  async (): Promise<PublicLandingData> => {
    if (isDemoAvailable()) {
      return {
        stats: { students: 320, teachers: 18, subjects: demoSubjects.length, lectures: 42 },
        stages: demoStages,
        subjects: demoSubjects,
        stage2Schedule: demoSchedule.map((s, i) => ({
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
        })),
      };
    }

    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );

    const [{ data: statsData }, { data: stagesData }, { data: subjectsData }, { data: scheduleData }] =
      await Promise.all([
        supabase.rpc("get_platform_stats"),
        supabase.from("stages").select("id, name").order("id"),
        supabase
          .from("subjects")
          .select("id, stage_id, name, name_en, has_practical, course_type, parent_subject_id")
          .order("course_type", { ascending: false })
          .order("name"),
        supabase
          .from("college_schedules")
          .select("id, stage_id, subject_id, subject_name, course_type, section, day_of_week, time_slot, room, instructor_name, created_at")
          .eq("stage_id", 2)
          .order("time_slot"),
      ]);

    const s = (statsData && typeof statsData === "object" ? statsData : {}) as Record<string, unknown>;

    return {
      stats: {
        students: Number(s.students ?? 0),
        teachers: Number(s.teachers ?? 0),
        subjects: Number(s.subjects ?? subjectsData?.length ?? 69),
        lectures: Number(s.lectures ?? 0),
      },
      stages: (stagesData?.length ? stagesData : demoStages) as Stage[],
      subjects: (subjectsData?.length ? subjectsData : demoSubjects) as Subject[],
      stage2Schedule: (scheduleData ?? []) as CollegeScheduleItem[],
    };
  },
  ["public-landing-data-v4"],
  { revalidate: 60 },
);
