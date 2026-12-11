"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateAndStoreLectureQuestions } from "@/lib/smart-quiz-generator";

export async function teacherAddQuestionAction(formData: FormData) {
  const { profile, isDemo } = await requireUser();
  if (isDemo) return;

  if (profile.role !== "admin" && !(profile.role === "teacher" && profile.teacher_status === "approved")) {
    return;
  }

  const stageId = Number(formData.get("stage_id") ?? 2) || 2;
  const subjectName = String(formData.get("subject_name") ?? "").trim();
  const question = String(formData.get("question") ?? "").trim();
  const opt0 = String(formData.get("opt0") ?? "").trim();
  const opt1 = String(formData.get("opt1") ?? "").trim();
  const opt2 = String(formData.get("opt2") ?? "").trim();
  const opt3 = String(formData.get("opt3") ?? "").trim();
  const correctIndex = Number(formData.get("correct_index") ?? 0);
  const explanation = String(formData.get("explanation") ?? "").trim();

  if (!subjectName || !question || !opt0 || !opt1 || !opt2 || !opt3) return;

  const admin = createAdminClient();
  if (!admin) return;

  await admin.from("quiz_questions").insert({
    stage_id: stageId,
    subject_name: subjectName,
    question,
    options: [opt0, opt1, opt2, opt3],
    correct_index: Math.min(Math.max(correctIndex, 0), 3),
    explanation,
    difficulty: "medium",
    created_by: profile.id,
  });

  revalidatePath("/teacher/quizzes");
  revalidatePath("/student/quizzes");
}

export async function teacherDeleteQuestionAction(formData: FormData) {
  const { profile, isDemo } = await requireUser();
  if (isDemo) return;

  if (profile.role !== "admin" && !(profile.role === "teacher" && profile.teacher_status === "approved")) {
    return;
  }

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;

  const admin = createAdminClient();
  if (!admin) return;

  if (profile.role === "admin") {
    await admin.from("quiz_questions").delete().eq("id", id);
  } else {
    await admin.from("quiz_questions").delete().eq("id", id).eq("created_by", profile.id);
  }

  revalidatePath("/teacher/quizzes");
  revalidatePath("/student/quizzes");
}

export async function teacherGenerateFromLecturesAction(formData: FormData) {
  const { profile, isDemo } = await requireUser();
  if (isDemo) return;

  if (profile.role !== "admin" && !(profile.role === "teacher" && profile.teacher_status === "approved")) {
    return;
  }

  const stageId = Number(formData.get("stage_id") ?? 0) || null;
  const subjectName = String(formData.get("subject_name") ?? "all").trim() || "all";
  const maxQuestions = Number(formData.get("max_questions") ?? 8) || 8;

  const admin = createAdminClient();
  if (!admin) return;

  await generateAndStoreLectureQuestions(admin, {
    stageId,
    subjectName,
    createdBy: profile.id,
    maxQuestions,
  });

  revalidatePath("/teacher/quizzes");
  revalidatePath("/student/quizzes");
}
