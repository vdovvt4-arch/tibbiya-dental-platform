"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getLocalAiMemory, runSilentAiAutopilotCycle } from "@/lib/local-ai-engine";

const thresholdsSchema = z
  .object({
    first_warning: z.coerce.number().int().min(1).max(30),
    final_warning: z.coerce.number().int().min(2).max(50),
  })
  .refine((d) => d.final_warning > d.first_warning, {
    message: "الإنذار النهائي يجب أن يكون أكبر من الإنذار الأولي",
  });

export async function updateAbsenceThresholds(formData: FormData) {
  const { supabase } = await requireUser("admin");
  const parsed = thresholdsSchema.safeParse({
    first_warning: formData.get("first_warning"),
    final_warning: formData.get("final_warning"),
  });
  if (!parsed.success) return;

  await supabase.from("app_settings").upsert(
    {
      key: "absence_thresholds",
      value: {
        first_warning: parsed.data.first_warning,
        final_warning: parsed.data.final_warning,
      },
    },
    { onConflict: "key" },
  );

  revalidatePath("/admin/settings");
  revalidatePath("/student");
  revalidatePath("/student/absences");
}

const collegeConfigSchema = z.object({
  academic_year: z.string().trim().min(2).max(40),
  semester: z.string().trim().min(2).max(60),
  pass_grade: z.coerce.number().int().min(30).max(90),
  maintenance_banner: z.string().trim().max(300),
  dean_message: z.string().trim().max(500),
  allow_registration: z.boolean(),
  auto_approve_teachers: z.boolean(),
  allow_student_messages: z.boolean(),
  allow_downloads: z.boolean(),
  sections_raw: z.string().trim().min(1).max(100),
});

export async function updateCollegeConfig(formData: FormData) {
  const { supabase } = await requireUser("admin");
  const parsed = collegeConfigSchema.safeParse({
    academic_year: formData.get("academic_year"),
    semester: formData.get("semester"),
    pass_grade: formData.get("pass_grade"),
    maintenance_banner: formData.get("maintenance_banner") ?? "",
    dean_message: formData.get("dean_message") ?? "",
    allow_registration: formData.get("allow_registration") === "on",
    auto_approve_teachers: formData.get("auto_approve_teachers") === "on",
    allow_student_messages: formData.get("allow_student_messages") === "on",
    allow_downloads: formData.get("allow_downloads") === "on",
    sections_raw: formData.get("sections_raw") ?? "A, B, C, D",
  });
  if (!parsed.success) return;

  const { sections_raw, ...cfg } = parsed.data;
  const sections = sections_raw
    .split(/[,،\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  await Promise.all([
    supabase.from("app_settings").upsert({ key: "college_config", value: cfg }, { onConflict: "key" }),
    supabase.from("app_settings").upsert({ key: "sections", value: sections.length ? sections : ["A", "B", "C", "D"] }, { onConflict: "key" }),
  ]);

  revalidatePath("/admin/settings");
  revalidatePath("/student");
  revalidatePath("/teacher");
  revalidatePath("/admin");
}

export async function updateDeanQuickPin(formData: FormData) {
  const { supabase } = await requireUser("admin");
  const mode = String(formData.get("mode") ?? "");
  if (mode === "clear") {
    await supabase.rpc("admin_set_dean_pin", { p_pin: null });
  } else {
    const pin = String(formData.get("pin") ?? "").trim();
    if (pin.length < 4) return;
    await supabase.rpc("admin_set_dean_pin", { p_pin: pin });
  }
  revalidatePath("/admin/settings");
}

export async function triggerLocalAiCycleAction() {
  await requireUser("admin");
  const admin = createAdminClient();
  if (!admin) return;
  await runSilentAiAutopilotCycle(admin, { force: true });
  revalidatePath("/admin/settings");
  revalidatePath("/student/quizzes");
}

export async function toggleLocalAiAction(formData: FormData) {
  await requireUser("admin");
  const admin = createAdminClient();
  if (!admin) return;
  const nextEnabled = formData.get("enabled") === "true";
  const mem = await getLocalAiMemory(admin);
  await admin.from("app_settings").upsert(
    {
      key: "local_ai_memory",
      value: { ...mem, enabled: nextEnabled },
    },
    { onConflict: "key" },
  );
  revalidatePath("/admin/settings");
}

export async function toggleOnlineWebLearningAction(formData: FormData) {
  await requireUser("admin");
  const admin = createAdminClient();
  if (!admin) return;
  const nextOnline = formData.get("online_enabled") === "true";
  const mem = await getLocalAiMemory(admin);
  await admin.from("app_settings").upsert(
    {
      key: "local_ai_memory",
      value: { ...mem, onlineLearningEnabled: nextOnline },
    },
    { onConflict: "key" },
  );
  revalidatePath("/admin/settings");
}
