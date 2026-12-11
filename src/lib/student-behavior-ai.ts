import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AI_SKILLS, analyzeQueryWithSkills, type AiSkillDefinition } from "@/lib/ai-skills-registry";
import {
  getLocalAiMemory,
  lookupAndLearnLiveMedicalConcept,
  saveLocalAiMemory,
  type LearnedWebConcept,
} from "@/lib/local-ai-engine";
import { normalizeArabicName } from "@/lib/text-utils";
import type { Profile } from "@/lib/types";

export interface PomodoroPreset {
  id: string;
  labelAr: string;
  focusMin: number;
  breakMin: number;
  longBreakMin: number;
}

export const POMODORO_PRESETS: PomodoroPreset[] = [
  { id: "classic_25_5", labelAr: "بومودورو الكلاسيكي (25 + 5)", focusMin: 25, breakMin: 5, longBreakMin: 15 },
  { id: "deep_45_10", labelAr: "جلسة تركيز عميقة (45 + 10)", focusMin: 45, breakMin: 10, longBreakMin: 20 },
  { id: "sprint_15_3", labelAr: "مراجعة سريعة (15 + 3)", focusMin: 15, breakMin: 3, longBreakMin: 10 },
];

export interface PomodoroSessionLog {
  id: string;
  at: string;
  subjectId: string | null;
  subjectName: string;
  minutes: number;
  mode: string;
}

export interface StudentStudyState {
  studiedLectureIds: string[];
  pomodoroSessions: PomodoroSessionLog[];
  totalFocusMinutes: number;
  pomodorosCompleted: number;
  tutorQuestionsAsked: number;
  xp: number;
  claimedChallenges: string[];
  streakDays: number;
  lastStudyDay: string | null;
  lastStudiedSubjectId: string | null;
}

export interface SubjectRecommendation {
  subjectId: string;
  subjectName: string;
  courseType: "theory" | "practical";
  totalLectures: number;
  studiedLectures: number;
  completionPct: number;
  absences: number;
  focusMinutes: number;
  priorityScore: number;
  recommendedPomodoros: number;
  nextAction: string;
  nextLectureTitle: string | null;
  reasons: string[];
}

export interface StudyChallengeItem {
  id: string;
  title: string;
  desc: string;
  target: number;
  progress: number;
  xp: number;
  badge: string;
  completed: boolean;
  claimed: boolean;
}

export interface StudentBehaviorReport {
  behaviorProfile: string;
  behaviorSummaryAr: string;
  totalFocusMinutes: number;
  todayFocusMinutes: number;
  todayPomodoros: number;
  pomodorosCompleted: number;
  streakDays: number;
  xp: number;
  studiedCount: number;
  totalLecturesCount: number;
  studiedLectureIds: string[];
  recommendations: SubjectRecommendation[];
  topPick: SubjectRecommendation | null;
  challenges: StudyChallengeItem[];
  recentSessions: PomodoroSessionLog[];
  subjects: { id: string; name: string; courseType: "theory" | "practical" }[];
  skillsCount: number;
}

export interface TutorPracticeMcq {
  id: string;
  subjectName: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string | null;
}

export interface TutorResponsePayload {
  replyAr: string;
  matchedLectures: { id: string; title: string; subjectId: string; subjectName: string }[];
  practiceMcq: TutorPracticeMcq | null;
  activatedSkills: { id: string; nameAr: string; nameEn: string }[];
  xpEarned: number;
}

function defaultStudyState(): StudentStudyState {
  return {
    studiedLectureIds: [],
    pomodoroSessions: [],
    totalFocusMinutes: 0,
    pomodorosCompleted: 0,
    tutorQuestionsAsked: 0,
    xp: 0,
    claimedChallenges: [],
    streakDays: 0,
    lastStudyDay: null,
    lastStudiedSubjectId: null,
  };
}

function studyKey(userId: string): string {
  return `student_study:${userId}`;
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function loadStudentStudyState(admin: SupabaseClient | null, userId: string): Promise<StudentStudyState> {
  if (!admin) return defaultStudyState();
  try {
    const { data } = await admin
      .from("app_settings")
      .select("value")
      .eq("key", studyKey(userId))
      .maybeSingle();

    const base = defaultStudyState();
    const raw = (data?.value ?? null) as Partial<StudentStudyState> | null;
    if (!raw || typeof raw !== "object") return base;

    return {
      ...base,
      ...raw,
      studiedLectureIds: Array.isArray(raw.studiedLectureIds) ? raw.studiedLectureIds.slice(0, 400) : [],
      pomodoroSessions: Array.isArray(raw.pomodoroSessions) ? raw.pomodoroSessions.slice(0, 60) : [],
      claimedChallenges: Array.isArray(raw.claimedChallenges) ? raw.claimedChallenges.slice(0, 40) : [],
    };
  } catch {
    return defaultStudyState();
  }
}

export async function saveStudentStudyState(
  admin: SupabaseClient | null,
  userId: string,
  state: StudentStudyState,
): Promise<void> {
  if (!admin) return;
  try {
    const trimmed: StudentStudyState = {
      ...state,
      studiedLectureIds: Array.from(new Set(state.studiedLectureIds)).slice(0, 400),
      pomodoroSessions: state.pomodoroSessions.slice(0, 60),
      claimedChallenges: Array.from(new Set(state.claimedChallenges)).slice(0, 40),
    };
    await admin.from("app_settings").upsert({
      key: studyKey(userId),
      value: trimmed,
    });
  } catch {
    // non-fatal
  }
}

export function computeChallenges(
  state: StudentStudyState,
  todayPomodoros: number,
  quizTotalPlayed: number,
): StudyChallengeItem[] {
  const claimedSet = new Set(state.claimedChallenges);
  const defs = [
    {
      id: "ch_pomo_1",
      title: "شرارة التركيز (بومودورو)",
      desc: "أتمم جلسة بومودورو واحدة اليوم (25 دقيقة تركيز خالٍ من التشتت)",
      target: 1,
      progress: todayPomodoros,
      xp: 30,
      badge: "مركز نشط",
    },
    {
      id: "ch_pomo_3",
      title: "ماراثون الدراسة العميقة",
      desc: "أنجز 3 دورات بومودورو اليوم لتثبيت المواد الصعبة",
      target: 3,
      progress: todayPomodoros,
      xp: 90,
      badge: "بطل التركيز",
    },
    {
      id: "ch_lec_3",
      title: "منجز الملازم",
      desc: "ادرس وأكمل 3 محاضرات وعلّمها كمُذاكَرة في المنصة",
      target: 3,
      progress: state.studiedLectureIds.length,
      xp: 55,
      badge: "قارئ مثابر",
    },
    {
      id: "ch_tutor_3",
      title: "حوار المعلم الذكي",
      desc: "استعن بالمعلم الذكي لفهم 3 مفاهيم أو أمراض سنية",
      target: 3,
      progress: state.tutorQuestionsAsked,
      xp: 45,
      badge: "باحث علمي",
    },
    {
      id: "ch_quiz_5",
      title: "فارس بنك الأسئلة",
      desc: "أجب على أسئلة تحدّي أو بنك الأسئلة (5 مباريات/أسئلة)",
      target: 5,
      progress: quizTotalPlayed,
      xp: 75,
      badge: "متحدّي الدفعة",
    },
  ];

  return defs.map((d) => ({
    ...d,
    progress: Math.min(d.progress, d.target),
    completed: d.progress >= d.target,
    claimed: claimedSet.has(d.id),
  }));
}

export async function buildStudentBehaviorIntelligence(opts: {
  admin: SupabaseClient | null;
  supabase: SupabaseClient;
  userId: string;
  profile: Profile;
}): Promise<StudentBehaviorReport> {
  const { admin, supabase, userId, profile } = opts;
  const stageId = profile.stage_id ?? 2;
  const client = admin ?? supabase;

  const [studyState, subjectsRes, absencesRes, examsRes, quizStatRes] = await Promise.all([
    loadStudentStudyState(admin, userId),
    client
      .from("subjects")
      .select("id, name, course_type, stage_id")
      .eq("stage_id", stageId)
      .order("course_type")
      .order("name"),
    client
      .from("attendance_records")
      .select("status, attendance_sessions(subject_id)")
      .eq("student_id", userId)
      .eq("status", "absent"),
    client
      .from("stage_exams")
      .select("id, subject_name, title, exam_at")
      .eq("stage_id", stageId)
      .gte("exam_at", new Date(Date.now() - 86_400_000).toISOString())
      .order("exam_at", { ascending: true })
      .limit(12),
    client
      .from("student_quiz_stats")
      .select("matches_played, matches_won, total_score, streak")
      .eq("student_id", userId)
      .maybeSingle(),
  ]);

  const subjects = (subjectsRes.data ?? []) as {
    id: string;
    name: string;
    course_type: "theory" | "practical" | null;
  }[];

  const subjectIds = subjects.map((s) => s.id);
  const { data: lectureRows } = subjectIds.length > 0
    ? await client
        .from("lectures")
        .select("id, subject_id, title, week")
        .in("subject_id", subjectIds)
        .eq("published", true)
        .order("week", { ascending: true })
    : { data: [] as { id: string; subject_id: string; title: string; week: number | null }[] };

  const lectures = lectureRows ?? [];
  const studiedSet = new Set(studyState.studiedLectureIds);

  const absBySubject = new Map<string, number>();
  for (const row of (absencesRes.data ?? []) as unknown as {
    attendance_sessions: { subject_id: string } | null;
  }[]) {
    const sid = row.attendance_sessions?.subject_id;
    if (sid) absBySubject.set(sid, (absBySubject.get(sid) ?? 0) + 1);
  }

  const today = todayIsoDate();
  let todayFocusMinutes = 0;
  let todayPomodoros = 0;
  const focusBySubject = new Map<string, number>();
  for (const s of studyState.pomodoroSessions) {
    if (s.at.startsWith(today)) {
      todayFocusMinutes += s.minutes;
      todayPomodoros += 1;
    }
    if (s.subjectId) {
      focusBySubject.set(s.subjectId, (focusBySubject.get(s.subjectId) ?? 0) + s.minutes);
    }
  }

  const upcomingExams = (examsRes.data ?? []) as {
    id: string;
    subject_name: string;
    title: string;
    exam_at: string;
  }[];

  const recommendations: SubjectRecommendation[] = subjects.map((sub) => {
    const subLecs = lectures.filter((l) => l.subject_id === sub.id);
    const totalLectures = subLecs.length;
    const studiedLectures = subLecs.filter((l) => studiedSet.has(l.id)).length;
    const completionPct = totalLectures > 0 ? Math.round((studiedLectures / totalLectures) * 100) : 0;
    const nextUnstudied = subLecs.find((l) => !studiedSet.has(l.id)) ?? subLecs[0] ?? null;
    const absences = absBySubject.get(sub.id) ?? 0;
    const focusMinutes = focusBySubject.get(sub.id) ?? 0;

    let urgency = 0;
    const reasons: string[] = [];

    const normSub = normalizeArabicName(sub.name);
    const matchedExam = upcomingExams.find((ex) => {
      const nex = normalizeArabicName(ex.subject_name);
      return nex && normSub && (normSub.includes(nex) || nex.includes(normSub));
    });

    if (matchedExam) {
      const daysLeft = Math.ceil((new Date(matchedExam.exam_at).getTime() - Date.now()) / 86_400_000);
      if (daysLeft <= 14) {
        urgency += Math.max(18, 48 - Math.max(0, daysLeft) * 3);
        reasons.push(
          daysLeft <= 0
            ? `امتحان «${matchedExam.title}» قريب جداً الآن`
            : `امتحان «${matchedExam.title}» خلال ${daysLeft} يوم`,
        );
      }
    }

    if (totalLectures > 0 && completionPct < 60) {
      urgency += Math.round((60 - completionPct) * 0.55);
      reasons.push(`نسبة مذاكرتك ${completionPct}% (${studiedLectures}/${totalLectures} ملزمة)`);
    }

    if (absences >= 2) {
      urgency += absences * 7;
      reasons.push(`لديك ${absences} غيابات — مراجعتها ضرورية`);
    }

    if (focusMinutes < 25 && totalLectures > 0) {
      urgency += 12;
      reasons.push("بدون جلسات تركيز بومودورو مسجلة حتى الآن");
    }

    if (reasons.length === 0) {
      urgency += 6;
      reasons.push("حافظ على مستواك عبر جلسة مراجعة سريعة");
    }

    const recommendedPomodoros = urgency >= 48 ? 2 : 1;
    const nextAction = nextUnstudied
      ? `ذاكر «${nextUnstudied.title}» بجلسة بومودورو (${recommendedPomodoros * 25} دقيقة)`
      : `شغّل مؤقت بومودورو للمراجعة وحل أسئلة المادة`;

    return {
      subjectId: sub.id,
      subjectName: sub.name,
      courseType: sub.course_type === "practical" ? "practical" : "theory",
      totalLectures,
      studiedLectures,
      completionPct,
      absences,
      focusMinutes,
      priorityScore: urgency,
      recommendedPomodoros,
      nextAction,
      nextLectureTitle: nextUnstudied?.title ?? null,
      reasons,
    };
  });

  recommendations.sort((a, b) => b.priorityScore - a.priorityScore);

  const quizStats = quizStatRes.data as { matches_played?: number; matches_won?: number; total_score?: number } | null;
  const matchesPlayed = Number(quizStats?.matches_played ?? 0);

  let behaviorProfile = "بداية رحلة التركيز";
  let behaviorSummaryAr =
    "أهلاً بك! الذكاء الاصطناعي جاهز لقراءة تقدمك في الملازم والغيابات ومؤقت بومودورو. ابدأ أول جلسة تركيز الآن.";

  if (studyState.pomodorosCompleted > 0 || studyState.studiedLectureIds.length > 0) {
    if (studyState.totalFocusMinutes >= 75 && todayPomodoros >= 2) {
      behaviorProfile = "منضبط ومتفوّق اليوم 🔥";
      behaviorSummaryAr = `أداء رائع! ركّزت ${studyState.totalFocusMinutes} دقيقة إجمالاً (${todayPomodoros} جلسة بومودورو اليوم) وأتممت ${studyState.studiedLectureIds.length} محاضرة.`;
    } else if (recommendations[0] && recommendations[0].priorityScore >= 40) {
      behaviorProfile = "أولوية امتحانية عاجلة 🎯";
      behaviorSummaryAr = `لاحظنا حاجة مادة «${recommendations[0].subjectName}» إلى تركيز إضافي (${recommendations[0].reasons[0]}). خصّص لها دورتي بومودورو اليوم.`;
    } else {
      behaviorProfile = "مسار دراسي متوازن ✨";
      behaviorSummaryAr = `أنجزت ${studyState.studiedLectureIds.length} محاضرة و${studyState.pomodorosCompleted} جلسة بومودورو. واصل الإيقاع اليومي واطلب اختباراً من المعلم الذكي.`;
    }
  }

  return {
    behaviorProfile,
    behaviorSummaryAr,
    totalFocusMinutes: studyState.totalFocusMinutes,
    todayFocusMinutes,
    todayPomodoros,
    pomodorosCompleted: studyState.pomodorosCompleted,
    streakDays: studyState.streakDays,
    xp: studyState.xp,
    studiedCount: studyState.studiedLectureIds.length,
    totalLecturesCount: lectures.length,
    studiedLectureIds: studyState.studiedLectureIds,
    recommendations: recommendations.slice(0, 6),
    topPick: recommendations[0] ?? null,
    challenges: computeChallenges(studyState, todayPomodoros, matchesPlayed),
    recentSessions: studyState.pomodoroSessions.slice(0, 8),
    subjects: subjects.map((s) => ({
      id: s.id,
      name: s.name,
      courseType: s.course_type === "practical" ? "practical" : "theory",
    })),
    skillsCount: AI_SKILLS.length,
  };
}

export async function answerStudentTutorQuestion(opts: {
  admin: SupabaseClient | null;
  supabase: SupabaseClient;
  userId: string;
  profile: Profile;
  question: string;
  subjectId?: string | null;
  subjectName?: string | null;
}): Promise<TutorResponsePayload> {
  const { admin, supabase, userId, profile, question, subjectId, subjectName } = opts;
  const stageId = profile.stage_id ?? 2;
  const client = admin ?? supabase;

  const analysis = analyzeQueryWithSkills(question);
  const normQ = analysis.normalizedQuery;

  // Load study state & AI memory & stage subjects/lectures/quizzes in parallel
  const [studyState, aiMem, stageSubsRes] = await Promise.all([
    loadStudentStudyState(admin, userId),
    admin ? getLocalAiMemory(admin) : Promise.resolve(null),
    client.from("subjects").select("id, name").eq("stage_id", stageId),
  ]);

  const stageSubjects = (stageSubsRes.data ?? []) as { id: string; name: string }[];
  const subNameMap = new Map(stageSubjects.map((s) => [s.id, s.name]));
  const filterSubjectIds = subjectId ? [subjectId] : stageSubjects.map((s) => s.id);

  const [lecsRes, mcqsRes] = await Promise.all([
    filterSubjectIds.length > 0
      ? client
          .from("lectures")
          .select("id, subject_id, title, description")
          .in("subject_id", filterSubjectIds)
          .eq("published", true)
          .limit(60)
      : Promise.resolve({ data: [] as { id: string; subject_id: string; title: string; description: string | null }[] }),
    client
      .from("quiz_questions")
      .select("id, subject_name, question, options, correct_index, explanation")
      .eq("stage_id", stageId)
      .limit(80),
  ]);

  const lecs = (lecsRes.data ?? []) as { id: string; subject_id: string; title: string; description: string | null }[];
  const matchedLectures = lecs
    .map((l) => {
      const nTitle = normalizeArabicName(`${l.title} ${l.description ?? ""}`);
      let score = 0;
      for (const tok of analysis.expandedTerms) {
        if (tok.length >= 2 && nTitle.includes(tok)) score += 3;
      }
      if (normQ.length >= 3 && nTitle.includes(normQ)) score += 10;
      return {
        id: l.id,
        title: l.title,
        subjectId: l.subject_id,
        subjectName: subNameMap.get(l.subject_id) ?? subjectName ?? "مادة دراسية",
        score,
      };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ id, title, subjectId: sid, subjectName: sname }) => ({ id, title, subjectId: sid, subjectName: sname }));

  // Match MCQ for active recall
  const mcqs = (mcqsRes.data ?? []) as {
    id: string;
    subject_name: string;
    question: string;
    options: string[];
    correct_index: number;
    explanation: string | null;
  }[];

  const normSubFilter = subjectName ? normalizeArabicName(subjectName) : "";
  const scoredMcq = mcqs
    .map((q) => {
      const hay = normalizeArabicName(`${q.subject_name} ${q.question} ${q.explanation ?? ""}`);
      let s = 0;
      for (const tok of analysis.expandedTerms) {
        if (tok.length >= 2 && hay.includes(tok)) s += 3;
      }
      if (normSubFilter && normalizeArabicName(q.subject_name).includes(normSubFilter)) s += 4;
      return { q, s };
    })
    .sort((a, b) => b.s - a.s);

  const chosenMcq = scoredMcq[0] && scoredMcq[0].s > 0 ? scoredMcq[0].q : mcqs[0] ?? null;

  // Match learned topics from AI memory or live web lookup if needed
  let bestLearned: (LearnedWebConcept & { s: number }) | undefined = (aiMem?.learnedTopics ?? [])
    .map((t: LearnedWebConcept) => {
      const hay = normalizeArabicName(`${t.topic} ${t.subject} ${t.snippet}`);
      let s = 0;
      for (const tok of analysis.expandedTerms) {
        if (tok.length >= 2 && hay.includes(tok)) s += 3;
      }
      return { ...t, s };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)[0];

  if (!bestLearned && admin && aiMem?.onlineLearningEnabled) {
    const candidate = analysis.matchedSkills[0]?.nameEn || question.slice(0, 50);
    if (candidate.length >= 3) {
      const learned = await lookupAndLearnLiveMedicalConcept(admin, candidate, {
        stageId,
        subjectName: subjectName ?? undefined,
      });
      if (learned.concept) {
        bestLearned = { ...learned.concept, s: 10 };
      }
    }
  }

  // Behavior planning trigger
  const wantsPlan = /(شنو ادرس|خطة|اقترح|سلوكي|جدول|بومودورو|بندورا|امتحاني|نصيحة)/i.test(normQ);
  const parts: string[] = [];

  if (wantsPlan) {
    const behavior = await buildStudentBehaviorIntelligence({ admin, supabase, userId, profile });
    if (behavior.topPick) {
      const top = behavior.topPick;
      parts.push(
        `🎯 **توصية الذكاء لسلوكك الدراسي الآن (${behavior.behaviorProfile}):**\n` +
          `ابدأ بمادة **${top.subjectName}** — الأسباب: ${top.reasons.join(" · ")}.\n` +
          `🍅 **خطة بومودورو:** ${top.nextAction}.`,
      );
    } else {
      parts.push(`🍅 **أسلوب بومودورو الموصى به:** 25 دقيقة تركيز تام + 5 دقائق راحة + مراجعة نشطة بسؤالين.`);
    }
  }

  if (bestLearned) {
    parts.push(`📚 **الشرح العلمي الموثّق (${bestLearned.topic}):**\n${bestLearned.snippet}`);
  } else if (analysis.matchedSkills.length > 0) {
    const topSkill: AiSkillDefinition = analysis.matchedSkills[0];
    parts.push(
      `🧠 **تحليل المفهوم الطبي (${topSkill.nameAr} — ${topSkill.nameEn}):**\n` +
        `المرتكزات والمفاهيم الأساسية التي يجب إتقانها:\n• ${topSkill.expandsTo.slice(0, 5).join("\n• ")}`,
    );
  } else {
    parts.push(
      `👨‍🏫 **توجيه المعلم الذكي:**\n` +
        `لتثبيت موضوع «${question.slice(0, 70)}» بأسرع وقت: قسّمه إلى 3 مفاهيم أساسية في دورة بومودورو 25 دقيقة، ثم جرّب الإجابة على السؤال التدريبي أدناه.`,
    );
  }

  if (matchedLectures.length > 0) {
    parts.push(
      `📂 **ملازم مرتبطة بسؤالك في مرحلتك (${matchedLectures.length}):** يمكنك فتحها مباشرة أدناه لتكملة القراءة.`,
    );
  }

  if (admin) {
    studyState.tutorQuestionsAsked += 1;
    studyState.xp += 5;
    await saveStudentStudyState(admin, userId, studyState);

    if (aiMem && analysis.matchedSkills.length > 0) {
      for (const sk of analysis.matchedSkills.slice(0, 6)) {
        aiMem.skillHits[sk.id] = (aiMem.skillHits[sk.id] ?? 0) + 1;
      }
      await saveLocalAiMemory(admin, aiMem);
    }
  }

  return {
    replyAr: parts.join("\n\n"),
    matchedLectures,
    practiceMcq: chosenMcq
      ? {
          id: chosenMcq.id,
          subjectName: chosenMcq.subject_name,
          question: chosenMcq.question,
          options: chosenMcq.options,
          correctIndex: chosenMcq.correct_index,
          explanation: chosenMcq.explanation,
        }
      : null,
    activatedSkills: analysis.matchedSkills.slice(0, 5).map((s) => ({
      id: s.id,
      nameAr: s.nameAr,
      nameEn: s.nameEn,
    })),
    xpEarned: 5,
  };
}
