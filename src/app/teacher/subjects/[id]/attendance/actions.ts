"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAbsenceThresholds } from "@/lib/absence";
import { notifyStudentsOfAttendanceAndWarnings } from "@/lib/push-notifications";
import { distributeAbsenceList, type AbsenceDistributionReport } from "@/lib/smart-absence-parser";
import type { AttendanceStatus } from "@/lib/types";

async function assertTeacherSubject(subjectId: string) {
  const ctx = await requireUser("teacher");
  const { data } = await ctx.supabase
    .from("teacher_subjects")
    .select("subject_id")
    .eq("teacher_id", ctx.profile.id)
    .eq("subject_id", subjectId)
    .maybeSingle();

  if (!data) throw new Error("غير مصرح لك بإدارة هذه المادة");
  return ctx;
}

const sessionSchema = z.object({
  title: z.string().trim().min(2, "عنوان الجلسة قصير").max(160),
  session_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  is_practical: z.boolean(),
  section: z.string().trim().max(5).nullable(),
});

export async function createAttendanceSession(
  subjectId: string,
  input: z.infer<typeof sessionSchema>,
): Promise<{ sessionId?: string; error?: string }> {
  try {
    const parsed = sessionSchema.safeParse(input);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "بيانات الجلسة غير صالحة" };
    }
    const { supabase, profile } = await assertTeacherSubject(subjectId);

    // مهم جداً: تحديد الأعمدة صراحة وعدم استخدام select("*") بسبب حماية عمود qr_secret
    const { data, error } = await supabase
      .from("attendance_sessions")
      .insert({
        subject_id: subjectId,
        teacher_id: profile.id,
        title: parsed.data.title,
        session_date: parsed.data.session_date,
        is_practical: parsed.data.is_practical,
        section: parsed.data.section || null,
        is_open: true,
      })
      .select("id")
      .single();

    if (error || !data) return { error: error?.message ?? "تعذر فتح جلسة الحضور" };

    revalidatePath(`/teacher/subjects/${subjectId}/attendance`);
    revalidatePath(`/teacher/attendance`);
    revalidatePath(`/student/attendance`);
    return { sessionId: data.id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "خطأ غير متوقع" };
  }
}

export async function toggleSessionOpen(subjectId: string, sessionId: string, isOpen: boolean) {
  const { supabase } = await assertTeacherSubject(subjectId);
  await supabase
    .from("attendance_sessions")
    .update({
      is_open: isOpen,
      closed_at: isOpen ? null : new Date().toISOString(),
    })
    .eq("id", sessionId)
    .eq("subject_id", subjectId);

  revalidatePath(`/teacher/subjects/${subjectId}/attendance`);
  revalidatePath(`/teacher/attendance`);
  revalidatePath(`/student/attendance`);
}

export async function deleteAttendanceSession(subjectId: string, sessionId: string) {
  const { supabase } = await assertTeacherSubject(subjectId);
  await supabase
    .from("attendance_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("subject_id", subjectId);

  revalidatePath(`/teacher/subjects/${subjectId}/attendance`);
  revalidatePath(`/teacher/attendance`);
}

const recordsSchema = z.array(
  z.object({
    student_id: z.uuid(),
    status: z.enum(["present", "absent", "excused", "late"]),
  }),
);

export async function saveAttendanceRecords(
  subjectId: string,
  sessionId: string,
  records: { student_id: string; status: AttendanceStatus }[],
): Promise<{ error?: string }> {
  try {
    const parsed = recordsSchema.safeParse(records);
    if (!parsed.success) return { error: "بيانات الحضور غير صالحة" };

    const { supabase, profile } = await assertTeacherSubject(subjectId);
    if (parsed.data.length === 0) return {};

    const now = new Date().toISOString();
    const rows = parsed.data.map((r) => ({
      session_id: sessionId,
      student_id: r.student_id,
      status: r.status,
      method: "manual" as const,
      recorded_by: profile.id,
      recorded_at: now,
    }));

    const { error } = await supabase
      .from("attendance_records")
      .upsert(rows, { onConflict: "session_id,student_id" });

    if (error) return { error: error.message };

    const absentList = parsed.data.filter((r) => r.status === "absent");
    if (absentList.length > 0) {
      const admin = createAdminClient();
      if (admin) {
        const [{ data: ses }, thresholds] = await Promise.all([
          admin.from("attendance_sessions").select("title").eq("id", sessionId).maybeSingle(),
          getAbsenceThresholds(admin),
        ]);
        await notifyStudentsOfAttendanceAndWarnings(admin, {
          subjectId,
          sessionTitle: ses?.title ?? "جلسة حضور",
          thresholds,
          records: absentList.map((r) => ({ studentId: r.student_id, status: r.status })),
        });
      }
    }

    revalidatePath(`/teacher/subjects/${subjectId}/attendance`);
    revalidatePath(`/student/subjects/${subjectId}`);
    revalidatePath(`/student/absences`);
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر حفظ سجل الحضور" };
  }
}

/** تحضير الطالب فوراً بمسح باركود الهوية الجامعية */
export async function markAttendanceByUniversityId(
  subjectId: string,
  sessionId: string,
  universityId: string,
): Promise<{ ok?: boolean; studentId?: string; studentName?: string | null; universityId?: string; error?: string }> {
  try {
    const cleanId = universityId.trim();
    if (!cleanId) return { error: "أدخل رقم الهوية الجامعية" };

    const { profile } = await assertTeacherSubject(subjectId);
    const admin = createAdminClient();
    if (!admin) return { error: "تعذر الاتصال بالخادم" };

    const { data: student } = await admin
      .from("profiles")
      .select("id, full_name, university_id, stage_id")
      .eq("role", "student")
      .eq("university_id", cleanId)
      .maybeSingle();

    if (!student) {
      return { error: `لم يتم العثور على طالب برقم الهوية ${cleanId}` };
    }

    const { error: upErr } = await admin.from("attendance_records").upsert(
      {
        session_id: sessionId,
        student_id: student.id,
        status: "present",
        method: "manual",
        recorded_by: profile.id,
        recorded_at: new Date().toISOString(),
      },
      { onConflict: "session_id,student_id" },
    );

    if (upErr) return { error: upErr.message };

    revalidatePath(`/teacher/subjects/${subjectId}/attendance`);
    revalidatePath(`/student/subjects/${subjectId}`);
    revalidatePath(`/student/absences`);

    return {
      ok: true,
      studentId: student.id,
      studentName: student.full_name,
      universityId: student.university_id ?? cleanId,
    };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر تسجيل الحضور بالهوية" };
  }
}

export async function teacherUploadAbsenceListAction(
  subjectId: string,
  formData: FormData,
): Promise<{ report?: AbsenceDistributionReport; error?: string }> {
  try {
    const { profile } = await assertTeacherSubject(subjectId);
    const admin = createAdminClient();
    if (!admin) return { error: "تعذر الاتصال بالخادم" };

    const file = formData.get("file") as File | null;
    if (!file || file.size === 0) return { error: "يرجى إرفاق ملف الغيابات" };
    if (file.size > 10 * 1024 * 1024) return { error: "حجم الملف يجب ألا يتجاوز 10MB" };

    const sessionTitle = String(formData.get("session_title") ?? "").trim();
    const sessionDate =
      String(formData.get("session_date") ?? "").trim() || new Date().toISOString().slice(0, 10);

    const res = await distributeAbsenceList(admin, {
      subjectId,
      actorId: profile.id,
      sessionTitle,
      sessionDate,
      fileBuffer: await file.arrayBuffer(),
      fileName: file.name,
      mimeType: file.type,
    });

    if (res.report) {
      revalidatePath(`/teacher/subjects/${subjectId}/attendance`);
      revalidatePath(`/teacher/attendance`);
      revalidatePath(`/student/absences`);
      revalidatePath(`/student/subjects/${subjectId}`);
    }

    return res;
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر معالجة ملف الغيابات" };
  }
}
