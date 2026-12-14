"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUsers } from "@/lib/push-notifications";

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

  const { error } = await supabase.from("announcements").insert({
    author_id: profile.id,
    subject_id: subjectId,
    title: parsed.data.title,
    body: parsed.data.body,
  });

  if (!error) {
    const admin = createAdminClient();
    if (admin) {
      const [{ data: subject }, { data: enrolled }] = await Promise.all([
        admin.from("subjects").select("name").eq("id", subjectId).maybeSingle(),
        admin.from("enrollments").select("student_id").eq("subject_id", subjectId),
      ]);
      const studentIds = (enrolled ?? []).map((e) => e.student_id as string);
      if (studentIds.length > 0) {
        await sendPushToUsers(admin, studentIds, {
          title: `📢 ${subject?.name ?? "إعلان مادة"}: ${parsed.data.title}`,
          body: parsed.data.body.slice(0, 140),
          url: `/student/subjects/${subjectId}`,
          tag: `ann-sub-${subjectId}`,
          category: "announcements",
        });
      }
    }
  }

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
