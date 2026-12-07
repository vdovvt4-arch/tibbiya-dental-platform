"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

export async function getStudentFileUrl(storagePath: string): Promise<{ url?: string; error?: string }> {
  const { supabase } = await requireUser("student");
  const { data, error } = await supabase.storage.from("lectures").createSignedUrl(storagePath, 600);
  if (error || !data?.signedUrl) {
    return { error: "تعذر توليد رابط الملف أو ليست لديك صلاحية الوصول" };
  }
  return { url: data.signedUrl };
}

const msgSchema = z.object({
  subject_id: z.uuid(),
  body: z.string().trim().min(1, "اكتب رسالتك أولاً").max(2000),
});

export async function sendStudentSubjectMessage(
  subjectId: string,
  body: string,
): Promise<{ error?: string }> {
  const parsed = msgSchema.safeParse({ subject_id: subjectId, body });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "رسالة غير صالحة" };

  const { supabase, profile, isDemo } = await requireUser("student");
  if (isDemo) return {};

  const { error } = await supabase.from("subject_messages").insert({
    subject_id: parsed.data.subject_id,
    student_id: profile.id,
    sender_id: profile.id,
    body: parsed.data.body,
  });

  if (error) return { error: error.message };
  revalidatePath(`/student/subjects/${subjectId}`);
  revalidatePath(`/teacher/subjects/${subjectId}/messages`);
  return {};
}
