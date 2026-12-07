"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const addSchema = z.object({
  stage_id: z.coerce.number().int().min(1).max(5),
  subject_id: z.uuid(),
  section: z.string().trim().max(10).optional(),
  day_of_week: z.enum(["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس"]),
  time_slot: z.string().trim().min(2).max(50),
  room: z.string().trim().min(2).max(60),
  instructor_name: z.string().trim().max(80).optional(),
});

export async function adminAddScheduleSlot(formData: FormData) {
  const { supabase, profile } = await requireUser("admin");
  const parsed = addSchema.safeParse({
    stage_id: formData.get("stage_id"),
    subject_id: formData.get("subject_id"),
    section: formData.get("section") || undefined,
    day_of_week: formData.get("day_of_week"),
    time_slot: formData.get("time_slot"),
    room: formData.get("room"),
    instructor_name: formData.get("instructor_name") || undefined,
  });
  if (!parsed.success) return;

  const { data: sub } = await supabase
    .from("subjects")
    .select("name, course_type")
    .eq("id", parsed.data.subject_id)
    .single();

  if (!sub) return;

  await supabase.from("college_schedules").insert({
    stage_id: parsed.data.stage_id,
    subject_id: parsed.data.subject_id,
    subject_name: sub.name,
    course_type: sub.course_type ?? "theory",
    section: parsed.data.section || null,
    day_of_week: parsed.data.day_of_week,
    time_slot: parsed.data.time_slot,
    room: parsed.data.room,
    instructor_name: parsed.data.instructor_name || null,
    created_by: profile.id,
  });

  revalidatePath("/admin/schedule");
  revalidatePath("/student/schedule");
}

export async function adminDeleteScheduleSlot(formData: FormData) {
  const { supabase } = await requireUser("admin");
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await supabase.from("college_schedules").delete().eq("id", id);
  revalidatePath("/admin/schedule");
  revalidatePath("/student/schedule");
}

export async function adminAutoGenerateStageSchedule(formData: FormData) {
  const { supabase, profile } = await requireUser("admin");
  const stageId = Number(formData.get("stage_id") ?? 4);
  if (!Number.isInteger(stageId) || stageId < 1 || stageId > 5) return;

  const { data: subjects } = await supabase
    .from("subjects")
    .select("id, name, course_type")
    .eq("stage_id", stageId)
    .order("course_type", { ascending: false })
    .limit(10);

  if (!subjects || subjects.length === 0) return;

  const days = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس"] as const;
  const times = ["08:30 - 10:30", "10:45 - 12:45"];

  const rows = subjects.map((sub, i) => ({
    stage_id: stageId,
    subject_id: sub.id,
    subject_name: sub.name,
    course_type: sub.course_type ?? "theory",
    section: null,
    day_of_week: days[i % days.length],
    time_slot: times[Math.floor(i / days.length) % times.length],
    room: sub.course_type === "practical" ? `مختبر / عيادة ${(i % 3) + 1}` : `قاعة ${stageId}0${(i % 4) + 1}`,
    instructor_name: null,
    created_by: profile.id,
  }));

  await supabase.from("college_schedules").insert(rows);
  revalidatePath("/admin/schedule");
  revalidatePath("/student/schedule");
}
