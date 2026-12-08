"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { uploadAnnouncementImage } from "@/lib/supabase/admin";

const schema = z.object({
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(3).max(3000),
  stage_id: z.coerce.number().int().min(1).max(5).nullable(),
});

export async function adminCreateAnnouncement(formData: FormData) {
  const { supabase, profile } = await requireUser("admin");
  const rawStage = String(formData.get("stage_id") ?? "").trim();
  const parsed = schema.safeParse({
    title: formData.get("title"),
    body: formData.get("body"),
    stage_id: rawStage ? Number(rawStage) : null,
  });
  if (!parsed.success) return;

  const imageFile = formData.get("image") as File | null;
  const imageUrl = await uploadAnnouncementImage(imageFile, "dean");

  await supabase.from("announcements").insert({
    author_id: profile.id,
    subject_id: null,
    stage_id: parsed.data.stage_id,
    title: parsed.data.title,
    body: parsed.data.body,
    image_url: imageUrl,
  });

  revalidatePath("/admin/announcements");
  revalidatePath("/student");
}

export async function adminDeleteAnnouncement(formData: FormData) {
  const { supabase } = await requireUser("admin");
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await supabase.from("announcements").delete().eq("id", id);
  revalidatePath("/admin/announcements");
  revalidatePath("/student");
}
