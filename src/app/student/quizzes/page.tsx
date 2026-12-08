import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { touchStudyPresence } from "@/lib/supabase/admin";
import { dentalQuizQuestions } from "@/lib/demo";
import { QuizClient } from "./quiz-client";
import type { DuelRoom, LeaderboardEntry, QuizQuestion } from "./types";

export const metadata: Metadata = { title: "بنك الأسئلة والتحديات (1v1)" };

export default async function StudentQuizzesPage() {
  const { supabase, profile, isDemo } = await requireUser("student");

  let questions: QuizQuestion[] = dentalQuizQuestions;
  let openDuels: DuelRoom[] = [];
  let leaderboard: LeaderboardEntry[] = [];
  let myStats: LeaderboardEntry | null = null;
  let duelsEnabled = false;

  if (!isDemo) {
    void touchStudyPresence(profile.id);
    const [{ data: qRows, error: qErr }, { data: dRows }, { data: statRows }] = await Promise.all([
      supabase
        .from("quiz_questions")
        .select("id, stage_id, subject_name, question, options, correct_index, explanation")
        .order("created_at"),
      supabase
        .from("quiz_duels")
        .select("*")
        .eq("status", "waiting")
        .order("created_at", { ascending: false })
        .limit(12),
      supabase
        .from("student_quiz_stats")
        .select("*")
        .order("trophies", { ascending: false })
        .order("total_points", { ascending: false })
        .limit(30),
    ]);

    if (!qErr) {
      duelsEnabled = true;
      if (qRows && qRows.length > 0) {
        questions = qRows.map((q) => ({
          id: q.id,
          subject: q.subject_name,
          stage_id: q.stage_id,
          question: q.question,
          options: Array.isArray(q.options) ? q.options : [],
          correctIndex: q.correct_index,
          explanation: q.explanation ?? "",
        }));
      }

      const hostIds = Array.from(
        new Set([
          ...(dRows ?? []).map((d) => d.host_id),
          ...(statRows ?? []).map((s) => s.student_id),
        ]),
      ).filter(Boolean) as string[];

      const { data: profiles } = hostIds.length
        ? await supabase
            .from("profiles")
            .select("id, full_name, stage_id, section")
            .in("id", hostIds)
        : { data: [] };

      const pMap = new Map((profiles ?? []).map((p) => [p.id, p]));

      openDuels = ((dRows ?? []) as unknown as DuelRoom[]).map((d) => ({
        ...d,
        host: pMap.get(d.host_id) ?? null,
      }));

      leaderboard = (statRows ?? []).map((s) => {
        const p = pMap.get(s.student_id);
        return {
          student_id: s.student_id,
          full_name: p?.full_name ?? "طالب طب أسنان",
          stage_id: p?.stage_id ?? null,
          section: p?.section ?? null,
          trophies: s.trophies ?? 0,
          wins: s.wins ?? 0,
          draws: s.draws ?? 0,
          losses: s.losses ?? 0,
          total_points: s.total_points ?? 0,
          duels_played: s.duels_played ?? 0,
          best_streak: s.best_streak ?? 0,
          avg_response_ms: s.avg_response_ms ?? 0,
        };
      });

      myStats = leaderboard.find((e) => e.student_id === profile.id) ?? null;
    }
  }

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="ساحة التحديات وبنك الأسئلة 🏆"
        subtitle="تحدّ زملاءك 1 ضد 1 بمؤقت السرعة واجمع الكؤوس لتتصدر لوحة الكلية"
      />

      <QuizClient
        currentUserId={profile.id}
        currentUserName={profile.full_name ?? "طالب"}
        questions={questions}
        openDuels={openDuels}
        leaderboard={leaderboard}
        myStats={myStats}
        duelsEnabled={duelsEnabled}
      />
    </AppShell>
  );
}
