"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

async function assertTeaches(subjectId: string) {
  const ctx = await requireUser("teacher");
  if (ctx.isDemo) return ctx;

  const { data } = await ctx.supabase
    .from("teacher_subjects")
    .select("subject_id")
    .eq("teacher_id", ctx.profile.id)
    .eq("subject_id", subjectId)
    .maybeSingle();

  if (!data) throw new Error("غير مصرح لك بتخصيص طلاب هذه المادة");
  return ctx;
}

const noteSchema = z.object({
  subject_id: z.uuid(),
  student_id: z.uuid(),
  badge: z.enum(["star", "clinical", "attention", "research", ""]).optional(),
  bonus_points: z.coerce.number().min(0).max(50).default(0),
  note: z.string().trim().max(1000).optional(),
  visible_to_student: z.boolean(),
});

export async function saveDoctorStudentNote(
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  try {
    const parsed = noteSchema.safeParse({
      subject_id: formData.get("subject_id"),
      student_id: formData.get("student_id"),
      badge: formData.get("badge") || "",
      bonus_points: formData.get("bonus_points") || 0,
      note: formData.get("note") || undefined,
      visible_to_student: formData.get("visible_to_student") === "on",
    });
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "بيانات غير صالحة" };
    }

    const { supabase, profile, isDemo } = await assertTeaches(parsed.data.subject_id);
    if (isDemo) return { ok: true };

    const { error } = await supabase.from("teacher_student_notes").upsert(
      {
        subject_id: parsed.data.subject_id,
        teacher_id: profile.id,
        student_id: parsed.data.student_id,
        badge: parsed.data.badge || null,
        bonus_points: parsed.data.bonus_points,
        note: parsed.data.note || null,
        visible_to_student: parsed.data.visible_to_student,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "subject_id,teacher_id,student_id" },
    );

    if (error) return { error: error.message };

    revalidatePath("/teacher/students");
    revalidatePath("/student");
    revalidatePath(`/student/subjects/${parsed.data.subject_id}`);
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر حفظ التخصيص" };
  }
}

export async function excuseStudentSession(
  subjectId: string,
  sessionId: string,
  studentId: string,
): Promise<{ ok?: boolean; error?: string }> {
  try {
    const { supabase, profile, isDemo } = await assertTeaches(subjectId);
    if (isDemo) return { ok: true };

    const { error } = await supabase.from("attendance_records").upsert(
      {
        session_id: sessionId,
        student_id: studentId,
        status: "excused",
        method: "manual",
        recorded_by: profile.id,
        recorded_at: new Date().toISOString(),
      },
      { onConflict: "session_id,student_id" },
    );
    if (error) return { error: error.message };

    revalidatePath("/teacher/students");
    revalidatePath(`/teacher/subjects/${subjectId}/attendance`);
    revalidatePath(`/student/subjects/${subjectId}`);
    revalidatePath("/student/absences");
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر تحديث حالة الغياب" };
  }
}

const taskSchema = z.object({
  subject_id: z.uuid(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(1000).optional(),
  target_mode: z.enum(["all", "section", "student"]),
  target_section: z.string().trim().max(10).optional(),
  target_student_id: z.string().optional(),
  due_date: z.string().optional(),
  max_points: z.coerce.number().min(1).max(100).optional(),
});

export async function createDoctorTask(
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  try {
    const parsed = taskSchema.safeParse({
      subject_id: formData.get("subject_id"),
      title: formData.get("title"),
      description: formData.get("description") || undefined,
      target_mode: formData.get("target_mode") || "all",
      target_section: formData.get("target_section") || undefined,
      target_student_id: formData.get("target_student_id") || undefined,
      due_date: formData.get("due_date") || undefined,
      max_points: formData.get("max_points") || 10,
    });
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "تحقق من حقول التكليف" };
    }

    const d = parsed.data;
    const { supabase, profile, isDemo } = await assertTeaches(d.subject_id);
    if (isDemo) return { ok: true };

    const targetSection = d.target_mode === "section" ? d.target_section || null : null;
    const targetStudentId =
      d.target_mode === "student" && d.target_student_id ? d.target_student_id : null;

    const { error } = await supabase.from("doctor_tasks").insert({
      subject_id: d.subject_id,
      teacher_id: profile.id,
      title: d.title,
      description: d.description || null,
      target_section: targetSection,
      target_student_id: targetStudentId,
      due_date: d.due_date || null,
      max_points: d.max_points ?? 10,
    });

    if (error) return { error: error.message };

    revalidatePath("/teacher/students");
    revalidatePath("/student");
    revalidatePath(`/student/subjects/${d.subject_id}`);
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر إنشاء التكليف" };
  }
}

export async function updateTaskStatus(
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  try {
    const subjectId = String(formData.get("subject_id") ?? "");
    const taskId = String(formData.get("task_id") ?? "");
    const studentId = String(formData.get("student_id") ?? "");
    const status = String(formData.get("status") ?? "pending") as
      | "pending"
      | "completed"
      | "needs_revision"
      | "excused";
    const feedback = String(formData.get("feedback") ?? "").trim() || null;

    const { supabase, isDemo } = await assertTeaches(subjectId);
    if (isDemo) return { ok: true };

    const { error } = await supabase.from("doctor_task_statuses").upsert(
      {
        task_id: taskId,
        student_id: studentId,
        status,
        feedback,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "task_id,student_id" },
    );

    if (error) return { error: error.message };
    revalidatePath("/teacher/students");
    revalidatePath(`/student/subjects/${subjectId}`);
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر تحديث حالة التكليف" };
  }
}

export async function deleteDoctorTask(subjectId: string, taskId: string) {
  const { supabase, isDemo } = await assertTeaches(subjectId);
  if (isDemo) return;
  await supabase.from("doctor_tasks").delete().eq("id", taskId);
  revalidatePath("/teacher/students");
  revalidatePath("/student");
  revalidatePath(`/student/subjects/${subjectId}`);
}

/** إخراج طالب من مادة الدكتور مع إشعاره */
export async function teacherRemoveStudentFromSubject(
  subjectId: string,
  studentId: string,
): Promise<{ ok?: boolean; error?: string }> {
  try {
    const { isDemo } = await assertTeaches(subjectId);
    if (isDemo) return { ok: true };

    const admin = createAdminClient();
    if (!admin) return { error: "تعذر الاتصال بصلاحية الخادم" };

    const { data: sub } = await admin.from("subjects").select("name").eq("id", subjectId).single();

    await admin
      .from("enrollments")
      .delete()
      .eq("subject_id", subjectId)
      .eq("student_id", studentId);

    await admin.from("notifications").insert({
      user_id: studentId,
      title: `إجراء إداري في مادة ${sub?.name ?? "المادة"}`,
      body: "تم إخراجك من هذه المادة من قِبل دكتور المادة.",
      link: "/student",
    });

    revalidatePath("/teacher/students");
    revalidatePath(`/teacher/subjects/${subjectId}/attendance`);
    revalidatePath(`/teacher/subjects/${subjectId}/grades`);
    revalidatePath("/student");
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر إخراج الطالب من المادة" };
  }
}

/** طرد وحذف حساب طالب نهائياً من المنصة (من قبل دكتور المادة) */
export async function teacherExpelStudentFromPlatform(
  subjectId: string,
  studentId: string,
): Promise<{ ok?: boolean; error?: string }> {
  try {
    const { isDemo } = await assertTeaches(subjectId);
    if (isDemo) return { ok: true };

    const admin = createAdminClient();
    if (!admin) return { error: "تعذر الاتصال بصلاحية الخادم" };

    const { data: target } = await admin
      .from("profiles")
      .select("id, role")
      .eq("id", studentId)
      .maybeSingle();

    if (!target || target.role !== "student") {
      return { error: "لا يمكن حذف هذا الحساب" };
    }

    const { error } = await admin.auth.admin.deleteUser(studentId);
    if (error) return { error: error.message };

    revalidatePath("/teacher/students");
    revalidatePath("/admin/students");
    revalidatePath("/admin");
    return { ok: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر طرد الطالب من المنصة" };
  }
}
