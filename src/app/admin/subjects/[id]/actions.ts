"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyStudentsOfLecturePublish } from "@/lib/push-notifications";

export async function getAdminLectureFileUrl(
  storagePath: string,
): Promise<{ url?: string; error?: string }> {
  const { supabase } = await requireUser("admin");
  const { data, error } = await supabase.storage.from("lectures").createSignedUrl(storagePath, 600);
  if (error || !data?.signedUrl) {
    return { error: error?.message ?? "تعذر فتح الملف" };
  }
  return { url: data.signedUrl };
}

export async function adminToggleLecturePublish(subjectId: string, lectureId: string, published: boolean) {
  const { supabase } = await requireUser("admin");
  const { data: lec } = await supabase
    .from("lectures")
    .update({ published })
    .eq("id", lectureId)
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
  revalidatePath(`/admin/subjects/${subjectId}`);
  revalidatePath(`/student/subjects/${subjectId}`);
  revalidatePath("/");
}

export async function adminDeleteLectureItem(subjectId: string, lectureId: string) {
  const { supabase } = await requireUser("admin");
  const { data: files } = await supabase
    .from("lecture_files")
    .select("storage_path")
    .eq("lecture_id", lectureId);

  const paths = (files ?? []).map((f) => f.storage_path).filter((p): p is string => !!p);
  if (paths.length > 0) {
    await supabase.storage.from("lectures").remove(paths);
  }
  await supabase.from("lectures").delete().eq("id", lectureId);
  revalidatePath(`/admin/subjects/${subjectId}`);
  revalidatePath("/admin/subjects");
  revalidatePath(`/student/subjects/${subjectId}`);
  revalidatePath("/");
}
