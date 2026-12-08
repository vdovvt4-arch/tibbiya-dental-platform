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

/** تحديث وقت آخر نشاط دراسي للطالب لحساب عدد الطلاب الدارسين الآن */
export async function touchStudyPresence(userId: string) {
  const admin = createAdminClient();
  if (!admin) return;
  await admin
    .from("profiles")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("id", userId);
}

/** رفع صورة مرفقة بتبليغ العمادة أو ممثل المرحلة وإرجاع رابطها العام */
export async function uploadAnnouncementImage(
  file: File | null,
  prefix: "dean" | "rep",
): Promise<string | null> {
  if (!file || file.size <= 0) return null;
  if (!file.type.startsWith("image/")) return null;

  const admin = createAdminClient();
  if (!admin) return null;

  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${prefix}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error } = await admin.storage
    .from("announcements")
    .upload(path, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (error) return null;

  const { data } = admin.storage.from("announcements").getPublicUrl(path);
  return data.publicUrl ?? null;
}
