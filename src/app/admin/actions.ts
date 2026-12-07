"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const statusSchema = z.object({
  teacher_id: z.uuid(),
  status: z.enum(["approved", "rejected"]),
});

export async function setTeacherStatus(formData: FormData) {
  const { supabase } = await requireUser("admin");
  const parsed = statusSchema.safeParse({
    teacher_id: formData.get("teacher_id"),
    status: formData.get("status"),
  });
  if (!parsed.success) return;

  await supabase.rpc("set_teacher_status", {
    p_teacher: parsed.data.teacher_id,
    p_status: parsed.data.status,
  });
  revalidatePath("/admin");
}

export async function adminManageTeacher(formData: FormData) {
  const { supabase } = await requireUser("admin");
  const teacherId = String(formData.get("teacher_id") ?? "");
  const status = String(formData.get("status") ?? "approved") as "pending" | "approved" | "rejected";
  const academicTitle = String(formData.get("academic_title") ?? "").trim() || null;
  const subjectIds = formData.getAll("subject_ids").map(String).filter(Boolean);

  if (!teacherId) return;

  await supabase.rpc("admin_manage_teacher", {
    p_teacher: teacherId,
    p_status: status,
    p_academic_title: academicTitle,
    p_subject_ids: subjectIds,
  });

  revalidatePath("/admin");
  revalidatePath("/teacher");
  revalidatePath("/student");
}
