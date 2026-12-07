"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const schema = z.object({
  title: z.string().trim().min(2).max(160),
  body: z.string().trim().min(3).max(2000),
});

export async function createSubjectAnnouncement(subjectId: string, formData: FormData) {
  const { supabase, profile } = await requireUser("teacher");
  const parsed = schema.safeParse({
    title: formData.get("title"),
    body: formData.get("body"),
  });
  if (!parsed.success) return;

  await supabase.from("announcements").insert({
    author_id: profile.id,
    subject_id: subjectId,
    title: parsed.data.title,
    body: parsed.data.body,
  });

  revalidatePath(`/teacher/subjects/${subjectId}/announcements`);
  revalidatePath(`/student/subjects/${subjectId}`);
}

export async function deleteSubjectAnnouncement(subjectId: string, announcementId: string) {
  const { supabase, profile } = await requireUser("teacher");
  await supabase
    .from("announcements")
    .delete()
    .eq("id", announcementId)
    .eq("author_id", profile.id);

  revalidatePath(`/teacher/subjects/${subjectId}/announcements`);
  revalidatePath(`/student/subjects/${subjectId}`);
}
