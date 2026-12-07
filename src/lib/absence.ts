import type { SupabaseClient } from "@supabase/supabase-js";
import { absenceDefaults } from "@/lib/site";
import type { AbsenceThresholds } from "@/lib/types";

/** قراءة حدود الإنذار للغياب من إعدادات المنصة */
export async function getAbsenceThresholds(supabase: SupabaseClient): Promise<AbsenceThresholds> {
  const { data } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "absence_thresholds")
    .maybeSingle();

  const val = data?.value as Partial<AbsenceThresholds> | undefined;
  return {
    first_warning: Number(val?.first_warning) || absenceDefaults.firstWarning,
    final_warning: Number(val?.final_warning) || absenceDefaults.finalWarning,
  };
}

export function getAbsenceWarning(absentCount: number, thresholds: AbsenceThresholds) {
  if (absentCount >= thresholds.final_warning) {
    return {
      level: "final" as const,
      label: `إنذار نهائي (${absentCount}/${thresholds.final_warning})`,
      tone: "red" as const,
    };
  }
  if (absentCount >= thresholds.first_warning) {
    return {
      level: "first" as const,
      label: `إنذار أولي (${absentCount}/${thresholds.final_warning})`,
      tone: "amber" as const,
    };
  }
  return {
    level: "none" as const,
    label: null,
    tone: "slate" as const,
  };
}
