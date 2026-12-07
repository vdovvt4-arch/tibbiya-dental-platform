"use server";

import { requireUser } from "@/lib/auth";

export async function getStudentFileUrl(storagePath: string): Promise<{ url?: string; error?: string }> {
  const { supabase } = await requireUser("student");
  const { data, error } = await supabase.storage.from("lectures").createSignedUrl(storagePath, 600);
  if (error || !data?.signedUrl) {
    return { error: "تعذر توليد رابط الملف أو ليست لديك صلاحية الوصول" };
  }
  return { url: data.signedUrl };
}
