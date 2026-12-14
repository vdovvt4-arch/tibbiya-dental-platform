"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUsers } from "@/lib/push-notifications";

export async function studentSendRepMessage(
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  const { profile, isDemo } = await requireUser("student");
  if (isDemo) return { ok: true };

  if (!profile.stage_id) return { error: "لم يتم تحديد مرحلتك الدراسية بعد" };

  const body = String(formData.get("body") ?? "").trim();
  const repId = String(formData.get("rep_id") ?? "").trim() || null;
  if (body.length < 1) return { error: "اكتب رسالتك أولاً" };

  const admin = createAdminClient();
  if (!admin) return { error: "تعذر الاتصال بالخادم" };

  const { error } = await admin.from("rep_messages").insert({
    stage_id: profile.stage_id,
    student_id: profile.id,
    rep_id: repId,
    sender_id: profile.id,
    body,
  });
  if (error) return { error: error.message };

  // إشعار ممثلي المرحلة بوجود رسالة جديدة
  const { data: reps } = await admin
    .from("profiles")
    .select("id")
    .eq("role", "student")
    .eq("stage_id", profile.stage_id)
    .eq("is_stage_rep", true);

  if (reps && reps.length > 0) {
    await admin.from("notifications").insert(
      reps.map((r) => ({
        user_id: r.id,
        title: `رسالة جديدة من ${profile.full_name ?? "طالب"}`,
        body: body.slice(0, 150),
        link: "/rep",
      })),
    );
    await sendPushToUsers(
      admin,
      reps.map((r) => r.id as string),
      {
        title: `💬 رسالة طالب: ${profile.full_name ?? "طالب"}`,
        body: body.slice(0, 140),
        url: "/rep",
        tag: "rep-msg",
        category: "announcements",
      },
    );
  }

  revalidatePath("/student/rep");
  revalidatePath("/rep");
  return { ok: true };
}
