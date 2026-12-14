"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAllowedLectureFileName, MAX_LECTURE_FILE_BYTES } from "@/lib/file-validation";
import { notifyStudentsOfLecturePublish } from "@/lib/push-notifications";

async function assertTeacherSubject(subjectId: string) {
  const ctx = await requireUser("teacher");
  const { data } = await ctx.supabase
    .from("teacher_subjects")
    .select("subject_id")
    .eq("teacher_id", ctx.profile.id)
    .eq("subject_id", subjectId)
    .maybeSingle();

  if (!data) throw new Error("غير مصرح لك بإدارة هذه المادة");
  return ctx;
}

const createLectureSchema = z.object({
  title: z.string().trim().min(2, "عنوان المحاضرة قصير جداً").max(200),
  description: z.string().trim().max(2000).optional(),
  week: z.number().int().min(1).max(40).nullable(),
  is_practical: z.boolean(),
  visibility: z.enum(["public", "private"]),
  published: z.boolean(),
  sections: z.array(z.string().trim().min(1).max(10)).max(15),
  studentIds: z.array(z.uuid()).max(500),
});

export async function createLecture(
  subjectId: string,
  input: z.infer<typeof createLectureSchema>,
): Promise<{ lectureId?: string; error?: string }> {
  try {
    const parsed = createLectureSchema.safeParse(input);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "بيانات غير صالحة" };
    }

    const { supabase, profile } = await assertTeacherSubject(subjectId);
    const d = parsed.data;

    if (d.visibility === "private" && d.sections.length === 0 && d.studentIds.length === 0) {
      return { error: "للمحاضرة الخاصة يجب اختيار شعبة واحدة أو طالب واحد على الأقل" };
    }

    const { data: lecture, error } = await supabase
      .from("lectures")
      .insert({
        subject_id: subjectId,
        teacher_id: profile.id,
        title: d.title,
        description: d.description || null,
        week: d.week,
        is_practical: d.is_practical,
        visibility: d.visibility,
        published: d.published,
      })
      .select("id")
      .single();

    if (error || !lecture) {
      return { error: error?.message ?? "تعذر إنشاء المحاضرة" };
    }

    if (d.visibility === "private") {
      const accessRows = [
        ...d.sections.map((section) => ({ lecture_id: lecture.id, section, student_id: null })),
        ...d.studentIds.map((student_id) => ({ lecture_id: lecture.id, section: null, student_id })),
      ];
      if (accessRows.length > 0) {
        const { error: accErr } = await supabase.from("lecture_access").insert(accessRows);
        if (accErr) return { error: accErr.message };
      }
    }

    revalidatePath(`/teacher/subjects/${subjectId}/lectures`);
    revalidatePath(`/student/subjects/${subjectId}`);
    return { lectureId: lecture.id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "حدث خطأ غير متوقع" };
  }
}

const fileMetaSchema = z.array(
  z.object({
    storage_path: z.string().min(5),
    file_name: z
      .string()
      .min(1)
      .max(255)
      .refine((name) => isAllowedLectureFileName(name), "نوع الملف غير مسموح به"),
    mime_type: z.string().nullable(),
    size_bytes: z.number().int().nonnegative().max(MAX_LECTURE_FILE_BYTES).nullable(),
  }),
);

export async function saveLectureFiles(
  subjectId: string,
  lectureId: string,
  files: z.infer<typeof fileMetaSchema>,
): Promise<{ error?: string }> {
  try {
    const parsed = fileMetaSchema.safeParse(files);
    if (!parsed.success) return { error: "بيانات الملفات غير صالحة" };

    const { supabase } = await assertTeacherSubject(subjectId);
    const rows = parsed.data.map((f) => ({
      lecture_id: lectureId,
      storage_path: f.storage_path,
      file_name: f.file_name,
      mime_type: f.mime_type,
      size_bytes: f.size_bytes,
    }));

    if (rows.length > 0) {
      const { error } = await supabase.from("lecture_files").insert(rows);
      if (error) return { error: error.message };

      const { data: lec } = await supabase
        .from("lectures")
        .select("title, visibility, published")
        .eq("id", lectureId)
        .eq("subject_id", subjectId)
        .maybeSingle();

      if (lec?.published) {
        const admin = createAdminClient();
        if (admin) {
          await notifyStudentsOfLecturePublish(admin, {
            subjectId,
            lectureId,
            lectureTitle: lec.title,
            visibility: lec.visibility as "public" | "private",
          });
        }
      }
    }

    revalidatePath(`/teacher/subjects/${subjectId}/lectures`);
    revalidatePath(`/student/subjects/${subjectId}`);
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر حفظ الملفات" };
  }
}

export async function toggleLecturePublished(subjectId: string, lectureId: string, published: boolean) {
  const { supabase } = await assertTeacherSubject(subjectId);
  const { data: lec } = await supabase
    .from("lectures")
    .update({ published })
    .eq("id", lectureId)
    .eq("subject_id", subjectId)
    .select("title, visibility")
    .maybeSingle();

  if (published && lec) {
    const admin = createAdminClient();
    if (admin) {
      await notifyStudentsOfLecturePublish(admin, {
        subjectId,
        lectureId,
        lectureTitle: lec.title,
        visibility: lec.visibility as "public" | "private",
      });
    }
  }
  revalidatePath(`/teacher/subjects/${subjectId}/lectures`);
  revalidatePath(`/student/subjects/${subjectId}`);
}

export async function updateLectureVisibility(
  subjectId: string,
  lectureId: string,
  visibility: "public" | "private",
  sections: string[],
  studentIds: string[],
): Promise<{ error?: string }> {
  try {
    if (visibility === "private" && sections.length === 0 && studentIds.length === 0) {
      return { error: "اختر شعبة أو طالباً واحداً على الأقل للمحاضرة الخاصة" };
    }
    const { supabase } = await assertTeacherSubject(subjectId);

    const { error } = await supabase
      .from("lectures")
      .update({ visibility })
      .eq("id", lectureId)
      .eq("subject_id", subjectId);
    if (error) return { error: error.message };

    await supabase.from("lecture_access").delete().eq("lecture_id", lectureId);

    if (visibility === "private") {
      const rows = [
        ...sections.map((section) => ({ lecture_id: lectureId, section, student_id: null })),
        ...studentIds.map((student_id) => ({ lecture_id: lectureId, section: null, student_id })),
      ];
      if (rows.length > 0) {
        const { error: accErr } = await supabase.from("lecture_access").insert(rows);
        if (accErr) return { error: accErr.message };
      }
    }

    revalidatePath(`/teacher/subjects/${subjectId}/lectures`);
    revalidatePath(`/student/subjects/${subjectId}`);
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر تحديث الصلاحية" };
  }
}

export async function deleteLecture(subjectId: string, lectureId: string) {
  const { supabase } = await assertTeacherSubject(subjectId);
  const { data: files } = await supabase
    .from("lecture_files")
    .select("storage_path")
    .eq("lecture_id", lectureId);

  const paths = (files ?? []).map((f) => f.storage_path).filter((p): p is string => !!p);
  if (paths.length > 0) {
    await supabase.storage.from("lectures").remove(paths);
  }

  await supabase.from("lectures").delete().eq("id", lectureId).eq("subject_id", subjectId);
  revalidatePath(`/teacher/subjects/${subjectId}/lectures`);
  revalidatePath(`/student/subjects/${subjectId}`);
}

export async function deleteLectureFile(subjectId: string, fileId: string, _storagePath: string | null) {
  void _storagePath;
  const { supabase } = await assertTeacherSubject(subjectId);

  // التحقق الصارم أن الملف تابع لمحاضرة ضمن هذه المادة تحديداً (منع ثغرة IDOR)
  const { data: fileRow } = await supabase
    .from("lecture_files")
    .select("id, storage_path, lecture:lectures!inner(subject_id)")
    .eq("id", fileId)
    .eq("lecture.subject_id", subjectId)
    .maybeSingle();

  if (!fileRow) return;

  if (fileRow.storage_path) {
    await supabase.storage.from("lectures").remove([fileRow.storage_path]);
  }
  await supabase.from("lecture_files").delete().eq("id", fileRow.id);
  revalidatePath(`/teacher/subjects/${subjectId}/lectures`);
  revalidatePath(`/student/subjects/${subjectId}`);
}

export async function getLectureFileUrl(storagePath: string): Promise<{ url?: string; error?: string }> {
  const { supabase, profile } = await requireUser("teacher");
  const subjectIdFromPath = storagePath.split("/")[0];
  if (!subjectIdFromPath) return { error: "مسار الملف غير صالح" };

  const { data: teaches } = await supabase
    .from("teacher_subjects")
    .select("subject_id")
    .eq("teacher_id", profile.id)
    .eq("subject_id", subjectIdFromPath)
    .maybeSingle();

  if (!teaches) return { error: "غير مصرح لك بالوصول إلى هذا الملف" };

  const { data, error } = await supabase.storage.from("lectures").createSignedUrl(storagePath, 600);
  if (error || !data?.signedUrl) return { error: "تعذر توليد رابط الملف" };
  return { url: data.signedUrl };
}
