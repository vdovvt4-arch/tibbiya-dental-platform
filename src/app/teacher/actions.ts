"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const schema = z.object({
  stage_id: z.coerce.number().int().min(1).max(5),
  name: z.string().trim().min(2).max(120),
  course_type: z.enum(["theory", "practical"]).default("theory"),
});

export async function addSubject(formData: FormData) {
  const { supabase } = await requireUser("teacher");
  const parsed = schema.safeParse({
    stage_id: formData.get("stage_id"),
    name: formData.get("name"),
    course_type: formData.get("course_type") === "practical" ? "practical" : "theory",
  });
  if (!parsed.success) return;

  await supabase.rpc("teacher_add_subject", {
    p_stage_id: parsed.data.stage_id,
    p_name: parsed.data.name,
    p_course_type: parsed.data.course_type,
  });
  revalidatePath("/teacher");
  revalidatePath("/teacher/lectures");
  revalidatePath("/teacher/attendance");
  revalidatePath("/teacher/grades");
  revalidatePath("/teacher/students");
  revalidatePath("/admin");
}
