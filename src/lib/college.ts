import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountStatus, CollegeConfig, CourseType, DoctorBadgeType } from "@/lib/types";
import type { Lang } from "@/lib/i18n";

export const defaultCollegeConfig: CollegeConfig = {
  academic_year: "2026 - 2027",
  semester: "العام الدراسي الكامل",
  allow_registration: true,
  auto_approve_teachers: false,
  allow_student_messages: true,
  allow_downloads: true,
  pass_grade: 50,
  maintenance_banner: "",
  dean_message: "مرحباً بكم في المنصة التعليمية الرسمية لكلية طب الأسنان — جامعة أهل البيت.",
};

export async function getCollegeConfig(supabase: SupabaseClient): Promise<CollegeConfig> {
  const { data } = await supabase
    .from("app_settings")
    .select("value")
    .eq("key", "college_config")
    .maybeSingle();

  const raw = (data?.value ?? {}) as Partial<CollegeConfig>;
  return {
    ...defaultCollegeConfig,
    ...raw,
    pass_grade: Number(raw.pass_grade ?? defaultCollegeConfig.pass_grade) || 50,
  };
}

export const doctorBadgeMeta: Record<
  DoctorBadgeType,
  { label: string; labelEn: string; tone: "brand" | "green" | "amber" | "slate" }
> = {
  star: { label: "طالب متميز", labelEn: "Top Student", tone: "green" },
  clinical: { label: "أداء سريري ممتاز", labelEn: "Clinical Excellence", tone: "brand" },
  attention: { label: "تحتاج متابعة", labelEn: "Needs Follow-up", tone: "amber" },
  research: { label: "مكلّف بمهمة علمية", labelEn: "Research Task", tone: "slate" },
};

export const accountStatusMeta: Record<
  AccountStatus,
  { label: string; labelEn: string; tone: "green" | "amber" | "red" | "brand" }
> = {
  active: { label: "نشط ومنتظم", labelEn: "Active", tone: "green" },
  warned: { label: "تحت إنذار العمادة", labelEn: "Dean Warning", tone: "amber" },
  excused: { label: "مجاز إدارياً", labelEn: "Excused", tone: "brand" },
  suspended: { label: "مجمّد / محروم", labelEn: "Suspended", tone: "red" },
};

export function getCourseTypeInfo(courseType?: CourseType | null, lang: Lang = "ar") {
  const isPractical = courseType === "practical";
  if (lang === "en") {
    return {
      isPractical,
      label: isPractical ? "Practical / Clinical" : "Theoretical",
      shortLabel: isPractical ? "Practical" : "Theory",
      tone: (isPractical ? "green" : "brand") as "green" | "brand",
    };
  }
  return {
    isPractical,
    label: isPractical ? "عملي / عيادة" : "نظري",
    shortLabel: isPractical ? "عملي" : "نظري",
    tone: (isPractical ? "green" : "brand") as "green" | "brand",
  };
}
