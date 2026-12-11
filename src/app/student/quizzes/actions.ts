"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateAndStoreLectureQuestions } from "@/lib/smart-quiz-generator";
import { recordQuestionLearningSignal } from "@/lib/local-ai-engine";
import { shuffleArray } from "@/lib/quiz-randomizer";
import type { DuelAnswerRow, DuelRoom, QuizQuestion } from "./types";

function generateDuelCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function createDuelAction(input: {
  subjectName: string;
  questionCount: number;
  secondsPerQuestion: number;
}): Promise<{ duel?: DuelRoom; questions?: QuizQuestion[]; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "يرجى تسجيل الدخول أولاً" };

  const admin = createAdminClient();
  if (!admin) return { error: "الخدمة غير مفعلة حالياً (مفتاح الخادم مفقود)" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, stage_id")
    .eq("id", user.id)
    .single();

  const qCount = Math.min(Math.max(input.questionCount || 5, 3), 10);
  const seconds = Math.min(Math.max(input.secondsPerQuestion || 15, 8), 45);

  // سحب أسئلة ذكية عشوائية من الملازم المرفوعة للمرحلة/المادة قبل اختيار أسئلة التحدي
  await generateAndStoreLectureQuestions(admin, {
    subjectName: input.subjectName,
    stageId: profile?.stage_id ?? null,
    maxQuestions: 4,
  }).catch(() => null);

  let qQuery = admin
    .from("quiz_questions")
    .select("id, stage_id, subject_name, question, options, correct_index, explanation");

  if (input.subjectName && input.subjectName !== "all") {
    qQuery = qQuery.eq("subject_name", input.subjectName);
  }

  const { data: rawQs, error: qErr } = await qQuery;
  if (qErr) {
    return { error: "قاعدة بيانات التحديات غير مهيأة بعد — شغّل ملف التحديث SQL رقم 14" };
  }

  let pool = rawQs ?? [];
  if (pool.length < qCount && input.subjectName !== "all") {
    const { data: allQs } = await admin
      .from("quiz_questions")
      .select("id, stage_id, subject_name, question, options, correct_index, explanation");
    pool = allQs ?? pool;
  }

  if (pool.length === 0) {
    return { error: "لا توجد أسئلة متوفرة حالياً في بنك الأسئلة" };
  }

  const picked = shuffleArray(pool).slice(0, qCount);
  const questionIds = picked.map((q) => q.id as string);

  let createdDuel: DuelRoom | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = generateDuelCode();
    const { data: inserted, error: insErr } = await admin
      .from("quiz_duels")
      .insert({
        code,
        stage_id: profile?.stage_id ?? 2,
        subject_name: input.subjectName === "all" ? "شامل لكل المواد" : input.subjectName,
        host_id: user.id,
        status: "waiting",
        question_ids: questionIds,
        seconds_per_question: seconds,
      })
      .select("*")
      .single();

    if (!insErr && inserted) {
      createdDuel = inserted as unknown as DuelRoom;
      break;
    }
  }

  if (!createdDuel) return { error: "تعذر إنشاء غرفة التحدي، حاول مرة أخرى" };

  const questions: QuizQuestion[] = picked.map((q) => ({
    id: q.id,
    subject: q.subject_name,
    stage_id: q.stage_id,
    question: q.question,
    options: Array.isArray(q.options) ? q.options : [],
    correctIndex: q.correct_index,
    explanation: q.explanation ?? "",
  }));

  revalidatePath("/student/quizzes");
  return { duel: createdDuel, questions };
}

export async function joinDuelAction(input: {
  code?: string;
  duelId?: string;
}): Promise<{ duel?: DuelRoom; questions?: QuizQuestion[]; answers?: DuelAnswerRow[]; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "يرجى تسجيل الدخول أولاً" };

  const admin = createAdminClient();
  if (!admin) return { error: "الخدمة غير مفعلة حالياً" };

  let query = admin.from("quiz_duels").select("*");
  if (input.duelId) {
    query = query.eq("id", input.duelId);
  } else if (input.code) {
    query = query.eq("code", input.code.trim().toUpperCase());
  } else {
    return { error: "أدخل كود التحدي" };
  }

  const { data: duel, error } = await query.single();
  if (error || !duel) return { error: "لم يتم العثور على غرفة التحدي بهذا الكود" };
  if (duel.status === "cancelled") return { error: "تم إلغاء هذا التحدي" };
  if (duel.status === "finished") return { error: "انتهى هذا التحدي بالفعل" };

  if (duel.host_id === user.id) {
    return getDuelStateAction(duel.id);
  }

  if (duel.guest_id && duel.guest_id !== user.id) {
    return { error: "الغرفة ممتلئة بالفعل بطالبين" };
  }

  if (!duel.guest_id) {
    const { error: updErr } = await admin
      .from("quiz_duels")
      .update({
        guest_id: user.id,
        status: "active",
        started_at: new Date().toISOString(),
      })
      .eq("id", duel.id)
      .is("guest_id", null);

    if (updErr) return { error: "تعذر الانضمام للغرفة، ربما انضم طالب آخر للتو" };
  }

  revalidatePath("/student/quizzes");
  return getDuelStateAction(duel.id);
}

export async function getDuelStateAction(duelId: string): Promise<{
  duel?: DuelRoom;
  questions?: QuizQuestion[];
  answers?: DuelAnswerRow[];
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "غير مصرح" };

  const admin = createAdminClient();
  if (!admin) return { error: "الخدمة غير مفعلة" };

  const { data: duel, error } = await admin
    .from("quiz_duels")
    .select("*")
    .eq("id", duelId)
    .single();

  if (error || !duel) return { error: "التحدي غير موجود" };

  if (duel.status !== "waiting" && duel.host_id !== user.id && duel.guest_id !== user.id) {
    return { error: "غير مصرح لك بعرض بيانات هذا التحدي" };
  }

  const playerIds = [duel.host_id, duel.guest_id].filter(Boolean) as string[];
  const [{ data: profiles }, { data: stats }, { data: answers }, { data: qRows }] = await Promise.all([
    admin.from("profiles").select("id, full_name, stage_id, section").in("id", playerIds),
    admin.from("student_quiz_stats").select("student_id, trophies").in("student_id", playerIds),
    admin.from("quiz_duel_answers").select("*").eq("duel_id", duel.id).order("question_index"),
    admin
      .from("quiz_questions")
      .select("id, stage_id, subject_name, question, options, correct_index, explanation")
      .in("id", Array.isArray(duel.question_ids) ? duel.question_ids : []),
  ]);

  const trophyMap = new Map((stats ?? []).map((s) => [s.student_id, s.trophies as number]));
  const profileMap = new Map(
    (profiles ?? []).map((p) => [
      p.id,
      { ...p, trophies: trophyMap.get(p.id) ?? 0 },
    ]),
  );

  const qMap = new Map<string, QuizQuestion>(
    (qRows ?? []).map((q: {
      id: string;
      stage_id: number | null;
      subject_name: string;
      question: string;
      options: unknown;
      correct_index: number;
      explanation: string | null;
    }) => [
      q.id,
      {
        id: q.id,
        subject: q.subject_name,
        stage_id: q.stage_id,
        question: q.question,
        options: Array.isArray(q.options) ? (q.options as string[]) : [],
        correctIndex: q.correct_index,
        explanation: q.explanation ?? "",
      } satisfies QuizQuestion,
    ]),
  );

  const orderedQuestions = (Array.isArray(duel.question_ids) ? (duel.question_ids as string[]) : [])
    .map((id) => qMap.get(id))
    .filter((q): q is QuizQuestion => Boolean(q));

  const enriched: DuelRoom = {
    ...(duel as unknown as DuelRoom),
    host: profileMap.get(duel.host_id) ?? null,
    guest: duel.guest_id ? (profileMap.get(duel.guest_id) ?? null) : null,
  };

  return {
    duel: enriched,
    questions: orderedQuestions,
    answers: (answers ?? []) as DuelAnswerRow[],
  };
}

export async function submitDuelAnswerAction(input: {
  duelId: string;
  questionIndex: number;
  selectedIndex: number;
  responseMs: number;
}): Promise<{
  isCorrect?: boolean;
  pointsEarned?: number;
  duel?: DuelRoom;
  answers?: DuelAnswerRow[];
  error?: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "يرجى تسجيل الدخول" };

  const admin = createAdminClient();
  if (!admin) return { error: "الخدمة غير مفعلة" };

  const { data: duel } = await admin.from("quiz_duels").select("*").eq("id", input.duelId).single();
  if (!duel) return { error: "التحدي غير موجود" };
  if (duel.host_id !== user.id && duel.guest_id !== user.id) {
    return { error: "لست مشاركاً في هذا التحدي" };
  }

  const questionIds: string[] = Array.isArray(duel.question_ids) ? duel.question_ids : [];
  const qId = questionIds[input.questionIndex];
  if (!qId) return { error: "السؤال غير موجود" };

  const { data: q } = await admin
    .from("quiz_questions")
    .select("correct_index")
    .eq("id", qId)
    .single();
  if (!q) return { error: "تعذر التحقق من السؤال" };

  const maxMs = (duel.seconds_per_question ?? 15) * 1000;
  const clampedMs = Math.max(250, Math.min(input.responseMs, maxMs));
  const isCorrect = input.selectedIndex >= 0 && input.selectedIndex === q.correct_index;

  // 100 نقطة أساسية للإجابة الصحيحة + ما يصل إلى 100 نقطة إضافية لسرعة الاستجابة
  const speedBonus = isCorrect ? Math.round(Math.max(0, 1 - clampedMs / maxMs) * 100) : 0;
  const pointsEarned = isCorrect ? 100 + speedBonus : 0;

  await admin.from("quiz_duel_answers").upsert(
    {
      duel_id: duel.id,
      player_id: user.id,
      question_index: input.questionIndex,
      selected_index: input.selectedIndex,
      is_correct: isCorrect,
      response_ms: clampedMs,
      points_earned: pointsEarned,
    },
    { onConflict: "duel_id,player_id,question_index", ignoreDuplicates: true },
  );

  // إشارة تعلّم ذاتي صامتة لتحسين وزن وصعوبة السؤال بدون نت
  void recordQuestionLearningSignal(admin, qId, isCorrect, clampedMs);

  // إعادة احتساب مجاميع اللاعبين بدقة من جدول الإجابات
  const { data: allAnswers } = await admin
    .from("quiz_duel_answers")
    .select("*")
    .eq("duel_id", duel.id);

  const answers = (allAnswers ?? []) as DuelAnswerRow[];
  const totalQuestions = questionIds.length;

  const calcStats = (pid: string | null) => {
    if (!pid) return { score: 0, correct: 0, timeMs: 0, finished: false };
    const mine = answers.filter((a) => a.player_id === pid);
    return {
      score: mine.reduce((s, a) => s + a.points_earned, 0),
      correct: mine.filter((a) => a.is_correct).length,
      timeMs: mine.reduce((s, a) => s + a.response_ms, 0),
      finished: mine.length >= totalQuestions,
    };
  };

  const hostStats = calcStats(duel.host_id);
  const guestStats = calcStats(duel.guest_id);

  const bothFinished = Boolean(duel.guest_id) && hostStats.finished && guestStats.finished;

  let winnerId: string | null = duel.winner_id;
  let isDraw = Boolean(duel.is_draw);
  let nextStatus = duel.status;
  let trophiesAwarded = Boolean(duel.trophies_awarded);

  if (bothFinished && !duel.trophies_awarded) {
    nextStatus = "finished";
    if (hostStats.score > guestStats.score) {
      winnerId = duel.host_id;
      isDraw = false;
    } else if (guestStats.score > hostStats.score) {
      winnerId = duel.guest_id;
      isDraw = false;
    } else if (hostStats.timeMs < guestStats.timeMs) {
      winnerId = duel.host_id;
      isDraw = false;
    } else if (guestStats.timeMs < hostStats.timeMs) {
      winnerId = duel.guest_id;
      isDraw = false;
    } else {
      winnerId = null;
      isDraw = true;
    }
    trophiesAwarded = true;
  }

  let shouldAwardTrophies = false;
  if (bothFinished && !duel.trophies_awarded) {
    const { data: claimed } = await admin
      .from("quiz_duels")
      .update({
        host_score: hostStats.score,
        guest_score: guestStats.score,
        host_correct: hostStats.correct,
        guest_correct: guestStats.correct,
        host_time_ms: hostStats.timeMs,
        guest_time_ms: guestStats.timeMs,
        host_finished: hostStats.finished,
        guest_finished: guestStats.finished,
        status: nextStatus,
        winner_id: winnerId,
        is_draw: isDraw,
        trophies_awarded: true,
        finished_at: new Date().toISOString(),
      })
      .eq("id", duel.id)
      .eq("trophies_awarded", false)
      .select("id")
      .maybeSingle();

    shouldAwardTrophies = Boolean(claimed);
  } else {
    await admin
      .from("quiz_duels")
      .update({
        host_score: hostStats.score,
        guest_score: guestStats.score,
        host_correct: hostStats.correct,
        guest_correct: guestStats.correct,
        host_time_ms: hostStats.timeMs,
        guest_time_ms: guestStats.timeMs,
        host_finished: hostStats.finished,
        guest_finished: guestStats.finished,
        status: nextStatus,
      })
      .eq("id", duel.id);
  }

  // تحديث الكؤوس والإحصائيات مرة واحدة فقط بشكل ذري عند اكتمال التحدي
  if (shouldAwardTrophies && duel.guest_id) {
    await Promise.all([
      updatePlayerTrophyStats(admin, {
        playerId: duel.host_id,
        won: winnerId === duel.host_id,
        draw: isDraw,
        points: hostStats.score,
        avgMs: totalQuestions > 0 ? Math.round(hostStats.timeMs / totalQuestions) : 0,
      }),
      updatePlayerTrophyStats(admin, {
        playerId: duel.guest_id,
        won: winnerId === duel.guest_id,
        draw: isDraw,
        points: guestStats.score,
        avgMs: totalQuestions > 0 ? Math.round(guestStats.timeMs / totalQuestions) : 0,
      }),
    ]);
    revalidatePath("/student/quizzes");
  }

  const latest = await getDuelStateAction(duel.id);
  return {
    isCorrect,
    pointsEarned,
    duel: latest.duel,
    answers: latest.answers,
  };
}

async function updatePlayerTrophyStats(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  input: { playerId: string; won: boolean; draw: boolean; points: number; avgMs: number },
) {
  const { data: existing } = await admin
    .from("student_quiz_stats")
    .select("*")
    .eq("student_id", input.playerId)
    .maybeSingle();

  const prevPlayed = existing?.duels_played ?? 0;
  const prevAvg = existing?.avg_response_ms ?? 0;
  const nextPlayed = prevPlayed + 1;
  const nextAvg =
    prevPlayed === 0 ? input.avgMs : Math.round((prevAvg * prevPlayed + input.avgMs) / nextPlayed);
  const nextStreak = input.won ? (existing?.current_streak ?? 0) + 1 : 0;

  await admin.from("student_quiz_stats").upsert(
    {
      student_id: input.playerId,
      trophies: (existing?.trophies ?? 0) + (input.won ? 1 : 0),
      wins: (existing?.wins ?? 0) + (input.won ? 1 : 0),
      draws: (existing?.draws ?? 0) + (input.draw ? 1 : 0),
      losses: (existing?.losses ?? 0) + (!input.won && !input.draw ? 1 : 0),
      total_points: (existing?.total_points ?? 0) + input.points,
      duels_played: nextPlayed,
      current_streak: nextStreak,
      best_streak: Math.max(existing?.best_streak ?? 0, nextStreak),
      avg_response_ms: nextAvg,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "student_id" },
  );
}

export async function cancelDuelAction(duelId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "غير مصرح" };

  const admin = createAdminClient();
  if (!admin) return { error: "الخدمة غير مفعلة" };

  await admin
    .from("quiz_duels")
    .update({ status: "cancelled" })
    .eq("id", duelId)
    .eq("host_id", user.id)
    .eq("status", "waiting");

  revalidatePath("/student/quizzes");
  return { ok: true };
}

export async function generateStudentLectureQuestionsAction(
  subjectName: string,
): Promise<{ insertedCount: number; lecturesUsed: string[]; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { insertedCount: 0, lecturesUsed: [], error: "يرجى تسجيل الدخول أولاً" };

  const admin = createAdminClient();
  if (!admin) return { insertedCount: 0, lecturesUsed: [], error: "الخدمة غير مفعلة حالياً" };

  const { data: profile } = await supabase
    .from("profiles")
    .select("stage_id")
    .eq("id", user.id)
    .single();

  const report = await generateAndStoreLectureQuestions(admin, {
    subjectName,
    stageId: profile?.stage_id ?? null,
    maxQuestions: 6,
  });

  revalidatePath("/student/quizzes");
  return {
    insertedCount: report.insertedCount,
    lecturesUsed: report.lecturesUsed,
  };
}
