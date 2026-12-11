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
  _subjectId: string,
  _studentId: string,
  _body: string,
): Promise<{ error?: string }> {
  void _subjectId;
  void _studentId;
  void _body;
  return { error: "تم إلغاء المراسلة المباشرة بين الدكتور والطالب." };
}
