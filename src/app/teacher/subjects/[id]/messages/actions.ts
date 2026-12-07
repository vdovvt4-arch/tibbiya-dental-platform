"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const replySchema = z.object({
  subject_id: z.uuid(),
  student_id: z.uuid(),
  body: z.string().trim().min(1, "اكتب الرد أولاً").max(2000),
});

export async function sendTeacherReply(
  subjectId: string,
  studentId: string,
  body: string,
): Promise<{ error?: string }> {
  const parsed = replySchema.safeParse({ subject_id: subjectId, student_id: studentId, body });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "بيانات غير صالحة" };

  const { supabase, profile, isDemo } = await requireUser("teacher");
  if (isDemo) return {};

  const { error } = await supabase.from("subject_messages").insert({
    subject_id: parsed.data.subject_id,
    student_id: parsed.data.student_id,
    sender_id: profile.id,
    body: parsed.data.body,
  });

  if (error) return { error: error.message };
  revalidatePath(`/teacher/subjects/${subjectId}/messages`);
  revalidatePath(`/student/subjects/${subjectId}`);
  return {};
}
