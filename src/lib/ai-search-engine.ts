import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  AI_SKILLS,
  analyzeQueryWithSkills,
  computeSemanticScore,
  type AiSkillDefinition,
} from "@/lib/ai-skills-registry";
import {
  getLocalAiMemory,
  lookupAndLearnLiveMedicalConcept,
  recordSearchIntelligenceSignal,
} from "@/lib/local-ai-engine";

export interface LiveSearchSubjectHit {
  id: string;
  name: string;
  name_en: string | null;
  stage_id: number;
  course_type: string;
  score: number;
  href: string;
}

export interface LiveSearchLectureHit {
  id: string;
  title: string;
  description: string | null;
  week: number | null;
  is_practical: boolean;
  subject_id: string;
  subject_name: string;
  stage_id: number;
  files: { id: string; file_name: string; external_url: string | null }[];
  score: number;
  href: string;
}

export interface LiveSearchQuizHit {
  id: string;
  subject_name: string;
  stage_id: number | null;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
  score: number;
}

export interface LiveSearchScheduleHit {
  id: string;
  day_of_week: string;
  time_slot: string;
  subject_name: string;
  course_type: string;
  room: string | null;
  instructor_name: string | null;
  section: string | null;
  score: number;
}

export interface LiveSearchExamHit {
  id: string;
  title: string;
  subject_name: string;
  exam_at: string;
  exam_type: string;
  location: string;
  notes: string;
  score: number;
}

export interface LiveSearchAnnouncementHit {
  id: string;
  title: string;
  body: string;
  created_at: string;
  score: number;
}

export interface LiveSearchMedicalHit {
  topic: string;
  subject: string;
  source: string;
  snippet: string;
  learnedAt: string;
}

export interface LiveAiSearchResult {
  query: string;
  latencyMs: number;
  totalSkillsCount: number;
  activatedSkills: Pick<AiSkillDefinition, "id" | "nameAr" | "nameEn" | "domainAr" | "intent">[];
  aiSummary: string;
  personalInsight: string | null;
  canLearnWeb: boolean;
  subjects: LiveSearchSubjectHit[];
  lectures: LiveSearchLectureHit[];
  quizzes: LiveSearchQuizHit[];
  schedules: LiveSearchScheduleHit[];
  exams: LiveSearchExamHit[];
  announcements: LiveSearchAnnouncementHit[];
  medicalKnowledge: LiveSearchMedicalHit[];
  totalHits: number;
  trendingQueries: string[];
}

export async function runLiveAiSearch(
  client: SupabaseClient,
  admin: SupabaseClient | null,
  rawQuery: string,
  opts?: {
    role?: "student" | "teacher" | "admin" | null;
    userId?: string | null;
    stageId?: number | null;
    learnWeb?: boolean;
  },
): Promise<LiveAiSearchResult> {
  const startedAt = Date.now();
  const query = rawQuery.trim().slice(0, 120);
  const analysis = analyzeQueryWithSkills(query);
  const effectiveStage = opts?.stageId ?? analysis.inferredStageId;
  const role = opts?.role ?? null;
  const db = admin ?? client;

  const [
    { data: allSubjects },
    { data: allLectures },
    { data: allQuizzes },
    { data: allSchedules },
    { data: allExams },
    { data: allAnnouncements },
    aiMemory,
  ] = await Promise.all([
    db
      .from("subjects")
      .select("id, stage_id, name, name_en, course_type")
      .order("stage_id", { ascending: true })
      .limit(120),
    role
      ? db
          .from("lectures")
          .select("id, subject_id, title, description, week, is_practical, published, lecture_files(id, file_name, external_url)")
          .eq("published", true)
          .eq("visibility", "public")
          .limit(350)
      : Promise.resolve({ data: [] as never[] }),
    role
      ? db
          .from("quiz_questions")
          .select("id, stage_id, subject_name, question, options, correct_index, explanation")
          .limit(300)
      : Promise.resolve({ data: [] as never[] }),
    db
      .from("college_schedules")
      .select("id, stage_id, subject_name, course_type, section, day_of_week, time_slot, room, instructor_name")
      .limit(120),
    db
      .from("stage_exams")
      .select("id, stage_id, title, subject_name, exam_at, exam_type, location, notes")
      .gte("exam_at", new Date(Date.now() - 86400000).toISOString())
      .order("exam_at", { ascending: true })
      .limit(50),
    role
      ? db
          .from("announcements")
          .select("id, stage_id, title, body, created_at")
          .order("created_at", { ascending: false })
          .limit(60)
      : Promise.resolve({ data: [] as never[] }),
    getLocalAiMemory(db),
  ]);

  const subjectMap = new Map(
    (allSubjects ?? []).map((s) => [s.id as string, s]),
  );

  // ربط مسار المادة حسب صلاحية المستخدم
  function subjectHref(subjectId: string) {
    if (!role) return "/login";
    if (role === "admin") return `/admin/subjects/${subjectId}`;
    if (role === "teacher") return `/teacher/subjects/${subjectId}/lectures`;
    return `/student/subjects/${subjectId}`;
  }

  // 1) تصنيف وترتيب المواد
  const subjects: LiveSearchSubjectHit[] = (allSubjects ?? [])
    .map((s) => {
      let score = computeSemanticScore(
        analysis,
        `${s.name} ${s.name_en ?? ""}`,
        s.course_type === "practical" ? "عملي مختبر practical lab" : "نظري theory",
      );
      if (effectiveStage && s.stage_id === effectiveStage && score > 0) score += 4;
      if (!query && effectiveStage && s.stage_id === effectiveStage) score = 5;
      return {
        id: s.id as string,
        name: s.name as string,
        name_en: (s.name_en as string | null) ?? null,
        stage_id: Number(s.stage_id),
        course_type: String(s.course_type ?? "theory"),
        score,
        href: subjectHref(s.id as string),
      };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  // 2) تصنيف وترتيب المحاضرات والملفات
  const lectures: LiveSearchLectureHit[] = (allLectures ?? [])
    .map((l) => {
      const sub = subjectMap.get(l.subject_id as string);
      if (!sub) return null;
      if (role === "student" && effectiveStage && sub.stage_id !== effectiveStage && !analysis.queryTokens.length) {
        return null;
      }
      const files = Array.isArray(l.lecture_files)
        ? (l.lecture_files as { id: string; file_name: string; external_url: string | null }[])
        : [];
      const filesText = files.map((f) => `${f.file_name} ${f.external_url ?? ""}`).join(" ");
      let score = computeSemanticScore(
        analysis,
        `${l.title} ${sub.name} ${sub.name_en ?? ""}`,
        `${l.description ?? ""} ${filesText} ${l.week ? `اسبوع ${l.week} week ${l.week}` : ""}`,
      );
      if (effectiveStage && sub.stage_id === effectiveStage && score > 0) score += 3;
      if (score <= 0) return null;

      return {
        id: l.id as string,
        title: l.title as string,
        description: (l.description as string | null) ?? null,
        week: (l.week as number | null) ?? null,
        is_practical: Boolean(l.is_practical),
        subject_id: l.subject_id as string,
        subject_name: String(sub.name),
        stage_id: Number(sub.stage_id),
        files: files.slice(0, 4),
        score,
        href: subjectHref(l.subject_id as string),
      };
    })
    .filter((x): x is LiveSearchLectureHit => x !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  // 3) تصنيف وترتيب أسئلة بنك الأسئلة
  const quizzes: LiveSearchQuizHit[] = (allQuizzes ?? [])
    .map((q) => {
      const score = computeSemanticScore(
        analysis,
        `${q.question} ${q.subject_name}`,
        `${q.explanation ?? ""} ${(Array.isArray(q.options) ? q.options : []).join(" ")}`,
      );
      if (score <= 0) return null;
      return {
        id: q.id as string,
        subject_name: String(q.subject_name),
        stage_id: (q.stage_id as number | null) ?? null,
        question: String(q.question),
        options: Array.isArray(q.options) ? (q.options as string[]) : [],
        correct_index: Number(q.correct_index ?? 0),
        explanation: String(q.explanation ?? ""),
        score,
      };
    })
    .filter((x): x is LiveSearchQuizHit => x !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  // 4) الجدول الأسبوعي
  const schedules: LiveSearchScheduleHit[] = (allSchedules ?? [])
    .map((sch) => {
      let score = computeSemanticScore(
        analysis,
        `${sch.subject_name} ${sch.day_of_week} جدول`,
        `${sch.room ?? ""} ${sch.instructor_name ?? ""} ${sch.course_type ?? ""} شعبة ${sch.section ?? ""}`,
      );
      if (effectiveStage && sch.stage_id === effectiveStage && analysis.intents.has("schedule")) {
        score = Math.max(score, 6);
      }
      if (score <= 0) return null;
      return {
        id: sch.id as string,
        day_of_week: String(sch.day_of_week),
        time_slot: String(sch.time_slot),
        subject_name: String(sch.subject_name),
        course_type: String(sch.course_type),
        room: (sch.room as string | null) ?? null,
        instructor_name: (sch.instructor_name as string | null) ?? null,
        section: (sch.section as string | null) ?? null,
        score,
      };
    })
    .filter((x): x is LiveSearchScheduleHit => x !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  // 5) الامتحانات القادمة
  const exams: LiveSearchExamHit[] = (allExams ?? [])
    .map((ex) => {
      let score = computeSemanticScore(
        analysis,
        `${ex.title} ${ex.subject_name} امتحان`,
        `${ex.exam_at} ${ex.exam_type} ${ex.location ?? ""} ${ex.notes ?? ""}`,
      );
      if (effectiveStage && ex.stage_id === effectiveStage && analysis.intents.has("exam")) {
        score = Math.max(score, 8);
      }
      if (score <= 0) return null;
      return {
        id: ex.id as string,
        title: String(ex.title),
        subject_name: String(ex.subject_name),
        exam_at: String(ex.exam_at),
        exam_type: String(ex.exam_type),
        location: String(ex.location ?? ""),
        notes: String(ex.notes ?? ""),
        score,
      };
    })
    .filter((x): x is LiveSearchExamHit => x !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  // 6) الإعلانات والتبليغات
  const announcements: LiveSearchAnnouncementHit[] = (allAnnouncements ?? [])
    .map((an) => {
      if (effectiveStage && an.stage_id && an.stage_id !== effectiveStage) return null;
      const score = computeSemanticScore(analysis, String(an.title), String(an.body));
      if (score <= 0) return null;
      return {
        id: an.id as string,
        title: String(an.title),
        body: String(an.body),
        created_at: String(an.created_at),
        score,
      };
    })
    .filter((x): x is LiveSearchAnnouncementHit => x !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  // 7) المعرفة الطبية المتعلَّمة + التعلّم الحي التلقائي من المصادر الطبية عند الطلب أو نقص النتائج
  let medicalKnowledge: LiveSearchMedicalHit[] = aiMemory.learnedTopics
    .map((t) => ({
      ...t,
      score: computeSemanticScore(analysis, `${t.topic} ${t.subject}`, t.snippet),
    }))
    .filter((t) => t.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  const localTotalHits =
    subjects.length + lectures.length + quizzes.length + schedules.length + exams.length + announcements.length;

  if (
    admin &&
    aiMemory.onlineLearningEnabled &&
    query.length >= 3 &&
    (opts?.learnWeb || (localTotalHits === 0 && medicalKnowledge.length === 0))
  ) {
    const firstSkill = analysis.matchedSkills[0];
    const englishSeed =
      firstSkill && /[\u0600-\u06FF]/.test(query)
        ? firstSkill.nameEn
        : query;
    const learned = await lookupAndLearnLiveMedicalConcept(admin, englishSeed, {
      subjectName: subjects[0]?.name ?? firstSkill?.nameAr ?? "طب الأسنان العام",
      stageId: effectiveStage ?? 2,
    });
    if (learned.concept) {
      medicalKnowledge = [learned.concept, ...medicalKnowledge].slice(0, 4);
    }
  }

  // 8) إجابة مساعدة شخصية ذكية للطالب عند السؤال عن الغيابات / الامتحانات / الدرجات
  let personalInsight: string | null = null;
  if (role === "student" && opts?.userId && (analysis.intents.has("attendance") || analysis.intents.has("exam"))) {
    const [{ count: absCount }, { count: presentCount }] = await Promise.all([
      db
        .from("attendance_records")
        .select("*", { count: "exact", head: true })
        .eq("student_id", opts.userId)
        .eq("status", "absent"),
      db
        .from("attendance_records")
        .select("*", { count: "exact", head: true })
        .eq("student_id", opts.userId)
        .eq("status", "present"),
    ]);
    const parts: string[] = [];
    if (analysis.intents.has("attendance")) {
      parts.push(`إجمالي حضورك المسجّل: ${presentCount ?? 0} محاضرة · الغيابات: ${absCount ?? 0}`);
    }
    if (analysis.intents.has("exam") && exams.length > 0) {
      const next = exams[0];
      parts.push(`أقرب امتحان قادم: ${next.subject_name} (${next.title}) بتاريخ ${next.exam_at.slice(0, 10)}`);
    }
    if (parts.length > 0) personalInsight = parts.join(" · ");
  }

  const totalHits = localTotalHits + medicalKnowledge.length;
  const topSkillNames = analysis.matchedSkills.slice(0, 4).map((s) => s.nameAr);

  let aiSummary = "";
  if (!query) {
    aiSummary = `البحث الذكي الحي جاهز بأكثر من ${AI_SKILLS.length} مهارة — اكتب اسم مادة، محاضرة، مصطلح طبي، أستاذ، موعد امتحان، أو سؤال.`;
  } else if (totalHits > 0) {
    const buckets: string[] = [];
    if (subjects.length) buckets.push(`${subjects.length} مادة`);
    if (lectures.length) buckets.push(`${lectures.length} محاضرة وملزمة`);
    if (quizzes.length) buckets.push(`${quizzes.length} سؤال في البنك`);
    if (schedules.length) buckets.push(`${schedules.length} حصة جدول`);
    if (exams.length) buckets.push(`${exams.length} موعد امتحان`);
    if (medicalKnowledge.length) buckets.push(`${medicalKnowledge.length} مرجع طبي حي`);
    aiSummary = `فعّل الذكاء الاصطناعي ${analysis.matchedSkills.length || 1} مهارة${topSkillNames.length ? ` (${topSkillNames.join("، ")})` : ""} وعثر على ${buckets.join(" + ")}.`;
  } else {
    aiSummary = `لم نجد تطابقاً محلياً لـ «${query}» — اضغط زر «تعلّم وبحث حي من المصادر الطبية» لجلب ملخص علمي من PubMed وWikipedia فوراً.`;
  }

  // تغذية ذاكرة الذكاء الحي بشكل غير معطّل للاستجابة
  if (admin && query.length >= 2) {
    void recordSearchIntelligenceSignal(admin, {
      query,
      matchedSkillIds: analysis.matchedSkills.map((s) => s.id),
      resultsCount: totalHits,
    });
  }

  const trendingQueries = aiMemory.recentSearches.map((s) => s.q).slice(0, 6);

  return {
    query,
    latencyMs: Math.max(1, Date.now() - startedAt),
    totalSkillsCount: AI_SKILLS.length,
    activatedSkills: analysis.matchedSkills.slice(0, 6).map((s) => ({
      id: s.id,
      nameAr: s.nameAr,
      nameEn: s.nameEn,
      domainAr: s.domainAr,
      intent: s.intent,
    })),
    aiSummary,
    personalInsight,
    canLearnWeb: query.length >= 3 && aiMemory.onlineLearningEnabled,
    subjects,
    lectures,
    quizzes,
    schedules,
    exams,
    announcements,
    medicalKnowledge,
    totalHits,
    trendingQueries,
  };
}
