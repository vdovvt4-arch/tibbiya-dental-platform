"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const addSchema = z.object({
  stage_id: z.coerce.number().int().min(1).max(5),
  name: z.string().trim().min(2).max(120),
  name_en: z.string().trim().max(120).optional(),
  creation_mode: z.enum(["theory", "practical", "both"]),
});

export async function adminCreateSubject(formData: FormData) {
  const { supabase, profile } = await requireUser("admin");
  const parsed = addSchema.safeParse({
    stage_id: formData.get("stage_id"),
    name: formData.get("name"),
    name_en: formData.get("name_en") || undefined,
    creation_mode: formData.get("creation_mode") || "both",
  });
  if (!parsed.success) return;

  const { stage_id, name, name_en, creation_mode } = parsed.data;

  if (creation_mode === "both") {
    const theoryName = name.includes("(نظري)") ? name : `${name} (نظري)`;
    const practicalName = name.includes("(عملي)") ? name : `${name} (عملي)`;
    const theoryEn = name_en
      ? name_en.toLowerCase().includes("(theory)")
        ? name_en
        : `${name_en} (Theory)`
      : null;
    const practicalEn = name_en
      ? name_en.toLowerCase().includes("(practical)")
        ? name_en
        : `${name_en} (Practical)`
      : null;

    const { data: theoryRow } = await supabase
      .from("subjects")
      .insert({
        stage_id,
        name: theoryName,
        name_en: theoryEn,
        has_practical: false,
        course_type: "theory",
        created_by: profile.id,
      })
      .select("id")
      .maybeSingle();

    await supabase.from("subjects").insert({
      stage_id,
      name: practicalName,
      name_en: practicalEn,
      has_practical: false,
      course_type: "practical",
      parent_subject_id: theoryRow?.id ?? null,
      created_by: profile.id,
    });
  } else {
    await supabase.from("subjects").insert({
      stage_id,
      name,
      name_en: name_en || null,
      has_practical: false,
      course_type: creation_mode,
      created_by: profile.id,
    });
  }

  revalidatePath("/");
  revalidatePath("/admin/subjects");
  revalidatePath("/student");
  revalidatePath("/teacher");
}

export async function adminToggleCourseType(formData: FormData) {
  const { supabase } = await requireUser("admin");
  const id = String(formData.get("id") ?? "");
  const next = formData.get("next") === "practical" ? "practical" : "theory";
  if (!id) return;

  await supabase.from("subjects").update({ course_type: next, has_practical: false }).eq("id", id);
  revalidatePath("/");
  revalidatePath("/admin/subjects");
  revalidatePath("/student");
  revalidatePath("/teacher");
}

export async function adminDeleteSubject(formData: FormData) {
  const { supabase } = await requireUser("admin");
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await supabase.from("subjects").delete().eq("id", id);
  revalidatePath("/");
  revalidatePath("/admin/subjects");
  revalidatePath("/student");
  revalidatePath("/teacher");
}
