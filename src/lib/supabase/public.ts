import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { demoStages, demoSubjects, isDemoAvailable } from "@/lib/demo";
import type { Stage, Subject } from "@/lib/types";

export interface PublicLandingData {
  stats: { students: number; teachers: number; subjects: number; lectures: number };
  stages: Stage[];
  subjects: Subject[];
}

export const getPublicLandingData = unstable_cache(
  async (): Promise<PublicLandingData> => {
    if (isDemoAvailable()) {
      return {
        stats: { students: 320, teachers: 18, subjects: demoSubjects.length, lectures: 42 },
        stages: demoStages,
        subjects: demoSubjects,
      };
    }

    const supabase = createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );

    const [{ data: statsData }, { data: stagesData }, { data: subjectsData }] = await Promise.all([
      supabase.rpc("get_platform_stats"),
      supabase.from("stages").select("id, name").order("id"),
      supabase
        .from("subjects")
        .select("id, stage_id, name, name_en, has_practical, course_type, parent_subject_id")
        .order("course_type", { ascending: false })
        .order("name"),
    ]);

    const s = (statsData && typeof statsData === "object" ? statsData : {}) as Record<string, unknown>;

    return {
      stats: {
        students: Number(s.students ?? 0),
        teachers: Number(s.teachers ?? 0),
        subjects: Number(s.subjects ?? subjectsData?.length ?? 66),
        lectures: Number(s.lectures ?? 0),
      },
      stages: (stagesData?.length ? stagesData : demoStages) as Stage[],
      subjects: (subjectsData?.length ? subjectsData : demoSubjects) as Subject[],
    };
  },
  ["public-landing-data-v3"],
  { revalidate: 60 },
);
