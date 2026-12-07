"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const createLectureSchema = z.object({
  subject_id: z.uuid(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional(),
  week: z.number().int().min(1).max(40).nullable(),
  is_practical: z.boolean(),
});

export async function adminCreateLectureForImport(
  input: z.infer<typeof createLectureSchema>,
): Promise<{ lectureId?: string; error?: string }> {
  const parsed = createLectureSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "بيانات غير صالحة" };

  const { supabase, profile, isDemo } = await requireUser("admin");
  if (isDemo) return { lectureId: `demo-${Date.now()}` };

  const { data, error } = await supabase
    .from("lectures")
    .insert({
      subject_id: parsed.data.subject_id,
      teacher_id: profile.id,
      title: parsed.data.title,
      description: parsed.data.description || null,
      week: parsed.data.week,
      is_practical: parsed.data.is_practical,
      visibility: "public",
      published: true,
    })
    .select("id")
    .single();

  if (error || !data) return { error: error?.message ?? "تعذر إنشاء المحاضرة" };
  return { lectureId: data.id };
}

const filesSchema = z.array(
  z.object({
    lecture_id: z.uuid(),
    storage_path: z.string().nullable(),
    external_url: z.string().url().nullable(),
    file_name: z.string().min(1).max(255),
    mime_type: z.string().nullable(),
    size_bytes: z.number().int().nonnegative().nullable(),
  }),
);

export async function adminSaveImportedFiles(
  subjectId: string,
  files: z.infer<typeof filesSchema>,
): Promise<{ error?: string }> {
  const parsed = filesSchema.safeParse(files);
  if (!parsed.success) return { error: "بيانات الملفات غير صالحة" };

  const { supabase, isDemo } = await requireUser("admin");
  if (isDemo) return {};

  const { error } = await supabase.from("lecture_files").insert(parsed.data);
  if (error) return { error: error.message };

  revalidatePath(`/student/subjects/${subjectId}`);
  revalidatePath(`/teacher/subjects/${subjectId}/lectures`);
  revalidatePath("/admin");
  return {};
}
