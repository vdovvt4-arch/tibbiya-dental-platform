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
  _subjectId: string,
  _body: string,
): Promise<{ error?: string }> {
  void _subjectId;
  void _body;
  return { error: "تم إلغاء المراسلة المباشرة بين الطالب والدكتور." };
}
