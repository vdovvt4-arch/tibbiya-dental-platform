"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Flame,
  Medal,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  Users,
  XCircle,
  Zap,
} from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createClient as createBrowserSupabase } from "@/lib/supabase/client";
import { randomizeQuizQuestions } from "@/lib/quiz-randomizer";
import { cn } from "@/lib/utils";
import {
  cancelDuelAction,
  createDuelAction,
  generateStudentLectureQuestionsAction,
  getDuelStateAction,
  joinDuelAction,
  submitDuelAnswerAction,
} from "./actions";
import type {
  DuelAnswerRow,
  DuelRoom,
  LeaderboardEntry,
  QuizQuestion,
} from "./types";

type ActiveTab = "arena" | "leaderboard" | "practice";

interface BotMatchState {
  questions: QuizQuestion[];
  secondsPerQuestion: number;
  currentIndex: number;
  myScore: number;
  myCorrect: number;
  myTimeMs: number;
  botScore: number;
  botCorrect: number;
  botTimeMs: number;
  myAnswers: { idx: number; correct: boolean; points: number; ms: number }[];
  finished: boolean;
}

export function QuizClient({
  currentUserId,
  currentUserName,
  questions,
  openDuels,
  leaderboard,
  myStats,
  duelsEnabled,
}: {
  currentUserId: string;
  currentUserName: string;
  questions: QuizQuestion[];
  openDuels: DuelRoom[];
  leaderboard: LeaderboardEntry[];
  myStats: LeaderboardEntry | null;
  duelsEnabled: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<ActiveTab>("arena");
  const [isPending, startTransition] = useTransition();

  // إعدادات إنشاء تحدي 1 ضد 1
  const subjects = useMemo(
    () => Array.from(new Set(questions.map((q) => q.subject))),
    [questions],
  );
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [secondsPerQ, setSecondsPerQ] = useState<number>(15);
  const [joinCode, setJoinCode] = useState("");
  const [arenaError, setArenaError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // حالة تحدي 1 ضد 1 الحقيقي
  const [activeDuel, setActiveDuel] = useState<DuelRoom | null>(null);
  const [duelQuestions, setDuelQuestions] = useState<QuizQuestion[]>([]);
  const [duelAnswers, setDuelAnswers] = useState<DuelAnswerRow[]>([]);
  const [duelIndex, setDuelIndex] = useState<number>(0);
  const [duelPicked, setDuelPicked] = useState<number | null>(null);
  const [duelFeedback, setDuelFeedback] = useState<{
    correct: boolean;
    points: number;
    ms: number;
  } | null>(null);

  // حالة التحدي الفوري السريع (ضد خصم تدريبي ذكي)
  const [botMatch, setBotMatch] = useState<BotMatchState | null>(null);
  const [botPicked, setBotPicked] = useState<number | null>(null);
  const [botFeedback, setBotFeedback] = useState<{
    correct: boolean;
    points: number;
    ms: number;
  } | null>(null);

  // المؤقت الدقيق
  const [timeLeftMs, setTimeLeftMs] = useState<number>(15000);
  const questionStartRef = useRef<number>(Date.now());

  // التدريب الفردي التقليدي (بعشوائية كاملة للأسئلة والخيارات)
  const [practiceSubject, setPracticeSubject] = useState<string>("all");
  const [practiceSeed, setPracticeSeed] = useState<number>(1);
  const [lectureGenMsg, setLectureGenMsg] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const practiceQuestions = useMemo(() => {
    const filtered =
      practiceSubject === "all"
        ? questions
        : questions.filter((q) => q.subject === practiceSubject);
    void practiceSeed;
    return randomizeQuizQuestions(filtered);
  }, [questions, practiceSubject, practiceSeed]);

  function handleGenerateFromLectures(subjectName: string) {
    setArenaError(null);
    setLectureGenMsg(null);
    startTransition(async () => {
      const res = await generateStudentLectureQuestionsAction(subjectName);
      if (res.error) {
        setArenaError(res.error);
        return;
      }
      if (res.insertedCount > 0) {
        setLectureGenMsg(
          `تم استخلاص ${res.insertedCount} سؤالاً جديداً من الملازم (${res.lecturesUsed.slice(0, 2).join("، ")}) ✓`,
        );
      } else {
        setLectureGenMsg("تم تحديث الأسئلة وخلط الخيارات عشوائياً من بنك الملازم ✓");
      }
      setPracticeSeed((s) => s + 1);
      router.refresh();
    });
  }

  // مزامنة التحدي الحقيقي عبر Realtime + Polling احتياطي
  const refreshDuel = useCallback(async (duelId: string) => {
    const res = await getDuelStateAction(duelId);
    if (res.duel) {
      setActiveDuel(res.duel);
      if (res.questions && res.questions.length > 0) setDuelQuestions(res.questions);
      if (res.answers) setDuelAnswers(res.answers);
      if (res.duel.status === "finished") {
        router.refresh();
      }
    }
  }, [router]);

  useEffect(() => {
    if (!activeDuel || activeDuel.status === "finished" || activeDuel.status === "cancelled") {
      return;
    }

    const supabase = createBrowserSupabase();
    const channel = supabase
      .channel(`duel-${activeDuel.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "quiz_duels", filter: `id=eq.${activeDuel.id}` },
        () => {
          void refreshDuel(activeDuel.id);
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "quiz_duel_answers", filter: `duel_id=eq.${activeDuel.id}` },
        () => {
          void refreshDuel(activeDuel.id);
        },
      )
      .subscribe();

    const interval = setInterval(() => {
      void refreshDuel(activeDuel.id);
    }, 2500);

    return () => {
      clearInterval(interval);
      void supabase.removeChannel(channel);
    };
  }, [activeDuel?.id, activeDuel?.status, refreshDuel]);

  // تحديث الغرف المفتوحة في الردهة بالوقت الحقيقي (WebSocket) + احتياطي كل 8 ثوانٍ
  useEffect(() => {
    if (activeDuel || botMatch || tab !== "arena" || !duelsEnabled) return;
    const supabase = createBrowserSupabase();
    const lobbyChannel = supabase
      .channel("realtime-duels-lobby")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "quiz_duels" },
        () => {
          router.refresh();
        },
      )
      .subscribe();

    const lobbyTimer = setInterval(() => {
      router.refresh();
    }, 8000);
    return () => {
      clearInterval(lobbyTimer);
      void supabase.removeChannel(lobbyChannel);
    };
  }, [activeDuel, botMatch, tab, duelsEnabled, router]);

  // تشغيل مؤقت السؤال عند بداية كل سؤال في التحدي الحقيقي أو الفوري
  const isPlayingLiveDuel =
    Boolean(activeDuel && activeDuel.status === "active") &&
    duelQuestions.length > 0 &&
    duelIndex < duelQuestions.length;

  const isPlayingBotMatch = Boolean(botMatch && !botMatch.finished);

  useEffect(() => {
    if (!isPlayingLiveDuel && !isPlayingBotMatch) return;
    const totalMs = (isPlayingLiveDuel
      ? (activeDuel?.seconds_per_question ?? 15)
      : (botMatch?.secondsPerQuestion ?? 15)) * 1000;

    questionStartRef.current = Date.now();
    setTimeLeftMs(totalMs);

    const timer = setInterval(() => {
      const elapsed = Date.now() - questionStartRef.current;
      const remaining = Math.max(0, totalMs - elapsed);
      setTimeLeftMs(remaining);
    }, 100);

    return () => clearInterval(timer);
  }, [
    isPlayingLiveDuel,
    isPlayingBotMatch,
    duelIndex,
    botMatch?.currentIndex,
    activeDuel?.seconds_per_question,
    botMatch?.secondsPerQuestion,
  ]);

  // إرسال إجابة التحدي الحقيقي
  const handleDuelAnswer = useCallback(
    (selectedIdx: number) => {
      if (!activeDuel || duelPicked !== null) return;
      const elapsed = Date.now() - questionStartRef.current;
      setDuelPicked(selectedIdx);

      startTransition(async () => {
        const res = await submitDuelAnswerAction({
          duelId: activeDuel.id,
          questionIndex: duelIndex,
          selectedIndex: selectedIdx,
          responseMs: elapsed,
        });

        if (res.error) {
          setArenaError(res.error);
          return;
        }

        if (res.duel) setActiveDuel(res.duel);
        if (res.answers) setDuelAnswers(res.answers);
        setDuelFeedback({
          correct: Boolean(res.isCorrect),
          points: res.pointsEarned ?? 0,
          ms: elapsed,
        });

        setTimeout(() => {
          questionStartRef.current = Date.now();
          setTimeLeftMs((activeDuel.seconds_per_question ?? 15) * 1000);
          setDuelPicked(null);
          setDuelFeedback(null);
          setDuelIndex((prev) => prev + 1);
        }, 1250);
      });
    },
    [activeDuel, duelPicked, duelIndex],
  );

  // إرسال إجابة التحدي الفوري السريع
  const handleBotAnswer = useCallback(
    (selectedIdx: number) => {
      if (!botMatch || botMatch.finished || botPicked !== null) return;
      const q = botMatch.questions[botMatch.currentIndex];
      const maxMs = botMatch.secondsPerQuestion * 1000;
      const elapsed = Math.max(250, Math.min(Date.now() - questionStartRef.current, maxMs));
      const isCorrect = selectedIdx >= 0 && selectedIdx === q.correctIndex;
      const speedBonus = isCorrect ? Math.round(Math.max(0, 1 - elapsed / maxMs) * 100) : 0;
      const pts = isCorrect ? 100 + speedBonus : 0;

      // محاكاة خصم سريع ومتوازن (دقة ~75% وزمن 3.5-8.5 ثانية)
      const botRight = Math.random() < 0.75;
      const botMs = Math.round(3200 + Math.random() * 5200);
      const botPts = botRight ? 100 + Math.round(Math.max(0, 1 - botMs / maxMs) * 100) : 0;

      setBotPicked(selectedIdx);
      setBotFeedback({ correct: isCorrect, points: pts, ms: elapsed });

      setTimeout(() => {
        questionStartRef.current = Date.now();
        setTimeLeftMs((botMatch.secondsPerQuestion ?? 15) * 1000);
        setBotPicked(null);
        setBotFeedback(null);
        setBotMatch((prev) => {
          if (!prev) return null;
          const nextIdx = prev.currentIndex + 1;
          return {
            ...prev,
            currentIndex: nextIdx,
            myScore: prev.myScore + pts,
            myCorrect: prev.myCorrect + (isCorrect ? 1 : 0),
            myTimeMs: prev.myTimeMs + elapsed,
            botScore: prev.botScore + botPts,
            botCorrect: prev.botCorrect + (botRight ? 1 : 0),
            botTimeMs: prev.botTimeMs + botMs,
            myAnswers: [...prev.myAnswers, { idx: selectedIdx, correct: isCorrect, points: pts, ms: elapsed }],
            finished: nextIdx >= prev.questions.length,
          };
        });
      }, 1200);
    },
    [botMatch, botPicked],
  );

  // انتهاء وقت السؤال تلقائياً
  useEffect(() => {
    if (timeLeftMs > 0) return;
    const totalMs = (isPlayingLiveDuel
      ? (activeDuel?.seconds_per_question ?? 15)
      : (botMatch?.secondsPerQuestion ?? 15)) * 1000;
    if (Date.now() - questionStartRef.current < totalMs - 150) return;
    if (isPlayingLiveDuel && duelPicked === null) {
      handleDuelAnswer(-1);
    } else if (isPlayingBotMatch && botPicked === null) {
      handleBotAnswer(-1);
    }
  }, [
    timeLeftMs,
    isPlayingLiveDuel,
    isPlayingBotMatch,
    duelPicked,
    botPicked,
    activeDuel?.seconds_per_question,
    botMatch?.secondsPerQuestion,
    handleDuelAnswer,
    handleBotAnswer,
  ]);

  function handleCreateDuel() {
    setArenaError(null);
    startTransition(async () => {
      const res = await createDuelAction({
        subjectName: selectedSubject,
        questionCount,
        secondsPerQuestion: secondsPerQ,
      });
      if (res.error) {
        setArenaError(res.error);
        return;
      }
      if (res.duel) {
        setActiveDuel(res.duel);
        setDuelQuestions(res.questions ?? []);
        setDuelAnswers([]);
        setDuelIndex(0);
      }
    });
  }

  function handleJoinDuel(opts: { code?: string; duelId?: string }) {
    setArenaError(null);
    startTransition(async () => {
      const res = await joinDuelAction(opts);
      if (res.error) {
        setArenaError(res.error);
        return;
      }
      if (res.duel) {
        setActiveDuel(res.duel);
        setDuelQuestions(res.questions ?? []);
        setDuelAnswers(res.answers ?? []);
        setDuelIndex(0);
      }
    });
  }

  function startBotSpeedMatch() {
    const pool =
      selectedSubject === "all"
        ? questions
        : questions.filter((q) => q.subject === selectedSubject);
    const chosen = randomizeQuizQuestions(pool.length >= 3 ? pool : questions).slice(
      0,
      Math.min(questionCount, questions.length),
    );

    setBotMatch({
      questions: chosen,
      secondsPerQuestion: secondsPerQ,
      currentIndex: 0,
      myScore: 0,
      myCorrect: 0,
      myTimeMs: 0,
      botScore: 0,
      botCorrect: 0,
      botTimeMs: 0,
      myAnswers: [],
      finished: false,
    });
    setBotPicked(null);
    setBotFeedback(null);
  }

  const myRank = leaderboard.findIndex((e) => e.student_id === currentUserId) + 1;

  return (
    <div className="space-y-6">
      {/* شريط إحصائيات الطالب والكؤوس */}
      <div className="relative overflow-hidden rounded-3xl border border-amber-200/80 bg-gradient-to-l from-amber-500/15 via-brand-600/10 to-emerald-500/10 p-5 shadow-soft dark:border-amber-500/25 dark:from-amber-950/50 dark:via-[#0d1b3a] dark:to-emerald-950/30 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-500/25">
              <Trophy className="size-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  أهلاً {currentUserName}
                </h2>
                {myRank > 0 && (
                  <Badge tone="amber">المركز #{myRank} بالصدارة</Badge>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                تحدّ زملاءك في مواجهات مباشرة — الأسرع والأدق يربح الكأس ويتصدر الكلية!
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <MiniStat icon={<Trophy className="size-4 text-amber-500" />} label="الكؤوس" value={myStats?.trophies ?? 0} />
            <MiniStat icon={<Swords className="size-4 text-brand-600" />} label="الانتصارات" value={myStats?.wins ?? 0} />
            <MiniStat icon={<Zap className="size-4 text-emerald-600" />} label="النقاط" value={myStats?.total_points ?? 0} />
            <MiniStat
              icon={<Timer className="size-4 text-violet-600" />}
              label="معدل السرعة"
              value={myStats?.avg_response_ms ? `${(myStats.avg_response_ms / 1000).toFixed(1)}ث` : "—"}
            />
          </div>
        </div>
      </div>

      {/* التبويبات الرئيسية */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
        {(
          [
            { id: "arena", label: "تحدي طالب ضد طالب (1v1)", icon: Swords },
            { id: "leaderboard", label: `لوحة الصدارة والكؤوس (${leaderboard.length})`, icon: Crown },
            { id: "practice", label: "التدريب الفردي", icon: Sparkles },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition",
              tab === id
                ? "bg-gradient-to-l from-brand-600 to-cyan-600 text-white shadow-md"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* ===================== 1. ساحة التحدي (1 ضد 1) ===================== */}
      {tab === "arena" && (
        <div className="space-y-6">
          {arenaError && (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {arenaError}
            </div>
          )}

          {/* تحدي حقيقي جارٍ أو منتهٍ */}
          {activeDuel ? (
            <LiveDuelView
              duel={activeDuel}
              questions={duelQuestions}
              answers={duelAnswers}
              currentUserId={currentUserId}
              currentIndex={duelIndex}
              picked={duelPicked}
              feedback={duelFeedback}
              timeLeftMs={timeLeftMs}
              copiedCode={copiedCode}
              onCopyCode={() => {
                void navigator.clipboard.writeText(activeDuel.code);
                setCopiedCode(true);
                setTimeout(() => setCopiedCode(false), 1800);
              }}
              onAnswer={handleDuelAnswer}
              onCancel={async () => {
                await cancelDuelAction(activeDuel.id);
                setActiveDuel(null);
              }}
              onExit={() => {
                setActiveDuel(null);
                setDuelQuestions([]);
                setDuelAnswers([]);
                setDuelIndex(0);
              }}
            />
          ) : botMatch ? (
            <BotSpeedMatchView
              match={botMatch}
              currentUserName={currentUserName}
              picked={botPicked}
              feedback={botFeedback}
              timeLeftMs={timeLeftMs}
              onAnswer={handleBotAnswer}
              onRestart={startBotSpeedMatch}
              onExit={() => setBotMatch(null)}
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-5">
              {/* إنشاء تحدي جديد + التحدي الفوري */}
              <Card className="space-y-5 lg:col-span-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
                      <Swords className="size-5 text-brand-600" />
                      ابدأ تحدياً جديداً
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      كل إجابة صحيحة = 100 نقطة + حتى 100 نقطة إضافية لسرعة الاستجابة ⚡
                    </p>
                  </div>
                  <Badge tone="amber">🏆 +1 كأس للفائز</Badge>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="label">المادة</label>
                    <select
                      value={selectedSubject}
                      onChange={(e) => setSelectedSubject(e.target.value)}
                      className="input"
                    >
                      <option value="all">شامل لكل المواد</option>
                      {subjects.map((sub) => (
                        <option key={sub} value={sub}>{sub}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label">عدد الأسئلة</label>
                    <select
                      value={questionCount}
                      onChange={(e) => setQuestionCount(Number(e.target.value))}
                      className="input"
                    >
                      <option value={5}>5 أسئلة (سريع)</option>
                      <option value={7}>7 أسئلة (متوسط)</option>
                      <option value={10}>10 أسئلة (ماراثون)</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">مؤقت السؤال</label>
                    <select
                      value={secondsPerQ}
                      onChange={(e) => setSecondsPerQ(Number(e.target.value))}
                      className="input"
                    >
                      <option value={12}>12 ثانية (سرعة فائقة)</option>
                      <option value={15}>15 ثانية (قياسي)</option>
                      <option value={20}>20 ثانية (مريح)</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Button
                    size="lg"
                    disabled={isPending || !duelsEnabled}
                    onClick={handleCreateDuel}
                    className="w-full"
                  >
                    <Users className="size-4" />
                    إنشاء غرفة تحدي مع زميل
                  </Button>
                  <Button
                    size="lg"
                    variant="secondary"
                    onClick={startBotSpeedMatch}
                    className="w-full border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200"
                  >
                    <Zap className="size-4" />
                    تحدي فوري ضد الزمن ⚡
                  </Button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-200/70 bg-brand-50/50 px-3.5 py-2.5 dark:border-brand-500/20 dark:bg-brand-500/10">
                  <span className="text-xs font-medium text-brand-900 dark:text-brand-200">
                    تتجدد الأسئلة والخيارات عشوائياً وتُستخلص تلقائياً من ملازمك المرفوعة.
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={isPending}
                    onClick={() => handleGenerateFromLectures(selectedSubject)}
                  >
                    <Sparkles className="size-3.5" />
                    توليد أسئلة جديدة من الملازم
                  </Button>
                </div>

                {lectureGenMsg && (
                  <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
                    {lectureGenMsg}
                  </p>
                )}

                {!duelsEnabled && (
                  <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                    تنبيه: الغرف التفاعلية الحية تتطلب تشغيل ملف الهجرة <code>20261208000014_quiz_duels_and_trophies.sql</code> في Supabase، بينما يعمل التحدي الفوري ضد الزمن مباشرةً الآن!
                  </p>
                )}
              </Card>

              {/* الانضمام بكود + الغرف المفتوحة */}
              <Card className="space-y-4 lg:col-span-2">
                <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
                  <Flame className="size-5 text-amber-500" />
                  الانضمام لتحدي زميل
                </h3>

                <div className="flex gap-2">
                  <input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="أدخل كود الغرفة (مثلاً DENT72)"
                    maxLength={8}
                    dir="ltr"
                    className="input flex-1 text-center font-mono font-bold tracking-widest uppercase"
                  />
                  <Button
                    disabled={isPending || joinCode.trim().length < 4 || !duelsEnabled}
                    onClick={() => handleJoinDuel({ code: joinCode })}
                  >
                    دخول
                  </Button>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>التحديات المفتوحة حالياً</span>
                    <Badge tone="brand">{openDuels.length}</Badge>
                  </div>

                  {openDuels.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                      لا توجد غرف مفتوحة حالياً — أنشئ غرفة وشارك الكود مع زميلك!
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {openDuels.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {d.host?.full_name ?? "طالب"}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {d.subject_name} · {d.seconds_per_question}ث/سؤال
                            </p>
                          </div>
                          <Button
                            size="sm"
                            disabled={isPending || d.host_id === currentUserId}
                            onClick={() => handleJoinDuel({ duelId: d.id })}
                          >
                            {d.host_id === currentUserId ? "غرفتك" : "تحدّاه"}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* ===================== 2. لوحة الصدارة والكؤوس ===================== */}
      {tab === "leaderboard" && (
        <div className="space-y-6">
          {leaderboard.length === 0 ? (
            <Card className="py-12 text-center">
              <Trophy className="mx-auto size-12 text-amber-400" />
              <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                منصة التتويج تنتظر أول بطل!
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                أكمل أول تحدي (1 ضد 1) مع زميلك ليتم تسجيل كؤوسك ونقاطك في لوحة الصدارة.
              </p>
            </Card>
          ) : (
            <>
              {/* منصة التتويج الثلاثية */}
              <div className="grid gap-4 md:grid-cols-3">
                {leaderboard.slice(0, 3).map((entry, idx) => {
                  const medals = [
                    { ring: "border-amber-300 bg-gradient-to-b from-amber-50 to-white dark:border-amber-500/40 dark:from-amber-950/40 dark:to-slate-900", badge: "🥇 المركز الأول", iconColor: "text-amber-500" },
                    { ring: "border-slate-300 bg-gradient-to-b from-slate-50 to-white dark:border-slate-600 dark:from-slate-800/70 dark:to-slate-900", badge: "🥈 المركز الثاني", iconColor: "text-slate-400" },
                    { ring: "border-orange-300 bg-gradient-to-b from-orange-50 to-white dark:border-orange-500/40 dark:from-orange-950/30 dark:to-slate-900", badge: "🥉 المركز الثالث", iconColor: "text-orange-500" },
                  ][idx];

                  return (
                    <Card key={entry.student_id} className={cn("relative border-2 text-center", medals.ring)}>
                      <div className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-white shadow-sm dark:bg-slate-800">
                        <Crown className={cn("size-7", medals.iconColor)} />
                      </div>
                      <Badge tone={idx === 0 ? "amber" : "slate"}>{medals.badge}</Badge>
                      <h3 className="mt-2 text-lg font-extrabold text-slate-900 dark:text-white">
                        {entry.full_name}
                      </h3>
                      <p className="text-xs text-slate-500">
                        المرحلة {entry.stage_id ?? "—"} {entry.section ? `· شعبة ${entry.section}` : ""}
                      </p>
                      <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-white/80 p-2.5 text-xs dark:bg-slate-950/50">
                        <div>
                          <p className="text-slate-400">الكؤوس</p>
                          <p className="font-black text-amber-600">{entry.trophies} 🏆</p>
                        </div>
                        <div>
                          <p className="text-slate-400">النقاط</p>
                          <p className="font-black text-brand-600">{entry.total_points}</p>
                        </div>
                        <div>
                          <p className="text-slate-400">السرعة</p>
                          <p className="font-black text-emerald-600">
                            {entry.avg_response_ms ? `${(entry.avg_response_ms / 1000).toFixed(1)}ث` : "—"}
                          </p>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>

              {/* الترتيب الكامل */}
              <Card className="overflow-x-auto p-0">
                <table className="w-full min-w-[540px] text-right text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/80 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/80">
                    <tr>
                      <th className="px-4 py-3">#</th>
                      <th className="px-4 py-3">الطالب</th>
                      <th className="px-4 py-3">الكؤوس 🏆</th>
                      <th className="px-4 py-3">الفوز / التحديات</th>
                      <th className="px-4 py-3">مجموع النقاط</th>
                      <th className="px-4 py-3">معدل السرعة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {leaderboard.map((entry, idx) => (
                      <tr
                        key={entry.student_id}
                        className={cn(
                          entry.student_id === currentUserId && "bg-brand-50/70 dark:bg-brand-500/10",
                        )}
                      >
                        <td className="px-4 py-3 font-black text-slate-700 dark:text-slate-200">{idx + 1}</td>
                        <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                          {entry.full_name}
                          {entry.student_id === currentUserId && (
                            <span className="mr-2 rounded-full bg-brand-600 px-2 py-0.5 text-[10px] text-white">أنت</span>
                          )}
                        </td>
                        <td className="px-4 py-3 font-black text-amber-600">{entry.trophies} 🏆</td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                          {entry.wins} / {entry.duels_played}
                        </td>
                        <td className="px-4 py-3 font-bold text-brand-600">{entry.total_points}</td>
                        <td className="px-4 py-3 text-emerald-600 font-semibold">
                          {entry.avg_response_ms ? `${(entry.avg_response_ms / 1000).toFixed(1)} ث` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            </>
          )}
        </div>
      )}

      {/* ===================== 3. التدريب الفردي ===================== */}
      {tab === "practice" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setPracticeSubject("all");
                  setAnswers({});
                  setSubmitted(false);
                }}
                className={cn(
                  "cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition",
                  practiceSubject === "all"
                    ? "bg-brand-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300",
                )}
              >
                كل المواد ({questions.length})
              </button>
              {subjects.map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => {
                    setPracticeSubject(sub);
                    setAnswers({});
                    setSubmitted(false);
                  }}
                  className={cn(
                    "cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold transition",
                    practiceSubject === sub
                      ? "bg-brand-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300",
                  )}
                >
                  {sub}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={isPending}
                onClick={() => handleGenerateFromLectures(practiceSubject)}
              >
                <Sparkles className="size-3.5" /> استخلاص من الملازم
              </Button>
              <Button
                type="button"
                size="sm"
                variant="white"
                onClick={() => {
                  setAnswers({});
                  setSubmitted(false);
                  setPracticeSeed((s) => s + 1);
                }}
              >
                <RotateCcw className="size-3.5" /> خلط الأسئلة والخيارات
              </Button>
            </div>
          </div>

          {lectureGenMsg && (
            <p className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
              {lectureGenMsg}
            </p>
          )}

          {submitted && (
            <Card className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-l from-brand-600 to-brand-900 text-white">
              <div>
                <p className="text-sm text-brand-100">نتيجتك في التدريب الفردي</p>
                <p className="mt-1 text-3xl font-bold">
                  {practiceQuestions.filter((q) => answers[q.id] === q.correctIndex).length} / {practiceQuestions.length}
                </p>
              </div>
              <Button
                variant="white"
                onClick={() => {
                  setAnswers({});
                  setSubmitted(false);
                }}
              >
                <RotateCcw className="size-4" /> إعادة التدريب
              </Button>
            </Card>
          )}

          <div className="space-y-4">
            {practiceQuestions.map((q, idx) => {
              const picked = answers[q.id];
              return (
                <Card key={q.id} className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {idx + 1}. {q.question}
                    </h3>
                    <Badge tone="brand">{q.subject}</Badge>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const isPicked = picked === optIdx;
                      const isRight = q.correctIndex === optIdx;

                      let style = "border-slate-200 bg-white hover:border-brand-300 dark:border-slate-700 dark:bg-slate-900";
                      if (submitted) {
                        if (isRight) style = "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/15 dark:text-emerald-200";
                        else if (isPicked) style = "border-red-400 bg-red-50 text-red-900 dark:bg-red-500/15 dark:text-red-200";
                      } else if (isPicked) {
                        style = "border-brand-600 bg-brand-50 text-brand-900 ring-2 ring-brand-100 dark:bg-brand-500/20 dark:text-brand-100";
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={submitted}
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          className={cn(
                            "flex cursor-pointer items-center justify-between rounded-xl border p-3.5 text-right text-sm font-medium transition",
                            style,
                          )}
                        >
                          <span>{opt}</span>
                          {submitted && isRight && <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />}
                          {submitted && isPicked && !isRight && <XCircle className="size-4 shrink-0 text-red-600" />}
                        </button>
                      );
                    })}
                  </div>

                  {submitted && (
                    <p className="rounded-xl bg-brand-50/70 p-3 text-xs leading-6 text-slate-700 dark:bg-brand-500/10 dark:text-slate-300">
                      <strong>التوضيح العلمي:</strong> {q.explanation}
                    </p>
                  )}
                </Card>
              );
            })}
          </div>

          {!submitted && practiceQuestions.length > 0 && (
            <Button
              size="lg"
              className="w-full"
              disabled={Object.keys(answers).length < practiceQuestions.length}
              onClick={() => setSubmitted(true)}
            >
              تصحيح الإجابات ({Object.keys(answers).length} / {practiceQuestions.length})
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function MiniStat({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-2xl border border-white/70 bg-white/85 px-3.5 py-2.5 text-center shadow-sm backdrop-blur dark:border-slate-700/80 dark:bg-slate-900/80">
      <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
        {icon}
        <span>{label}</span>
      </div>
      <p className="mt-0.5 text-base font-black text-slate-900 dark:text-white">{value}</p>
    </div>
  );
}

function CountdownBar({ timeLeftMs, totalMs }: { timeLeftMs: number; totalMs: number }) {
  const pct = Math.max(0, Math.min(100, (timeLeftMs / totalMs) * 100));
  const secs = (timeLeftMs / 1000).toFixed(1);
  const urgent = pct < 30;
  const warn = pct >= 30 && pct < 60;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
          <Clock className={cn("size-4", urgent ? "animate-pulse text-red-500" : "text-brand-600")} />
          الوقت المتبقي للسرعة القصوى
        </span>
        <span
          dir="ltr"
          className={cn(
            "rounded-full px-2.5 py-0.5 font-mono text-xs font-black",
            urgent
              ? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300"
              : warn
                ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                : "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
          )}
        >
          {secs}s
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-100",
            urgent ? "bg-red-500" : warn ? "bg-amber-500" : "bg-gradient-to-l from-emerald-500 to-cyan-500",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function LiveDuelView({
  duel,
  questions,
  answers,
  currentUserId,
  currentIndex,
  picked,
  feedback,
  timeLeftMs,
  copiedCode,
  onCopyCode,
  onAnswer,
  onCancel,
  onExit,
}: {
  duel: DuelRoom;
  questions: QuizQuestion[];
  answers: DuelAnswerRow[];
  currentUserId: string;
  currentIndex: number;
  picked: number | null;
  feedback: { correct: boolean; points: number; ms: number } | null;
  timeLeftMs: number;
  copiedCode: boolean;
  onCopyCode: () => void;
  onAnswer: (idx: number) => void;
  onCancel: () => Promise<void>;
  onExit: () => void;
}) {
  const isHost = duel.host_id === currentUserId;
  const myScore = isHost ? duel.host_score : duel.guest_score;
  const oppScore = isHost ? duel.guest_score : duel.host_score;
  const myCorrect = isHost ? duel.host_correct : duel.guest_correct;
  const oppCorrect = isHost ? duel.guest_correct : duel.host_correct;
  const myTime = isHost ? duel.host_time_ms : duel.guest_time_ms;
  const oppTime = isHost ? duel.guest_time_ms : duel.host_time_ms;
  const oppName = isHost ? (duel.guest?.full_name ?? "بانتظار الخصم...") : (duel.host?.full_name ?? "المضيف");
  const myName = isHost ? (duel.host?.full_name ?? "أنت") : (duel.guest?.full_name ?? "أنت");

  // 1) غرفة الانتظار
  if (duel.status === "waiting") {
    return (
      <Card className="mx-auto max-w-xl space-y-5 text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-3xl bg-brand-50 text-brand-600 dark:bg-brand-500/15">
          <Users className="size-8 animate-pulse" />
        </div>
        <div>
          <Badge tone="amber">بانتظار دخول زميلك</Badge>
          <h3 className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white">
            شارك كود التحدي مع زميلك
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            {duel.subject_name} · {questions.length} أسئلة · {duel.seconds_per_question} ثانية لكل سؤال
          </p>
        </div>

        <div className="flex items-center justify-center gap-3">
          <div
            dir="ltr"
            className="rounded-2xl border-2 border-dashed border-brand-400 bg-brand-50/70 px-6 py-3 font-mono text-2xl font-black tracking-[0.25em] text-brand-800 dark:bg-brand-500/15 dark:text-brand-200"
          >
            {duel.code}
          </div>
          <Button variant="secondary" onClick={onCopyCode}>
            <Copy className="size-4" />
            {copiedCode ? "تم النسخ ✓" : "نسخ"}
          </Button>
        </div>

        <Button variant="ghost" onClick={onCancel} className="text-red-600 hover:bg-red-50">
          إلغاء الغرفة والعودة
        </Button>
      </Card>
    );
  }

  const finishedLocal = currentIndex >= questions.length || duel.status === "finished";

  // 2) شاشة النتيجة النهائية (أو انتظار إنهاء الخصم)
  if (finishedLocal) {
    const iWon = duel.winner_id === currentUserId;
    const waitingOpp = duel.status !== "finished";

    return (
      <Card className="space-y-6">
        <div
          className={cn(
            "rounded-3xl p-6 text-center text-white",
            waitingOpp
              ? "bg-gradient-to-l from-brand-700 to-slate-900"
              : iWon
                ? "bg-gradient-to-l from-amber-500 via-orange-500 to-brand-700"
                : duel.is_draw
                  ? "bg-gradient-to-l from-cyan-600 to-brand-800"
                  : "bg-gradient-to-l from-slate-700 to-slate-900",
          )}
        >
          <div className="mx-auto mb-3 grid size-16 place-items-center rounded-3xl bg-white/20 backdrop-blur">
            {waitingOpp ? (
              <Clock className="size-8 animate-spin" />
            ) : iWon ? (
              <Trophy className="size-9 text-amber-200" />
            ) : (
              <Medal className="size-8" />
            )}
          </div>
          <h3 className="text-2xl font-black">
            {waitingOpp
              ? "أنهيت أسئلتك! بانتظار إنهاء زميلك..."
              : iWon
                ? "مبروك! فزت بالتحدي وحصدت +1 كأس 🏆"
                : duel.is_draw
                  ? "تعادل مثير في النقاط والسرعة! 🤝"
                  : `فاز ${oppName} في هذه الجولة`}
          </h3>
          <div className="mt-5 grid grid-cols-2 gap-4 rounded-2xl bg-white/15 p-4 text-sm backdrop-blur">
            <div>
              <p className="text-xs text-white/80">{myName} (أنت)</p>
              <p className="mt-1 text-2xl font-black">{myScore} نقطة</p>
              <p className="text-xs text-white/80">
                صحيح: {myCorrect}/{questions.length} · {(myTime / 1000).toFixed(1)} ث
              </p>
            </div>
            <div>
              <p className="text-xs text-white/80">{oppName}</p>
              <p className="mt-1 text-2xl font-black">{oppScore} نقطة</p>
              <p className="text-xs text-white/80">
                صحيح: {oppCorrect}/{questions.length} · {(oppTime / 1000).toFixed(1)} ث
              </p>
            </div>
          </div>
        </div>

        <Button size="lg" className="w-full" onClick={onExit}>
          العودة لساحة التحدي
        </Button>
      </Card>
    );
  }

  // 3) شاشة السؤال المباشر
  const q = questions[currentIndex];
  const myAnswerCount = answers.filter((a) => a.player_id === currentUserId).length;
  const oppId = isHost ? duel.guest_id : duel.host_id;
  const oppAnswerCount = oppId ? answers.filter((a) => a.player_id === oppId).length : 0;

  return (
    <div className="space-y-4">
      {/* لوحة VS الحية */}
      <Card className="bg-gradient-to-l from-slate-900 via-brand-950 to-slate-900 p-4 text-white">
        <div className="grid grid-cols-3 items-center gap-2 text-center">
          <div>
            <p className="truncate text-xs text-cyan-300">{myName} (أنت)</p>
            <p className="text-2xl font-black">{myScore}</p>
            <p className="text-[11px] text-slate-300">السؤال {Math.min(myAnswerCount + 1, questions.length)}/{questions.length}</p>
          </div>
          <div className="flex flex-col items-center">
            <span className="rounded-full bg-amber-400/20 px-3 py-1 text-xs font-black text-amber-300">VS</span>
            <span className="mt-1 text-[11px] text-slate-300">سؤال {currentIndex + 1} من {questions.length}</span>
          </div>
          <div>
            <p className="truncate text-xs text-emerald-300">{oppName}</p>
            <p className="text-2xl font-black">{oppScore}</p>
            <p className="text-[11px] text-slate-300">أجاب {oppAnswerCount}/{questions.length}</p>
          </div>
        </div>
      </Card>

      <Card className="space-y-5">
        <CountdownBar timeLeftMs={timeLeftMs} totalMs={duel.seconds_per_question * 1000} />

        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {currentIndex + 1}. {q.question}
          </h3>
          <Badge tone="brand">{q.subject}</Badge>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {q.options.map((opt, optIdx) => {
            const isPicked = picked === optIdx;
            const isRight = q.correctIndex === optIdx;
            let cls = "border-slate-200 bg-white hover:border-brand-400 dark:border-slate-700 dark:bg-slate-900";
            if (picked !== null) {
              if (isRight) cls = "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200";
              else if (isPicked) cls = "border-red-400 bg-red-50 text-red-900 dark:bg-red-500/20 dark:text-red-200";
            }

            return (
              <button
                key={optIdx}
                type="button"
                disabled={picked !== null}
                onClick={() => onAnswer(optIdx)}
                className={cn(
                  "flex cursor-pointer items-center justify-between rounded-2xl border-2 p-4 text-right text-sm font-bold transition",
                  cls,
                )}
              >
                <span>{opt}</span>
                {picked !== null && isRight && <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />}
                {picked !== null && isPicked && !isRight && <XCircle className="size-5 shrink-0 text-red-600" />}
              </button>
            );
          })}
        </div>

        {feedback && (
          <div
            className={cn(
              "rounded-2xl px-4 py-3 text-sm font-bold",
              feedback.correct
                ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200"
                : "bg-red-50 text-red-800 dark:bg-red-500/15 dark:text-red-200",
            )}
          >
            {feedback.correct
              ? `إجابة صحيحة! ⚡ +${feedback.points} نقطة (خلال ${(feedback.ms / 1000).toFixed(1)} ث)`
              : "إجابة غير صحيحة — شد حيلك في السؤال القادم!"}
          </div>
        )}
      </Card>
    </div>
  );
}

function BotSpeedMatchView({
  match,
  currentUserName,
  picked,
  feedback,
  timeLeftMs,
  onAnswer,
  onRestart,
  onExit,
}: {
  match: BotMatchState;
  currentUserName: string;
  picked: number | null;
  feedback: { correct: boolean; points: number; ms: number } | null;
  timeLeftMs: number;
  onAnswer: (idx: number) => void;
  onRestart: () => void;
  onExit: () => void;
}) {
  if (match.finished) {
    const won =
      match.myScore > match.botScore ||
      (match.myScore === match.botScore && match.myTimeMs < match.botTimeMs);

    return (
      <Card className="space-y-6">
        <div
          className={cn(
            "rounded-3xl p-6 text-center text-white",
            won ? "bg-gradient-to-l from-emerald-600 to-brand-700" : "bg-gradient-to-l from-slate-700 to-slate-900",
          )}
        >
          <Award className="mx-auto mb-2 size-12 text-amber-300" />
          <h3 className="text-2xl font-black">
            {won ? "تفوّقت في تحدي السرعة! ⚡" : "انتهت جولة التحدي السريع"}
          </h3>
          <p className="mt-1 text-xs text-white/80">
            لجمع الكؤوس الرسمية والتصدر على زملائك، أنشئ غرفة 1 ضد 1 وتحدّ زملاء مرحلتك!
          </p>
          <div className="mt-5 grid grid-cols-2 gap-4 rounded-2xl bg-white/15 p-4 text-sm">
            <div>
              <p className="text-xs text-white/80">{currentUserName}</p>
              <p className="mt-1 text-2xl font-black">{match.myScore} نقطة</p>
              <p className="text-xs">صحيح: {match.myCorrect}/{match.questions.length} · {(match.myTimeMs / 1000).toFixed(1)}ث</p>
            </div>
            <div>
              <p className="text-xs text-white/80">الخصم التدريبي ⚡</p>
              <p className="mt-1 text-2xl font-black">{match.botScore} نقطة</p>
              <p className="text-xs">صحيح: {match.botCorrect}/{match.questions.length} · {(match.botTimeMs / 1000).toFixed(1)}ث</p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button size="lg" className="flex-1" onClick={onRestart}>
            <Play className="size-4" /> جولة سريعة أخرى
          </Button>
          <Button size="lg" variant="secondary" className="flex-1" onClick={onExit}>
            العودة لساحة التحدي
          </Button>
        </div>
      </Card>
    );
  }

  const q = match.questions[match.currentIndex];
  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-l from-slate-900 via-brand-950 to-slate-900 p-4 text-white">
        <div className="grid grid-cols-3 items-center text-center">
          <div>
            <p className="truncate text-xs text-cyan-300">{currentUserName}</p>
            <p className="text-2xl font-black">{match.myScore}</p>
          </div>
          <div>
            <span className="rounded-full bg-emerald-400/20 px-3 py-1 text-xs font-black text-emerald-300">
              {match.currentIndex + 1} / {match.questions.length}
            </span>
          </div>
          <div>
            <p className="text-xs text-amber-300">الخصم التدريبي ⚡</p>
            <p className="text-2xl font-black">{match.botScore}</p>
          </div>
        </div>
      </Card>

      <Card className="space-y-5">
        <CountdownBar timeLeftMs={timeLeftMs} totalMs={match.secondsPerQuestion * 1000} />

        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
            {match.currentIndex + 1}. {q.question}
          </h3>
          <Badge tone="brand">{q.subject}</Badge>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {q.options.map((opt, optIdx) => {
            const isPicked = picked === optIdx;
            const isRight = q.correctIndex === optIdx;
            let cls = "border-slate-200 bg-white hover:border-brand-400 dark:border-slate-700 dark:bg-slate-900";
            if (picked !== null) {
              if (isRight) cls = "border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200";
              else if (isPicked) cls = "border-red-400 bg-red-50 text-red-900 dark:bg-red-500/20 dark:text-red-200";
            }

            return (
              <button
                key={optIdx}
                type="button"
                disabled={picked !== null}
                onClick={() => onAnswer(optIdx)}
                className={cn(
                  "flex cursor-pointer items-center justify-between rounded-2xl border-2 p-4 text-right text-sm font-bold transition",
                  cls,
                )}
              >
                <span>{opt}</span>
                {picked !== null && isRight && <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />}
                {picked !== null && isPicked && !isRight && <XCircle className="size-5 shrink-0 text-red-600" />}
              </button>
            );
          })}
        </div>

        {feedback && (
          <div
            className={cn(
              "rounded-2xl px-4 py-3 text-sm font-bold",
              feedback.correct
                ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200"
                : "bg-red-50 text-red-800 dark:bg-red-500/15 dark:text-red-200",
            )}
          >
            {feedback.correct
              ? `سرعة رائعة! ⚡ +${feedback.points} نقطة (${(feedback.ms / 1000).toFixed(1)}ث)`
              : `التوضيح: ${q.explanation}`}
          </div>
        )}
      </Card>
    </div>
  );
}
