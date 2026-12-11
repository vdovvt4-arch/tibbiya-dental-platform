import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AppShell, PageTitle } from "@/components/app-shell";
import { demoLectures, demoSubjects } from "@/lib/demo";
import {
  POMODORO_PRESETS,
  buildStudentBehaviorIntelligence,
  type StudentBehaviorReport,
} from "@/lib/student-behavior-ai";
import { AI_SKILLS } from "@/lib/ai-skills-registry";
import { PomodoroStudyHub } from "@/components/pomodoro-study-hub";

export const metadata: Metadata = { title: "خطة الدراسة ومؤقت بومودورو" };

export default async function StudentStudyPage() {
  const { supabase, user, profile, isDemo } = await requireUser("student");

  let initialReport: StudentBehaviorReport;

  if (isDemo) {
    const subs = demoSubjects.slice(0, 4);
    const recs = subs.map((s, idx) => ({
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
    }));
    initialReport = {
      behaviorProfile: "وضع المعاينة التجريبي ✨",
      behaviorSummaryAr: "يجري تحليل سلوكك وتوزيع أولويات المواد مع مؤقت بومودورو والمعلم التفاعلي.",
      totalFocusMinutes: 50,
      todayFocusMinutes: 25,
      todayPomodoros: 1,
      pomodorosCompleted: 2,
      streakDays: 3,
      xp: 85,
      studiedCount: 2,
      totalLecturesCount: demoLectures.length,
      studiedLectureIds: demoLectures.slice(0, 2).map((l) => l.id),
      recommendations: recs,
      topPick: recs[0] ?? null,
      challenges: [
        {
          id: "ch_pomo_1",
          title: "شرارة التركيز (بومودورو)",
          desc: "أتمم جلسة بومودورو واحدة اليوم",
          target: 1,
          progress: 1,
          xp: 30,
          badge: "مركز نشط",
          completed: true,
          claimed: false,
        },
      ],
      recentSessions: [],
      subjects: subs.map((s) => ({ id: s.id, name: s.name, courseType: s.course_type ?? "theory" })),
      skillsCount: AI_SKILLS.length,
    };
  } else {
    const admin = createAdminClient();
    initialReport = await buildStudentBehaviorIntelligence({
      admin,
      supabase,
      userId: user.id,
      profile,
    });
  }

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="خطة الدراسة ومؤقت بومودورو"
        subtitle="نظم وقتك بنظام بومودورو، تابع أولويات موادك، أكمل تحديات المذاكرة، واستعن بمساعد شرح الملازم"
      />
      <PomodoroStudyHub initialReport={initialReport} presets={POMODORO_PRESETS} isDemo={isDemo} />
    </AppShell>
  );
}
