import "server-only";
import { createClient } from "@supabase/supabase-js";

/** عميل خادم بصلاحية الخدمة لعمليات المزامنة الداخلية الموثّقة */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

/**
 * يضمن تسجيل الطالب في جميع مواد مرحلته (بما فيها المواد المضافة حديثاً)
 * كي تعمل سياسات RLS وقراءة المحاضرات والملفات بشكل طبيعي تماماً.
 */
export async function ensureStudentStageEnrollments(
  studentId: string,
  stageSubjects: { id: string }[],
  existingSubjectIds: Set<string>,
) {
  const missing = stageSubjects.filter((s) => !existingSubjectIds.has(s.id));
  if (missing.length === 0) return false;

  const admin = createAdminClient();
  if (!admin) return false;

  const rows = missing.map((s) => ({ student_id: studentId, subject_id: s.id }));
  const { error } = await admin
    .from("enrollments")
    .upsert(rows, { onConflict: "student_id,subject_id", ignoreDuplicates: true });

  return !error;
}
