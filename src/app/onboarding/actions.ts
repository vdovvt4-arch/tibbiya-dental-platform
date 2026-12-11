"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("student"),
    full_name: z.string().trim().min(3, "الاسم قصير جداً").max(80),
    phone: z.string().trim().min(10, "رقم الهاتف مطلوب للطلبة (مثال: 07701234567)").max(20),
    stage_id: z.coerce.number().int().min(1).max(5),
    section: z.string().trim().max(10).optional(),
    university_id: z.string().trim().max(30).optional(),
    study_type: z.enum(["صباحي", "مسائي"]).optional(),
  }),
  z.object({
    role: z.literal("teacher"),
    full_name: z.string().trim().min(3, "الاسم قصير جداً").max(80),
    phone: z.string().trim().max(20).optional(),
    academic_title: z.string().trim().max(40).optional(),
    subjects: z
      .array(
        z.object({
          stage_id: z.coerce.number().int().min(1).max(5),
          name: z.string().trim().min(2, "اسم المادة قصير").max(120),
          course_type: z.enum(["theory", "practical"]).optional(),
        }),
      )
      .min(1, "أضف مادة واحدة على الأقل")
      .max(10),
  }),
]);

export type OnboardingState = { error?: string } | undefined;

export async function completeOnboarding(_: OnboardingState, formData: FormData): Promise<OnboardingState> {
  if (formData.get("accept_policy") !== "on") {
    return { error: "يجب الموافقة على سياسة الاستخدام للمتابعة" };
  }

  const role = formData.get("role");
  const raw =
    role === "teacher"
      ? {
          role,
          full_name: formData.get("full_name"),
          phone: formData.get("phone") ?? "",
          academic_title: formData.get("academic_title") || undefined,
          subjects: formData
            .getAll("subject_name")
            .map((name, i) => ({
              name,
              stage_id: formData.getAll("subject_stage")[i],
              course_type: formData.getAll("subject_type")[i] || "theory",
            }))
            .filter((s) => String(s.name ?? "").trim().length > 0),
        }
      : {
          role,
          full_name: formData.get("full_name"),
          phone: formData.get("phone") ?? "",
          stage_id: formData.get("stage_id"),
          section: formData.get("section") || undefined,
          university_id: formData.get("university_id") || undefined,
          study_type: formData.get("study_type") || "صباحي",
        };

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "تحقق من البيانات المدخلة" };
  }

  const data = parsed.data;
  const supabase = await createClient();

  const { error } = await supabase.rpc("complete_onboarding", {
    p_role: data.role,
    p_full_name: data.full_name,
    p_academic_title: data.role === "teacher" ? data.academic_title ?? null : null,
    p_stage_id: data.role === "student" ? data.stage_id : null,
    p_section: data.role === "student" ? data.section ?? null : null,
    p_subjects: data.role === "teacher" ? data.subjects : [],
    p_phone: data.phone ?? null,
  });
  if (error) return { error: error.message };

  if (data.role === "student") {
    const admin = createAdminClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (admin && user) {
      const uniId = data.university_id?.trim() || null;
      const { error: idErr } = await admin
        .from("profiles")
        .update({
          university_id: uniId,
          study_type: data.study_type ?? "صباحي",
        })
        .eq("id", user.id);
      if (idErr && idErr.code === "23505") {
        return { error: "رقم الهوية الجامعية مسجّل مسبقاً لحساب آخر" };
      }
    }
  }

  const { error: policyError } = await supabase.rpc("accept_current_policy");
  if (policyError) return { error: policyError.message };

  redirect("/dashboard");
}
