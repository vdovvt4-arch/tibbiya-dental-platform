"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createAdminClient, uploadAnnouncementImage } from "@/lib/supabase/admin";
import { sendPushToUsers } from "@/lib/push-notifications";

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

  const { error } = await supabase.from("announcements").insert({
    author_id: profile.id,
    subject_id: null,
    stage_id: parsed.data.stage_id,
    title: parsed.data.title,
    body: parsed.data.body,
    image_url: imageUrl,
  });

  if (!error) {
    const admin = createAdminClient();
    if (admin) {
      let query = admin.from("profiles").select("id").eq("role", "student");
      if (parsed.data.stage_id) query = query.eq("stage_id", parsed.data.stage_id);
      const { data: students } = await query;
      const ids = (students ?? []).map((s) => s.id as string);
      if (ids.length > 0) {
        await sendPushToUsers(admin, ids, {
          title: `🏛️ إعلان العمادة: ${parsed.data.title}`,
          body: parsed.data.body.slice(0, 140),
          url: "/student",
          tag: "ann-dean",
          category: "announcements",
        });
      }
    }
  }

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
