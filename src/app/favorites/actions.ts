"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";

export async function toggleFavorite(
  itemType: "subject" | "lecture",
  itemId: string,
): Promise<{ favorited?: boolean; error?: string }> {
  try {
    const { supabase, user, isDemo } = await requireUser();
    if (isDemo) return { favorited: true };

    const column = itemType === "subject" ? "subject_id" : "lecture_id";

    const { data: existing } = await supabase
      .from("favorites")
      .select("id")
      .eq("user_id", user.id)
      .eq("item_type", itemType)
      .eq(column, itemId)
      .maybeSingle();

    if (existing?.id) {
      const { error } = await supabase.from("favorites").delete().eq("id", existing.id);
      if (error) return { error: error.message };
      revalidatePath("/favorites");
      revalidatePath("/student");
      revalidatePath("/teacher");
      return { favorited: false };
    }

    const payload: {
      user_id: string;
      item_type: "subject" | "lecture";
      subject_id: string | null;
      lecture_id: string | null;
    } =
      itemType === "subject"
        ? { user_id: user.id, item_type: "subject", subject_id: itemId, lecture_id: null }
        : { user_id: user.id, item_type: "lecture", subject_id: null, lecture_id: itemId };

    const { error } = await supabase.from("favorites").insert(payload);
    if (error) return { error: error.message };

    revalidatePath("/favorites");
    revalidatePath("/student");
    revalidatePath("/teacher");
    return { favorited: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر تحديث المفضلة" };
  }
}

export async function removeFavorite(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const { supabase, isDemo } = await requireUser();
  if (isDemo) return;
  await supabase.from("favorites").delete().eq("id", id);
  revalidatePath("/favorites");
  revalidatePath("/student");
  revalidatePath("/teacher");
}
