"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const addSchema = z.object({
  stage_id: z.coerce.number().int().min(1).max(5),
  name: z.string().trim().min(2).max(120),
  name_en: z.string().trim().max(120).optional(),
  has_practical: z.boolean(),
});

export async function adminCreateSubject(formData: FormData) {
  const { supabase, profile } = await requireUser("admin");
  const parsed = addSchema.safeParse({
    stage_id: formData.get("stage_id"),
    name: formData.get("name"),
    name_en: formData.get("name_en") || undefined,
    has_practical: formData.get("has_practical") === "on",
  });
  if (!parsed.success) return;

  await supabase.from("subjects").insert({
    stage_id: parsed.data.stage_id,
    name: parsed.data.name,
    name_en: parsed.data.name_en || null,
    has_practical: parsed.data.has_practical,
    created_by: profile.id,
  });

  revalidatePath("/admin/subjects");
}

export async function adminTogglePractical(formData: FormData) {
  const { supabase } = await requireUser("admin");
  const id = String(formData.get("id") ?? "");
  const next = formData.get("next") === "true";
  if (!id) return;

  await supabase.from("subjects").update({ has_practical: next }).eq("id", id);
  revalidatePath("/admin/subjects");
}

export async function adminDeleteSubject(formData: FormData) {
  const { supabase } = await requireUser("admin");
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await supabase.from("subjects").delete().eq("id", id);
  revalidatePath("/admin/subjects");
}
