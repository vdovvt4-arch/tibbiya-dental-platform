"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

const updateSchema = z.object({
  student_id: z.uuid(),
  stage_id: z.coerce.number().int().min(1).max(5),
  section: z.string().trim().max(10).optional(),
  account_status: z.enum(["active", "warned", "excused", "suspended"]),
  dean_note: z.string().trim().max(400).optional(),
});

export async function adminUpdateStudent(
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  const { supabase, isDemo } = await requireUser("admin");
  if (isDemo) return { ok: true };

  const parsed = updateSchema.safeParse({
    student_id: formData.get("student_id"),
    stage_id: formData.get("stage_id"),
    section: formData.get("section") || undefined,
    account_status: formData.get("account_status"),
    dean_note: formData.get("dean_note") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "بيانات غير صالحة" };
  }

  const { error } = await supabase.rpc("admin_update_student", {
    p_student: parsed.data.student_id,
    p_stage_id: parsed.data.stage_id,
    p_section: parsed.data.section ?? null,
    p_account_status: parsed.data.account_status,
    p_dean_note: parsed.data.dean_note ?? null,
  });

  if (error) return { error: error.message };

  revalidatePath("/admin/students");
  revalidatePath("/admin");
  revalidatePath("/student");
  return { ok: true };
}

const noticeSchema = z.object({
  student_id: z.uuid(),
  title: z.string().trim().min(2).max(150),
  body: z.string().trim().min(2).max(1000),
});

export async function adminSendStudentNotice(
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  const { supabase, isDemo } = await requireUser("admin");
  if (isDemo) return { ok: true };

  const parsed = noticeSchema.safeParse({
    student_id: formData.get("student_id"),
    title: formData.get("title"),
    body: formData.get("body"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "تأكد من كتابة العنوان والرسالة" };
  }

  const { error } = await supabase.rpc("admin_send_student_notice", {
    p_student: parsed.data.student_id,
    p_title: parsed.data.title,
    p_body: parsed.data.body,
  });

  if (error) return { error: error.message };
  revalidatePath("/admin/students");
  return { ok: true };
}

export async function adminToggleStageRep(
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  const { isDemo } = await requireUser("admin");
  if (isDemo) return { ok: true };

  const studentId = String(formData.get("student_id") ?? "").trim();
  const nextRep = String(formData.get("is_stage_rep") ?? "") === "true";
  if (!studentId) return { error: "معرّف الطالب مفقود" };

  const admin = createAdminClient();
  if (!admin) return { error: "تعذر الاتصال بصلاحية الخادم" };

  const { data: st, error: updErr } = await admin
    .from("profiles")
    .update({ is_stage_rep: nextRep })
    .eq("id", studentId)
    .eq("role", "student")
    .select("id, stage_id")
    .single();

  if (updErr) return { error: updErr.message };

  if (st && nextRep) {
    await admin.from("notifications").insert({
      user_id: st.id,
      title: "تم تعيينك ممثل مرحلة 🎖️",
      body: `اختارتك العمادة ممثلاً للمرحلة ${st.stage_id ?? ""}. يمكنك الآن نشر التبليغات والمحاضرات لمرحلتك ومراسلة الطلبة.`,
      link: "/rep",
    });
  }

  revalidatePath("/admin/students");
  revalidatePath("/admin");
  revalidatePath("/student");
  revalidatePath("/rep");
  return { ok: true };
}
