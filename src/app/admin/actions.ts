"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const schema = z.object({
  teacher_id: z.uuid(),
  status: z.enum(["approved", "rejected"]),
});

export async function setTeacherStatus(formData: FormData) {
  const { supabase } = await requireUser("admin");
  const parsed = schema.safeParse({ teacher_id: formData.get("teacher_id"), status: formData.get("status") });
  if (!parsed.success) return;
  await supabase.rpc("set_teacher_status", { p_teacher: parsed.data.teacher_id, p_status: parsed.data.status });
  revalidatePath("/admin");
}
