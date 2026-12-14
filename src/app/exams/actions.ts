"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendPushToUsers } from "@/lib/push-notifications";

export async function createStageExamAction(
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  const { profile, isDemo } = await requireUser();
  if (isDemo) return { ok: true };

  const isAllowed =
    profile.role === "admin" ||
    (profile.role === "teacher" && profile.teacher_status === "approved") ||
    (profile.role === "student" && Boolean(profile.is_stage_rep));

  if (!isAllowed) return { error: "غير مصرح بإضافة مواعيد الامتحانات" };

  const rawStage = Number(formData.get("stage_id") ?? profile.stage_id ?? 2);
  const stageId =
    profile.role === "student" && profile.is_stage_rep
      ? (profile.stage_id ?? rawStage)
      : rawStage;

  const subjectName = String(formData.get("subject_name") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const examType = String(formData.get("exam_type") ?? "quiz").trim();
  const examAtRaw = String(formData.get("exam_at") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim();

  if (!subjectName || title.length < 2 || !examAtRaw) {
    return { error: "يرجى إدخال المادة والعنوان وتاريخ الامتحان" };
  }

  const parsedExamTime = Date.parse(examAtRaw);
  if (Number.isNaN(parsedExamTime)) {
    return { error: "تاريخ ووقت الامتحان غير صالح" };
  }

  const admin = createAdminClient();
  if (!admin) return { error: "تعذر الاتصال بالخادم" };

  const { error } = await admin.from("stage_exams").insert({
    stage_id: stageId,
    subject_name: subjectName,
    title,
    exam_type: ["quiz", "midterm", "practical", "final"].includes(examType) ? examType : "quiz",
    exam_at: new Date(parsedExamTime).toISOString(),
    location,
    created_by: profile.id,
  });

  if (error) return { error: error.message };

  const { data: students } = await admin
    .from("profiles")
    .select("id")
    .eq("role", "student")
    .eq("stage_id", stageId);

  if (students && students.length > 0) {
    await admin.from("notifications").insert(
      students.map((st) => ({
        user_id: st.id,
        title: `موعد امتحان جديد: ${title}`,
        body: `${subjectName}${location ? ` · ${location}` : ""}`,
        link: "/student",
      })),
    );
    await sendPushToUsers(
      admin,
      students.map((st) => st.id as string),
      {
        title: `🗓️ موعد امتحان جديد: ${title}`,
        body: `${subjectName}${location ? ` · ${location}` : ""}`,
        url: "/student",
        tag: `exam-stage-${stageId}`,
        category: "announcements",
      },
    );
  }

  revalidatePath("/student");
  revalidatePath("/rep");
  revalidatePath("/teacher/quizzes");
  return { ok: true };
}

export async function deleteStageExamAction(formData: FormData) {
  const { profile, isDemo } = await requireUser();
  if (isDemo) return;

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;

  const admin = createAdminClient();
  if (!admin) return;

  if (profile.role === "admin") {
    await admin.from("stage_exams").delete().eq("id", id);
  } else {
    await admin.from("stage_exams").delete().eq("id", id).eq("created_by", profile.id);
  }

  revalidatePath("/student");
  revalidatePath("/rep");
  revalidatePath("/teacher/quizzes");
}
