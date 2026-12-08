"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { distributeAbsenceList, type AbsenceDistributionReport } from "@/lib/smart-absence-parser";

export async function adminUploadAbsenceListAction(
  formData: FormData,
): Promise<{ report?: AbsenceDistributionReport; error?: string }> {
  try {
    const { profile, isDemo } = await requireUser("admin");
    if (isDemo) return { error: "غير متاح في الوضع التجريبي" };

    const subjectId = String(formData.get("subject_id") ?? "").trim();
    const sessionTitle = String(formData.get("session_title") ?? "").trim();
    const sessionDate =
      String(formData.get("session_date") ?? "").trim() || new Date().toISOString().slice(0, 10);
    const file = formData.get("file") as File | null;

    if (!subjectId) return { error: "يرجى اختيار المادة" };
    if (!file || file.size === 0) return { error: "يرجى إرفاق ملف الغيابات" };
    if (file.size > 10 * 1024 * 1024) return { error: "حجم الملف يجب ألا يتجاوز 10MB" };

    const admin = createAdminClient();
    if (!admin) return { error: "تعذر الاتصال بالخادم" };

    const res = await distributeAbsenceList(admin, {
      subjectId,
      actorId: profile.id,
      sessionTitle: sessionTitle || "قائمة غيابات رسمية — العمادة",
      sessionDate,
      fileBuffer: await file.arrayBuffer(),
      fileName: file.name,
      mimeType: file.type,
    });

    if (res.report) {
      revalidatePath("/admin/absences");
      revalidatePath("/student/absences");
      revalidatePath(`/student/subjects/${subjectId}`);
      revalidatePath(`/teacher/subjects/${subjectId}/attendance`);
    }

    return res;
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر توزيع قائمة الغيابات" };
  }
}
