"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Cpu,
  FileText,
  FlaskConical,
  Globe,
  Loader2,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};

interface SearchResultPayload {
  query: string;
  latencyMs: number;
  totalSkillsCount: number;
  activatedSkills: {
    id: string;
    nameAr: string;
    nameEn: string;
    domainAr: string;
    intent: string;
  }[];
  aiSummary: string;
  personalInsight: string | null;
  canLearnWeb: boolean;
  subjects: {
    id: string;
    name: string;
    name_en: string | null;
    stage_id: number;
    course_type: string;
    href: string;
  }[];
  lectures: {
    id: string;
    title: string;
    description: string | null;
    week: number | null;
    is_practical: boolean;
    subject_id: string;
    subject_name: string;
    stage_id: number;
    files: { id: string; file_name: string; external_url: string | null }[];
    href: string;
  }[];
  quizzes: {
    id: string;
    subject_name: string;
    question: string;
    options: string[];
    correct_index: number;
    explanation: string;
  }[];
  schedules: {
    id: string;
    day_of_week: string;
    time_slot: string;
    subject_name: string;
    course_type: string;
    room: string | null;
    instructor_name: string | null;
    section: string | null;
  }[];
  exams: {
    id: string;
    title: string;
    subject_name: string;
    exam_at: string;
    exam_type: string;
    location: string;
  }[];
  announcements: {
    id: string;
    title: string;
    body: string;
    created_at: string;
  }[];
  medicalKnowledge: {
    topic: string;
    subject: string;
    source: string;
    snippet: string;
    learnedAt: string;
  }[];
  totalHits: number;
  trendingQueries: string[];
}

const SUGGESTIONS = [
  "تشريح الرأس والحجاج",
  "فسيولوجيا القلب والدم",
  "جدول المرحلة الثانية",
  "كوز مواد سنية",
  "ملخص البروس والطبعات",
  "بايوكمستري عملي",
  "متى الامتحان القادم",
  "كم غياباتي",
];

export function LiveAiSearch({
  variant = "header",
  placeholder,
}: {
  variant?: "header" | "inline";
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [learningWeb, setLearningWeb] = useState(false);
  const [data, setData] = useState<SearchResultPayload | null>(null);
  const [revealedQuizIds, setRevealedQuizIds] = useState<Record<string, boolean>>({});
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // اختصار Ctrl+K لفتح البحث الحي من أي مكان
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [open]);

  async function runSearch(q: string, learn = false) {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    if (learn) setLearningWeb(true);
    else setLoading(true);

    try {
      const res = await fetch(
        `/api/ai/search?q=${encodeURIComponent(q)}${learn ? "&learn=1" : ""}`,
        { signal: ctrl.signal, cache: "no-store" },
      );
      if (res.ok) {
        const json = (await res.json()) as SearchResultPayload;
        setData(json);
      }
    } catch {
      // aborted or transient network error
    } finally {
      setLoading(false);
      setLearningWeb(false);
    }
  }

  useEffect(() => {
    if (!open && variant === "header") return;
    const trimmed = query.trim();
    const delay = trimmed ? 190 : 0;
    const timer = setTimeout(() => {
      if (open || trimmed.length >= 2) {
        void runSearch(trimmed, false);
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [query, open, variant]);

  function openWithQuery(q: string) {
    setQuery(q);
    setOpen(true);
  }

  return (
    <>
      {variant === "header" ? (
        <div className="flex items-center">
          {/* زر البحث للديسكتوب */}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="hidden h-10 w-64 cursor-pointer items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-slate-50/90 px-3 text-xs text-slate-500 transition hover:border-brand-300 hover:bg-white hover:text-slate-700 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:border-cyan-500/50 lg:flex xl:w-80"
          >
            <span className="flex items-center gap-2 truncate">
              <Sparkles className="size-3.5 shrink-0 text-cyan-600 dark:text-cyan-400" />
              <span className="truncate">بحث حي بالذكاء الاصطناعي (+220 مهارة)...</span>
            </span>
            <kbd className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-400 ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700">
              Ctrl K
            </kbd>
          </button>

          {/* زر البحث للموبايل والتابلت */}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="grid size-9 cursor-pointer place-items-center rounded-xl border border-cyan-200 bg-cyan-50/80 text-cyan-700 transition hover:bg-cyan-100 dark:border-cyan-500/30 dark:bg-cyan-500/15 dark:text-cyan-300 lg:hidden"
            aria-label="البحث الذكي الحي"
            title="البحث الذكي الحي (+220 مهارة)"
          >
            <Search className="size-4" />
          </button>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-3xl">
          <div className="relative flex items-center rounded-2xl border border-cyan-200/90 bg-white/95 p-1.5 shadow-lg shadow-cyan-950/5 backdrop-blur-md transition focus-within:border-cyan-500 focus-within:ring-4 focus-within:ring-cyan-500/15 dark:border-cyan-500/30 dark:bg-[#0d1935]/95">
            <div className="flex items-center gap-1.5 px-3 text-cyan-600 dark:text-cyan-400">
              <span className="relative flex size-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
              </span>
              <Sparkles className="size-4" />
            </div>
            <input
              type="text"
              value={query}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              placeholder={
                placeholder ??
                "اسأل الذكاء الاصطناعي أو ابحث عن محاضرة، ملخص، جدول، أو مصطلح طبي (+220 مهارة حيّة)..."
              }
              className="h-10 min-w-0 flex-1 bg-transparent px-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
            />
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-l from-brand-600 to-cyan-600 px-4 text-xs font-bold text-white shadow-sm transition hover:opacity-95"
            >
              <Search className="size-3.5" />
              <span>بحث حي</span>
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-400">اقتراحات حية:</span>
            {SUGGESTIONS.slice(0, 5).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => openWithQuery(s)}
                className="cursor-pointer rounded-full border border-slate-200/80 bg-white/85 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-cyan-300 hover:bg-cyan-50 hover:text-cyan-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-cyan-500/40"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {mounted &&
        open &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex items-start justify-center p-3 pt-10 sm:p-6 sm:pt-14" role="dialog" aria-modal="true">
            <div
              className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            />
            <div className="relative z-10 flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-2xl dark:border-slate-700/80 dark:bg-[#0b152c]">
              {/* شريط الإدخال العلوي */}
              <div className="border-b border-slate-100 bg-gradient-to-l from-slate-50 to-white p-3.5 dark:border-slate-800 dark:from-[#0f1c3a] dark:to-[#0b152c] sm:p-4">
                <div className="flex items-center gap-2.5">
                  <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 to-cyan-500 text-white shadow-md">
                    {loading ? <Loader2 className="size-5 animate-spin" /> : <Cpu className="size-5" />}
                  </div>
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="اكتب أي موضوع، اسم مادة، محاضرة، سؤال، موعد امتحان، أو اسأل الذكاء الاصطناعي..."
                    className="h-10 min-w-0 flex-1 bg-transparent text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400 dark:text-white sm:text-base"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      className="grid size-8 cursor-pointer place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                      aria-label="مسح النص"
                    >
                      <X className="size-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="cursor-pointer rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    إغلاق
                  </button>
                </div>

                {/* شريط الحالة الحية */}
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
                      محرك بحث حي · {data?.totalSkillsCount ?? 224} مهارة متعلَّمة
                    </span>
                    {data && (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Clock className="size-3" /> {data.latencyMs}ms
                      </span>
                    )}
                  </div>
                  {data?.canLearnWeb && query.trim().length >= 3 && (
                    <button
                      type="button"
                      disabled={learningWeb}
                      onClick={() => void runSearch(query.trim(), true)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-cyan-200 bg-cyan-50 px-3 py-1 font-bold text-cyan-800 transition hover:bg-cyan-100 disabled:opacity-60 dark:border-cyan-500/30 dark:bg-cyan-500/15 dark:text-cyan-200"
                    >
                      {learningWeb ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <Globe className="size-3" />
                      )}
                      تعلّم وبحث حي من PubMed وWikipedia
                    </button>
                  )}
                </div>
              </div>

              {/* جسم النتائج */}
              <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
                {/* ملخص الذكاء الاصطناعي والمهارات المفعّلة */}
                {data && (
                  <div className="rounded-2xl border border-cyan-200/80 bg-gradient-to-l from-cyan-50/80 via-white to-brand-50/70 p-3.5 dark:border-cyan-500/25 dark:from-cyan-950/35 dark:via-[#0f1d3d] dark:to-brand-950/35">
                    <p className="text-xs font-bold leading-6 text-slate-800 dark:text-slate-100">
                      <Sparkles className="ml-1.5 inline size-4 text-cyan-600 dark:text-cyan-400" />
                      {data.aiSummary}
                    </p>
                    {data.personalInsight && (
                      <p className="mt-1.5 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                        {data.personalInsight}
                      </p>
                    )}
                    {data.activatedSkills.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {data.activatedSkills.map((sk) => (
                          <span
                            key={sk.id}
                            title={`${sk.domainAr} — ${sk.nameEn}`}
                            className="inline-flex items-center gap-1 rounded-lg bg-white/90 px-2 py-0.5 text-[10px] font-bold text-brand-700 ring-1 ring-brand-200/70 dark:bg-slate-800/80 dark:text-cyan-300 dark:ring-cyan-500/30"
                          >
                            <span className="font-mono text-[9px] text-slate-400">{sk.id}</span>
                            {sk.nameAr}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* اقتراحات سريعة عندما يكون البحث فارغاً */}
                {!query.trim() && (
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-slate-500">جرّب البحث الذكي عن:</p>
                    <div className="flex flex-wrap gap-2">
                      {SUGGESTIONS.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setQuery(s)}
                          className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    {data?.trendingQueries && data.trendingQueries.length > 0 && (
                      <div className="pt-2">
                        <p className="mb-1.5 text-[11px] font-bold text-slate-400">
                          أحدث ما يبحث عنه الطلبة الآن (بث حي):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {data.trendingQueries.map((tq) => (
                            <button
                              key={tq}
                              type="button"
                              onClick={() => setQuery(tq)}
                              className="cursor-pointer rounded-lg bg-cyan-50 px-2.5 py-1 text-[11px] font-semibold text-cyan-700 hover:bg-cyan-100 dark:bg-cyan-500/15 dark:text-cyan-300"
                            >
                              🔍 {tq}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* المواد */}
                {data && data.subjects.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-500">
                      <BookOpen className="size-3.5 text-brand-600" />
                      المواد الدراسية ({data.subjects.length})
                    </h3>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {data.subjects.map((sub) => (
                        <Link
                          key={sub.id}
                          href={sub.href}
                          onClick={() => setOpen(false)}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white p-3 transition hover:border-brand-400 hover:bg-brand-50/40 dark:border-slate-800 dark:bg-slate-900/60"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {sub.name}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              المرحلة {sub.stage_id} ·{" "}
                              {sub.course_type === "practical" ? "عملي / مختبر" : "نظري"}
                            </p>
                          </div>
                          <ArrowLeft className="size-4 shrink-0 text-slate-400" />
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* المحاضرات والملخصات */}
                {data && data.lectures.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-500">
                      <FileText className="size-3.5 text-emerald-600" />
                      المحاضرات والملخصات والملفات ({data.lectures.length})
                    </h3>
                    <div className="space-y-2">
                      {data.lectures.map((lec) => (
                        <Link
                          key={lec.id}
                          href={lec.href}
                          onClick={() => setOpen(false)}
                          className="block rounded-2xl border border-slate-200/80 bg-white p-3 transition hover:border-emerald-400 hover:bg-emerald-50/30 dark:border-slate-800 dark:bg-slate-900/60"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                              {lec.title}
                            </p>
                            <div className="flex items-center gap-1.5 text-[10px] font-bold">
                              {lec.week && (
                                <span className="rounded-md bg-brand-50 px-2 py-0.5 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200">
                                  أسبوع {lec.week}
                                </span>
                              )}
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-md px-2 py-0.5",
                                  lec.is_practical
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200"
                                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
                                )}
                              >
                                {lec.is_practical && <FlaskConical className="size-3" />}
                                {lec.subject_name}
                              </span>
                            </div>
                          </div>
                          {lec.description && (
                            <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                              {lec.description}
                            </p>
                          )}
                          {lec.files.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {lec.files.map((f) => (
                                <span
                                  key={f.id}
                                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                >
                                  📎 {f.file_name}
                                </span>
                              ))}
                            </div>
                          )}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {/* أسئلة بنك الأسئلة التفاعلية */}
                {data && data.quizzes.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-500">
                      <ClipboardCheck className="size-3.5 text-rose-600" />
                      أسئلة تدريبية من بنك الأسئلة ({data.quizzes.length})
                    </h3>
                    <div className="space-y-2">
                      {data.quizzes.map((qz) => {
                        const revealed = Boolean(revealedQuizIds[qz.id]);
                        return (
                          <div
                            key={qz.id}
                            className="rounded-2xl border border-slate-200/80 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-bold leading-6 text-slate-900 dark:text-white">
                                {qz.question}
                              </p>
                              <span className="shrink-0 rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-200">
                                {qz.subject_name}
                              </span>
                            </div>
                            {revealed && (
                              <div className="mt-2 space-y-1.5 rounded-xl bg-emerald-50/80 p-2.5 text-xs dark:bg-emerald-950/35">
                                <p className="font-bold text-emerald-800 dark:text-emerald-300">
                                  <CheckCircle2 className="ml-1 inline size-3.5" />
                                  الإجابة الصحيحة: {qz.options[qz.correct_index] ?? "—"}
                                </p>
                                {qz.explanation && (
                                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                    {qz.explanation}
                                  </p>
                                )}
                              </div>
                            )}
                            <div className="mt-2 flex items-center justify-between">
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedQuizIds((prev) => ({
                                    ...prev,
                                    [qz.id]: !prev[qz.id],
                                  }))
                                }
                                className="cursor-pointer text-[11px] font-bold text-brand-600 hover:underline dark:text-cyan-400"
                              >
                                {revealed ? "إخفاء الإجابة" : "كشف الإجابة والشرح فوراً"}
                              </button>
                              <Link
                                href="/student/quizzes"
                                onClick={() => setOpen(false)}
                                className="text-[11px] font-semibold text-slate-400 hover:text-brand-600"
                              >
                                دخول التحدي 1 ضد 1 ←
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* الجدول والامتحانات */}
                {data && (data.schedules.length > 0 || data.exams.length > 0) && (
                  <div className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-500">
                      <CalendarDays className="size-3.5 text-amber-600" />
                      الجدول والامتحانات ({data.schedules.length + data.exams.length})
                    </h3>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {data.exams.map((ex) => (
                        <div
                          key={ex.id}
                          className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 text-xs dark:border-amber-500/30 dark:bg-amber-500/10"
                        >
                          <p className="font-bold text-amber-900 dark:text-amber-200">
                            📝 {ex.title} — {ex.subject_name}
                          </p>
                          <p className="mt-1 text-amber-800/80 dark:text-amber-300/80">
                            التاريخ: {new Date(ex.exam_at).toLocaleDateString("ar-IQ")} · {ex.exam_type} {ex.location ? `· ${ex.location}` : ""}
                          </p>
                        </div>
                      ))}
                      {data.schedules.map((sc) => (
                        <div
                          key={sc.id}
                          className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                        >
                          <p className="font-bold text-slate-900 dark:text-white">
                            {sc.day_of_week} · {sc.time_slot}
                          </p>
                          <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                            {sc.subject_name} ({sc.course_type})
                            {sc.room ? ` · ${sc.room}` : ""}
                            {sc.instructor_name ? ` · ${sc.instructor_name}` : ""}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* التبليغات والمعرفة الطبية الحية */}
                {data && data.announcements.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-500">
                      <Bell className="size-3.5 text-violet-600" />
                      التبليغات والإعلانات ({data.announcements.length})
                    </h3>
                    {data.announcements.map((a) => (
                      <div
                        key={a.id}
                        className="rounded-2xl border border-slate-200 bg-white p-3 text-xs dark:border-slate-800 dark:bg-slate-900/60"
                      >
                        <p className="font-bold text-slate-900 dark:text-white">{a.title}</p>
                        <p className="mt-1 line-clamp-2 text-slate-500">{a.body}</p>
                      </div>
                    ))}
                  </div>
                )}

                {data && data.medicalKnowledge.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-500">
                      <Globe className="size-3.5 text-cyan-600" />
                      المعرفة الطبية المتعلَّمة حيّاً ({data.medicalKnowledge.length})
                    </h3>
                    {data.medicalKnowledge.map((mk, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl border border-cyan-200 bg-cyan-50/50 p-3 text-xs dark:border-cyan-500/30 dark:bg-cyan-950/25"
                      >
                        <div className="flex items-center justify-between gap-2 font-bold text-cyan-900 dark:text-cyan-200">
                          <span>
                            {mk.topic} · {mk.subject}
                          </span>
                          <span className="text-[10px] text-emerald-700 dark:text-emerald-300">
                            {mk.source}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-700 dark:text-slate-300" dir="ltr">
                          {mk.snippet}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
