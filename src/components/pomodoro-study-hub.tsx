"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  Flame,
  GraduationCap,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  Timer,
  Trophy,
  Zap,
} from "lucide-react";
import { Badge, Card, StatCard } from "@/components/ui/card";
import { Button, buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type {
  PomodoroPreset,
  StudentBehaviorReport,
  TutorPracticeMcq,
  TutorResponsePayload,
} from "@/lib/student-behavior-ai";

interface ChatEntry {
  id: string;
  role: "user" | "assistant";
  text: string;
  matchedLectures?: TutorResponsePayload["matchedLectures"];
  practiceMcq?: TutorPracticeMcq | null;
  activatedSkills?: TutorResponsePayload["activatedSkills"];
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.55);
  } catch {
    // ignore audio restrictions
  }
}

export function PomodoroStudyHub({
  initialReport,
  presets,
  isDemo,
}: {
  initialReport: StudentBehaviorReport;
  presets: PomodoroPreset[];
  isDemo: boolean;
}) {
  const [report, setReport] = useState<StudentBehaviorReport>(initialReport);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(presets[0]?.id ?? "classic_25_5");
  const activePreset = presets.find((p) => p.id === selectedPresetId) ?? presets[0];

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    initialReport.topPick?.subjectId ?? initialReport.subjects[0]?.id ?? "",
  );
  const [phase, setPhase] = useState<"focus" | "break">("focus");
  const [secondsLeft, setSecondsLeft] = useState<number>((activePreset?.focusMin ?? 25) * 60);
  const [running, setRunning] = useState<boolean>(false);
  const [pomoToast, setPomoToast] = useState<string | null>(null);
  const [savingPomo, setSavingPomo] = useState(false);

  // Tutor state
  const [tutorQuestion, setTutorQuestion] = useState("");
  const [tutorLoading, setTutorLoading] = useState(false);
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});
  const [chatLog, setChatLog] = useState<ChatEntry[]>([
    {
      id: "welcome",
      role: "assistant",
      text: initialReport.topPick
        ? `أهلاً بك! قرأت سلوكك الدراسي ولاحظت أن الأولوية الآن لمادة «${initialReport.topPick.subjectName}».\nشغّل مؤقت بومودورو واضغط «ابدأ» أو اسألني أي سؤال لشرح المفاهيم وتوليد اختبار سريع لك.`
        : "أهلاً بك! أنا معلمك الذكي — اختر مادة وابدأ مؤقت بومودورو 25 دقيقة أو اسألني في أي محاضرة.",
    },
  ]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const selectedSubject = report.subjects.find((s) => s.id === selectedSubjectId) ?? report.subjects[0] ?? null;

  const completeFocusCycle = useCallback(
    async (minutesCompleted: number) => {
      if (savingPomo) return;
      setSavingPomo(true);
      try {
        const res = await fetch("/api/ai/study", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "complete_pomodoro",
            subjectId: selectedSubject?.id ?? null,
            subjectName: selectedSubject?.name ?? "مذاكرة عامة",
            minutes: minutesCompleted,
            mode: activePreset?.id ?? "classic_25_5",
          }),
        });
        const data = (await res.json()) as { ok?: boolean; report?: StudentBehaviorReport; xpEarned?: number };
        if (data.report) setReport(data.report);
        setPomoToast(
          isDemo
            ? "تمت المحاكاة في الوضع التجريبي ✓"
            : `أحسنت! تم احتساب ${minutesCompleted} دقيقة بومودورو لـ ${selectedSubject?.name ?? "المادة"} (+${data.xpEarned ?? 20} XP)`,
        );
      } catch {
        setPomoToast("تعذر حفظ الجلسة، تحقق من الاتصال.");
      } finally {
        setSavingPomo(false);
      }
    },
    [activePreset?.id, isDemo, savingPomo, selectedSubject],
  );

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playGentleChime();
          if (phase === "focus") {
            void completeFocusCycle(activePreset?.focusMin ?? 25);
            setPhase("break");
            return (activePreset?.breakMin ?? 5) * 60;
          }
          setPhase("focus");
          return (activePreset?.focusMin ?? 25) * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activePreset, completeFocusCycle, phase, running]);

  function handlePresetChange(presetId: string) {
    const found = presets.find((p) => p.id === presetId);
    if (!found) return;
    setSelectedPresetId(presetId);
    setRunning(false);
    setPhase("focus");
    setSecondsLeft(found.focusMin * 60);
  }

  function handleResetTimer() {
    setRunning(false);
    setSecondsLeft((phase === "focus" ? activePreset?.focusMin ?? 25 : activePreset?.breakMin ?? 5) * 60);
  }

  function handleStartForSubject(subjectId: string) {
    setSelectedSubjectId(subjectId);
    setPhase("focus");
    setSecondsLeft((activePreset?.focusMin ?? 25) * 60);
    setRunning(true);
    setPomoToast(null);
  }

  async function handleClaimChallenge(challengeId: string) {
    const res = await fetch("/api/ai/study", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "claim_challenge", challengeId }),
    });
    const data = (await res.json()) as { report?: StudentBehaviorReport; error?: string };
    if (data.report) setReport(data.report);
    if (data.error) setPomoToast(data.error);
  }

  async function handleAskTutor(e?: React.FormEvent, customPrompt?: string) {
    if (e) e.preventDefault();
    const q = (customPrompt ?? tutorQuestion).trim();
    if (q.length < 2 || tutorLoading) return;

    const userMsg: ChatEntry = { id: `u-${Date.now()}`, role: "user", text: q };
    setChatLog((prev) => [...prev, userMsg]);
    if (!customPrompt) setTutorQuestion("");
    setTutorLoading(true);

    try {
      const res = await fetch("/api/ai/study", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "tutor_ask",
          question: q,
          subjectId: selectedSubject?.id ?? null,
          subjectName: selectedSubject?.name ?? null,
        }),
      });
      const data = (await res.json()) as {
        tutor?: TutorResponsePayload;
        report?: StudentBehaviorReport;
        error?: string;
      };
      if (data.report) setReport(data.report);

      if (data.tutor) {
        const aiMsg: ChatEntry = {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.tutor.replyAr,
          matchedLectures: data.tutor.matchedLectures,
          practiceMcq: data.tutor.practiceMcq,
          activatedSkills: data.tutor.activatedSkills,
        };
        setChatLog((prev) => [...prev, aiMsg]);
      } else {
        setChatLog((prev) => [
          ...prev,
          { id: `e-${Date.now()}`, role: "assistant", text: data.error ?? "تعذر الحصول على إجابة." },
        ]);
      }
    } catch {
      setChatLog((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: "assistant", text: "حدث خطأ أثناء الاتصال بالمعلم الذكي." },
      ]);
    } finally {
      setTutorLoading(false);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 120);
    }
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const totalTargetSec = (phase === "focus" ? activePreset?.focusMin ?? 25 : activePreset?.breakMin ?? 5) * 60;
  const pctDone = totalTargetSec > 0 ? Math.round(((totalTargetSec - secondsLeft) / totalTargetSec) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* ملخص السلوك والأرقام */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-l from-slate-950 via-brand-900 to-cyan-900 p-5 text-white shadow-xl sm:p-7">
        <div className="pointer-events-none absolute -top-20 -left-16 size-64 rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/30 bg-cyan-400/15 px-3 py-1 text-xs font-bold text-cyan-200">
                <BrainCircuit className="size-3.5" /> قارئ سلوك الطالب ({report.skillsCount} مهارة)
              </span>
              <Badge tone="amber" className="bg-amber-400/20 text-amber-200 ring-amber-300/30">
                {report.behaviorProfile}
              </Badge>
            </div>
            <h2 className="text-xl font-black sm:text-2xl">تحليل الذكاء الاصطناعي لمسارك الدراسي اليوم</h2>
            <p className="text-xs leading-6 text-slate-200 sm:text-sm">{report.behaviorSummaryAr}</p>
          </div>
          <div className="grid grid-cols-3 gap-2.5 rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur">
            <div>
              <p className="text-xl font-black text-cyan-300">{report.xp}</p>
              <p className="text-[11px] text-slate-200">نقاط الخبرة XP</p>
            </div>
            <div>
              <p className="text-xl font-black text-amber-300">{report.streakDays}</p>
              <p className="text-[11px] text-slate-200">أيام متواصلة</p>
            </div>
            <div>
              <p className="text-xl font-black text-emerald-300">{report.todayFocusMinutes} د</p>
              <p className="text-[11px] text-slate-200">تركيز اليوم</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="brand" label="دقائق بومودورو الكلية" value={report.totalFocusMinutes} icon={<Timer className="size-6" />} />
        <StatCard tone="green" label="جلسات منجزة" value={report.pomodorosCompleted} icon={<Flame className="size-6" />} />
        <StatCard
          tone="violet"
          label="ملازم منجزة"
          value={`${report.studiedCount}/${report.totalLecturesCount}`}
          icon={<BookOpen className="size-6" />}
        />
        <StatCard
          tone="amber"
          label="تحديات مكتملة"
          value={report.challenges.filter((c) => c.completed).length}
          icon={<Trophy className="size-6" />}
        />
      </div>

      {/* الشبكة الرئيسية: بومودورو + مقترحات المواد */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* مؤقت بومودورو */}
        <Card className="lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
              <Timer className="size-5 text-rose-500" /> مؤقت الدراسة (نظام بومودورو)
            </h3>
            <Badge tone={phase === "focus" ? "red" : "green"}>
              {phase === "focus" ? "تركيز عميق" : "استراحة قصيرة"}
            </Badge>
          </div>

          <div className="mt-4 space-y-3">
            <div>
              <label className="label text-xs">المادة المختارة للجلسة</label>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="input text-xs font-bold"
              >
                {report.subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.courseType === "practical" ? "عملي" : "نظري"})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {presets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePresetChange(p.id)}
                  className={cn(
                    "cursor-pointer rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition",
                    selectedPresetId === p.id
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
                  )}
                >
                  {p.labelAr}
                </button>
              ))}
            </div>

            <div className="rounded-3xl border border-slate-200/80 bg-slate-50 p-5 text-center dark:border-slate-800 dark:bg-slate-950/60">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {phase === "focus" ? "ركّز الآن بدون مقاطعات هاتف" : "وقت الاستراحة — أرح عينيك"}
              </p>
              <p className="my-3 font-mono text-5xl font-black tracking-wider text-slate-900 tabular-nums dark:text-white">
                {mm}:{ss}
              </p>
              <div className="mx-auto mb-4 h-2 max-w-xs overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={cn("h-full transition-all", phase === "focus" ? "bg-rose-500" : "bg-emerald-500")}
                  style={{ width: `${pctDone}%` }}
                />
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <Button type="button" onClick={() => setRunning((r) => !r)}>
                  {running ? <Pause className="size-4" /> : <Play className="size-4" />}
                  {running ? "إيقاف مؤقت" : "بدء الجلسة"}
                </Button>
                <Button type="button" variant="white" onClick={handleResetTimer}>
                  <RotateCcw className="size-4" /> تصفير
                </Button>
                {phase === "focus" && (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={savingPomo}
                    onClick={() => void completeFocusCycle(Math.max(5, Math.round((totalTargetSec - secondsLeft) / 60) || activePreset.focusMin))}
                  >
                    <CheckCircle2 className="size-4" /> حفظ وإتمام
                  </Button>
                )}
              </div>
            </div>

            {pomoToast && (
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">
                {pomoToast}
              </p>
            )}
          </div>
        </Card>

        {/* مقترحات الذكاء للمواد */}
        <Card className="lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
              <Target className="size-5 text-brand-600" /> ماذا تدرس الآن؟ (مرتّب حسب سلوكك)
            </h3>
            <span className="text-xs text-slate-500">يجمع الغيابات + الامتحانات + نسبة الملازم</span>
          </div>

          <div className="mt-4 space-y-3">
            {report.recommendations.map((rec, i) => (
              <div
                key={rec.subjectId}
                className={cn(
                  "rounded-2xl border p-3.5 transition",
                  i === 0
                    ? "border-brand-300 bg-brand-50/50 dark:border-brand-500/40 dark:bg-brand-500/10"
                    : "border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900/60",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="grid size-6 place-items-center rounded-full bg-brand-600 text-xs font-black text-white">
                      {i + 1}
                    </span>
                    <h4 className="font-extrabold text-slate-900 dark:text-white">{rec.subjectName}</h4>
                    <Badge tone={rec.courseType === "practical" ? "green" : "brand"}>
                      {rec.courseType === "practical" ? "عملي" : "نظري"}
                    </Badge>
                    <Badge tone="slate">إنجاز {rec.completionPct}%</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button type="button" size="sm" onClick={() => handleStartForSubject(rec.subjectId)}>
                      <Timer className="size-3.5" /> بومودورو ({rec.recommendedPomodoros * 25}د)
                    </Button>
                    <Link href={`/student/subjects/${rec.subjectId}`} className={buttonClass("white", "sm")}>
                      الملازم ←
                    </Link>
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{rec.reasons.join(" · ")}</p>
                <p className="mt-1 text-xs font-bold text-brand-700 dark:text-brand-300">💡 {rec.nextAction}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* تحديات الدراسة */}
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
            <Trophy className="size-5 text-amber-500" /> تحديات الدراسة اليومية والأسبوعية
          </h3>
          <Link href="/student/quizzes" className="text-xs font-bold text-brand-600 hover:underline">
            الانتقال لتحدي 1 ضد 1 وبنك الأسئلة ←
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {report.challenges.map((ch) => {
            const pct = ch.target > 0 ? Math.min(100, Math.round((ch.progress / ch.target) * 100)) : 0;
            return (
              <div
                key={ch.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <Badge tone={ch.completed ? "green" : "amber"}>+{ch.xp} XP</Badge>
                    <span className="text-[11px] font-bold text-slate-500">
                      {ch.progress}/{ch.target}
                    </span>
                  </div>
                  <h4 className="mt-2 text-sm font-extrabold text-slate-900 dark:text-white">{ch.title}</h4>
                  <p className="mt-1 text-[11px] leading-5 text-slate-500 dark:text-slate-400">{ch.desc}</p>
                </div>
                <div className="mt-3 space-y-2">
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className={cn("h-full transition-all", ch.completed ? "bg-emerald-500" : "bg-brand-500")}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {ch.claimed ? (
                    <span className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-emerald-100 py-1.5 text-[11px] font-bold text-emerald-700">
                      <Award className="size-3.5" /> تم استلام المكافأة ✓
                    </span>
                  ) : ch.completed ? (
                    <Button type="button" size="sm" className="w-full" onClick={() => void handleClaimChallenge(ch.id)}>
                      <Zap className="size-3.5" /> استلام +{ch.xp} XP
                    </Button>
                  ) : (
                    <span className="block text-center text-[11px] font-semibold text-slate-400">قيد التقدّم...</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* المعلم الدراسي التفاعلي */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
              <GraduationCap className="size-5 text-indigo-600" /> المعلم الذكي — يدرّسك ويختبرك مباشرة
            </h3>
            <p className="text-xs text-slate-500">
              مربوط بملازمك، بنك الأسئلة المعتمد، والـ {report.skillsCount} مهارة طبية مع سؤال تدريبي بعد كل شرح
            </p>
          </div>
          {selectedSubject && <Badge tone="brand">السياق الحالي: {selectedSubject.name}</Badge>}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {[
            "شنو أدرس الآن حسب سلوكي؟",
            "اشرحلي TMJ وعضلات المضغ",
            "ما الفرق بين Enamel و Dentin؟",
            "اشرحلي زمن النزف والتخثر واختبرني",
            "أعطني خطة مراجعة بنظام بومودورو",
          ].map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => void handleAskTutor(undefined, prompt)}
              className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <Sparkles className="mr-1 inline size-3 text-brand-500" /> {prompt}
            </button>
          ))}
        </div>

        <div className="mt-4 max-h-96 space-y-3 overflow-y-auto rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
          {chatLog.map((item) => (
            <div
              key={item.id}
              className={cn(
                "rounded-2xl p-3.5 text-sm leading-7 whitespace-pre-line",
                item.role === "user"
                  ? "mr-auto max-w-xl bg-brand-600 text-white"
                  : "ml-auto max-w-3xl border border-slate-200 bg-white text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100",
              )}
            >
              <p>{item.text}</p>

              {item.matchedLectures && item.matchedLectures.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.matchedLectures.map((l) => (
                    <Link
                      key={l.id}
                      href={`/student/subjects/${l.subjectId}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700 hover:bg-brand-100"
                    >
                      <BookOpen className="size-3" /> {l.title} ({l.subjectName})
                    </Link>
                  ))}
                </div>
              )}

              {item.practiceMcq && (
                <div className="mt-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/60 p-3 text-xs dark:border-indigo-500/30 dark:bg-indigo-500/10">
                  <p className="font-extrabold text-indigo-900 dark:text-indigo-200">
                    📝 اختبر فهمك فوراً ({item.practiceMcq.subjectName}):
                  </p>
                  <p className="mt-1 font-bold text-slate-900 dark:text-white">{item.practiceMcq.question}</p>
                  <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {item.practiceMcq.options.map((opt, idx) => {
                      const picked = mcqAnswers[item.id];
                      const answered = picked !== undefined;
                      const isCorrect = idx === item.practiceMcq!.correctIndex;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setMcqAnswers((prev) => ({ ...prev, [item.id]: idx }))}
                          className={cn(
                            "cursor-pointer rounded-xl border px-3 py-2 text-right font-semibold transition",
                            !answered && "border-slate-200 bg-white hover:border-brand-400 dark:border-slate-700 dark:bg-slate-900",
                            answered && isCorrect && "border-emerald-500 bg-emerald-100 text-emerald-900",
                            answered && picked === idx && !isCorrect && "border-rose-500 bg-rose-100 text-rose-900",
                          )}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {mcqAnswers[item.id] !== undefined && item.practiceMcq.explanation && (
                    <p className="mt-2 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      💡 التفسير: {item.practiceMcq.explanation}
                    </p>
                  )}
                </div>
              )}

              {item.activatedSkills && item.activatedSkills.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {item.activatedSkills.map((sk) => (
                    <span key={sk.id} className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      {sk.id} · {sk.nameAr}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
          <div ref={chatEndRef} />
        </div>

        <form onSubmit={(e) => void handleAskTutor(e)} className="mt-3 flex gap-2">
          <input
            type="text"
            value={tutorQuestion}
            onChange={(e) => setTutorQuestion(e.target.value)}
            placeholder="اسأل المعلم الذكي عن أي موضوع أو اطلب خطة دراسة لمادة..."
            className="input flex-1"
            required
          />
          <Button type="submit" disabled={tutorLoading}>
            <Send className="size-4" />
            {tutorLoading ? "يُحضّر..." : "اسأل المعلم"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
