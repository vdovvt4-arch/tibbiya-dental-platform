import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { demoLectures, demoSubjects } from "@/lib/demo";
import {
  POMODORO_PRESETS,
  answerStudentTutorQuestion,
  buildStudentBehaviorIntelligence,
  computeChallenges,
  loadStudentStudyState,
  saveStudentStudyState,
  type StudentBehaviorReport,
} from "@/lib/student-behavior-ai";
import { AI_SKILLS } from "@/lib/ai-skills-registry";

export const dynamic = "force-dynamic";

function buildDemoReport(): StudentBehaviorReport {
  const subs = demoSubjects.slice(0, 4);
  return {
    behaviorProfile: "متعلم تفاعلي نشط (معاينة) ✨",
    behaviorSummaryAr: "وضع المعاينة التجريبي: يقترح الذكاء البدء بمادة المعالجة السريرية قبل امتحانها القريب وتفعيل دورة بومودورو 25 دقيقة.",
    totalFocusMinutes: 50,
    todayFocusMinutes: 25,
    todayPomodoros: 1,
    pomodorosCompleted: 2,
    streakDays: 3,
    xp: 85,
    studiedCount: 2,
    totalLecturesCount: demoLectures.length,
    studiedLectureIds: demoLectures.slice(0, 2).map((l) => l.id),
    recommendations: subs.map((s, idx) => ({
      subjectId: s.id,
      subjectName: s.name,
      courseType: s.course_type ?? "theory",
      totalLectures: s.lectureCount,
      studiedLectures: idx === 0 ? 1 : 2,
      completionPct: idx === 0 ? 25 : 65,
      absences: idx === 0 ? 2 : 0,
      focusMinutes: idx === 0 ? 0 : 25,
      priorityScore: 68 - idx * 14,
      recommendedPomodoros: idx === 0 ? 2 : 1,
      nextAction: `شغّل مؤقت بومودورو (25 د) وراجع أهم ملزمة في ${s.name}`,
      nextLectureTitle: demoLectures.find((l) => l.subject_id === s.id)?.title ?? null,
      reasons: idx === 0 ? ["امتحان فصلي قريب خلال 3 أيام", "نسبة مذاكرتك 25%"] : ["مراجعة سريعة لتثبيت المفاهيم"],
    })),
    topPick: null,
    challenges: [
      {
        id: "ch_pomo_1",
        title: "شرارة التركيز (بومودورو)",
        desc: "أتمم جلسة بومودورو واحدة اليوم (25 دقيقة تركيز خالٍ من التشتت)",
        target: 1,
        progress: 1,
        xp: 30,
        badge: "مركز نشط",
        completed: true,
        claimed: false,
      },
      {
        id: "ch_pomo_3",
        title: "ماراثون الدراسة العميقة",
        desc: "أنجز 3 دورات بومودورو اليوم لتثبيت المواد الصعبة",
        target: 3,
        progress: 1,
        xp: 90,
        badge: "بطل التركيز",
        completed: false,
        claimed: false,
      },
    ],
    recentSessions: [
      { id: "demo-1", at: new Date().toISOString(), subjectId: subs[0]?.id ?? null, subjectName: subs[0]?.name ?? "مادة", minutes: 25, mode: "classic_25_5" },
    ],
    subjects: subs.map((s) => ({ id: s.id, name: s.name, courseType: s.course_type ?? "theory" })),
    skillsCount: AI_SKILLS.length,
  };
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`ai-study-get:${ip}`, { limit: 60, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json({ error: "طلبات كثيرة، انتظر قليلاً." }, { status: 429 });
  }

  const { supabase, user, profile, isDemo } = await getCurrentUser();
  if (!user || !profile) {
    return NextResponse.json({ error: "غير مسجل الدخول" }, { status: 401 });
  }

  if (isDemo) {
    const demo = buildDemoReport();
    demo.topPick = demo.recommendations[0] ?? null;
    return NextResponse.json({ report: demo, presets: POMODORO_PRESETS, isDemo: true });
  }

  const admin = createAdminClient();
  const report = await buildStudentBehaviorIntelligence({
    admin,
    supabase,
    userId: user.id,
    profile,
  });

  return NextResponse.json({ report, presets: POMODORO_PRESETS, isDemo: false });
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`ai-study-post:${ip}`, { limit: 45, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json({ error: "طلبات كثيرة، انتظر قليلاً." }, { status: 429 });
  }

  const { supabase, user, profile, isDemo } = await getCurrentUser();
  if (!user || !profile) {
    return NextResponse.json({ error: "غير مسجل الدخول" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    subjectId?: string | null;
    subjectName?: string | null;
    minutes?: number;
    mode?: string;
    lectureId?: string;
    challengeId?: string;
    question?: string;
  };

  if (isDemo) {
    if (body.action === "tutor_ask") {
      return NextResponse.json({
        tutor: {
          replyAr: "في الوضع التجريبي: سأشرح لك المفاهيم ونظام بومودورو وأقترح عليك أولوية المواد حسب غياباتك وملازمك.",
          matchedLectures: [],
          practiceMcq: null,
          activatedSkills: [{ id: "SK-223", nameAr: "المعلم الدراسي التفاعلي المخصّص للطالب", nameEn: "Personalized AI Study Tutor" }],
          xpEarned: 0,
        },
        isDemo: true,
      });
    }
    const demo = buildDemoReport();
    demo.topPick = demo.recommendations[0] ?? null;
    return NextResponse.json({ ok: true, report: demo, isDemo: true });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "خدمة الذكاء غير مهيأة" }, { status: 503 });
  }

  if (body.action === "complete_pomodoro") {
    const minutes = Math.min(Math.max(Number(body.minutes ?? 25) || 25, 5), 120);
    const subjectName = String(body.subjectName ?? "مذاكرة عامة").trim().slice(0, 120) || "مذاكرة عامة";
    const subjectId = body.subjectId ? String(body.subjectId).slice(0, 64) : null;
    const mode = String(body.mode ?? "classic_25_5").slice(0, 32);

    const state = await loadStudentStudyState(admin, user.id);
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

    if (state.lastStudyDay !== today) {
      state.streakDays = state.lastStudyDay === yesterday ? state.streakDays + 1 : 1;
      state.lastStudyDay = today;
    }

    state.pomodorosCompleted += 1;
    state.totalFocusMinutes += minutes;
    state.xp += 20;
    state.lastStudiedSubjectId = subjectId;
    state.pomodoroSessions.unshift({
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      subjectId,
      subjectName,
      minutes,
      mode,
    });

    await saveStudentStudyState(admin, user.id, state);
    const report = await buildStudentBehaviorIntelligence({ admin, supabase, userId: user.id, profile });
    return NextResponse.json({ ok: true, xpEarned: 20, report });
  }

  if (body.action === "toggle_studied") {
    const lectureId = String(body.lectureId ?? "").trim();
    if (!lectureId) {
      return NextResponse.json({ error: "معرّف المحاضرة مطلوب" }, { status: 400 });
    }
    const state = await loadStudentStudyState(admin, user.id);
    const exists = state.studiedLectureIds.includes(lectureId);
    if (exists) {
      state.studiedLectureIds = state.studiedLectureIds.filter((id) => id !== lectureId);
    } else {
      state.studiedLectureIds.unshift(lectureId);
      state.xp += 10;
    }
    await saveStudentStudyState(admin, user.id, state);
    const report = await buildStudentBehaviorIntelligence({ admin, supabase, userId: user.id, profile });
    return NextResponse.json({ ok: true, studied: !exists, report });
  }

  if (body.action === "claim_challenge") {
    const challengeId = String(body.challengeId ?? "").trim();
    const state = await loadStudentStudyState(admin, user.id);
    if (state.claimedChallenges.includes(challengeId)) {
      return NextResponse.json({ error: "تم استلام المكافأة مسبقاً" }, { status: 400 });
    }

    const today = new Date().toISOString().slice(0, 10);
    const todayPomos = state.pomodoroSessions.filter((s) => s.at.startsWith(today)).length;
    const { data: quizStat } = await admin
      .from("student_quiz_stats")
      .select("matches_played")
      .eq("student_id", user.id)
      .maybeSingle();

    const challenges = computeChallenges(state, todayPomos, Number(quizStat?.matches_played ?? 0));
    const found = challenges.find((c) => c.id === challengeId);
    if (!found || !found.completed) {
      return NextResponse.json({ error: "لم يكتمل التحدي بعد" }, { status: 400 });
    }

    state.claimedChallenges.push(challengeId);
    state.xp += found.xp;
    await saveStudentStudyState(admin, user.id, state);
    const report = await buildStudentBehaviorIntelligence({ admin, supabase, userId: user.id, profile });
    return NextResponse.json({ ok: true, xpEarned: found.xp, report });
  }

  if (body.action === "tutor_ask") {
    const question = String(body.question ?? "").trim();
    if (question.length < 2) {
      return NextResponse.json({ error: "اكتب سؤالك أولاً" }, { status: 400 });
    }
    const tutor = await answerStudentTutorQuestion({
      admin,
      supabase,
      userId: user.id,
      profile,
      question: question.slice(0, 400),
      subjectId: body.subjectId ?? null,
      subjectName: body.subjectName ?? null,
    });
    const report = await buildStudentBehaviorIntelligence({ admin, supabase, userId: user.id, profile });
    return NextResponse.json({ ok: true, tutor, report });
  }

  return NextResponse.json({ error: "إجراء غير مدعوم" }, { status: 400 });
}
