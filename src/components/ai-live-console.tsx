"use client";

import { useEffect, useState } from "react";
import { Brain, Cpu, Play, Radio, RefreshCw, Search, Sparkles } from "lucide-react";
import { AI_SKILLS, SKILL_DOMAINS, type SkillDomainId } from "@/lib/ai-skills-registry";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LocalAiMemory } from "@/lib/local-ai-engine";

export function AiLiveConsole({
  initialMemory,
  toggleOnlineAction,
  toggleEnabledAction,
}: {
  initialMemory: LocalAiMemory;
  toggleOnlineAction: (fd: FormData) => Promise<void>;
  toggleEnabledAction: (fd: FormData) => Promise<void>;
}) {
  const [memory, setMemory] = useState<LocalAiMemory>(initialMemory);
  const [runningCycle, setRunningCycle] = useState(false);
  const [lastPulseAt, setLastPulseAt] = useState<string>(new Date().toLocaleTimeString("ar-IQ"));
  const [lastCycleSummary, setLastCycleSummary] = useState<string[]>([]);
  const [skillFilter, setSkillFilter] = useState<string>("");
  const [activeDomain, setActiveDomain] = useState<SkillDomainId | "all">("all");
  const [showSkillsExplorer, setShowSkillsExplorer] = useState(false);

  // تحديث حي تلقائي كل 20 ثانية من /api/ai/live
  useEffect(() => {
    const refreshLive = async () => {
      try {
        const res = await fetch("/api/ai/live", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as { memory?: LocalAiMemory };
        if (json.memory) {
          setMemory(json.memory);
          setLastPulseAt(new Date().toLocaleTimeString("ar-IQ"));
        }
      } catch {
        // silent poll resilience
      }
    };
    const timer = setInterval(refreshLive, 20_000);
    return () => clearInterval(timer);
  }, []);

  async function triggerLiveCycle() {
    setRunningCycle(true);
    try {
      const res = await fetch("/api/ai/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ force: true }),
      });
      if (res.ok) {
        const json = (await res.json()) as { memory?: LocalAiMemory; summary?: string[] };
        if (json.memory) setMemory(json.memory);
        if (Array.isArray(json.summary)) setLastCycleSummary(json.summary);
        setLastPulseAt(new Date().toLocaleTimeString("ar-IQ"));
      }
    } finally {
      setRunningCycle(false);
    }
  }

  const filteredSkills = AI_SKILLS.filter((sk) => {
    if (activeDomain !== "all" && sk.domain !== activeDomain) return false;
    if (!skillFilter.trim()) return true;
    const q = skillFilter.trim().toLowerCase();
    return (
      sk.id.toLowerCase().includes(q) ||
      sk.nameAr.toLowerCase().includes(q) ||
      sk.nameEn.toLowerCase().includes(q) ||
      sk.keywords.some((k) => k.toLowerCase().includes(q))
    );
  });

  const activeSkillsTriggeredCount = Object.keys(memory.skillHits ?? {}).length;

  return (
    <Card className="mb-8 border-cyan-300/60 bg-gradient-to-l from-slate-950 via-[#0e224f] to-[#0a2f40] text-white">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Cpu className="size-5 text-cyan-300" />
            <h2 className="text-lg font-extrabold">
              الذكاء الاصطناعي الحي مفتوح المصدر ({AI_SKILLS.length} مهارة مدرَّبة)
            </h2>
            <Badge tone={memory.enabled ? "green" : "amber"}>
              {memory.enabled ? "حيّ ويعمل تلقائياً" : "متوقف مؤقتاً"}
            </Badge>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/30">
              <Radio className="size-3 animate-pulse" /> بث حي · آخر مزامنة {lastPulseAt}
            </span>
          </div>
          <p className="mt-1 text-xs text-cyan-100/80">
            يدير البحث الدلالي الحي عبر كل الموقع بـ <strong>{AI_SKILLS.length} مهارة</strong> موزعة على 10 مجالات طبية ولغوية وأمنية، ويتعلم لحظياً من بحث الطلبة وملازم المرحلة ومصادر PubMed وWikipedia.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="white" disabled={runningCycle} onClick={triggerLiveCycle}>
            {runningCycle ? <RefreshCw className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
            تشغيل دورة تعلّم حية الآن
          </Button>
          <form action={toggleOnlineAction}>
            <input type="hidden" name="online_enabled" value={String(!memory.onlineLearningEnabled)} />
            <Button type="submit" size="sm" variant="secondary">
              {memory.onlineLearningEnabled ? "إيقاف التعلّم من النت" : "تفعيل التعلّم من النت"}
            </Button>
          </form>
          <form action={toggleEnabledAction}>
            <input type="hidden" name="enabled" value={String(!memory.enabled)} />
            <Button type="submit" size="sm" variant="secondary">
              {memory.enabled ? "إيقاف المحرك" : "تفعيل المحرك"}
            </Button>
          </form>
        </div>
      </div>

      {lastCycleSummary.length > 0 && (
        <div className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-200">
          ✅ أحدث دورة حية: {lastCycleSummary.join(" · ")}
        </div>
      )}

      {/* مؤشرات الذكاء الحي */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-10">
        {[
          { k: "إجمالي المهارات", v: AI_SKILLS.length },
          { k: "مهارات مفعّلة بالبحث", v: activeSkillsTriggeredCount },
          { k: "عمليات بحث حية", v: memory.stats.searchesServed },
          { k: "استعلامات طبية حية", v: memory.stats.liveMedicalLookups },
          { k: "دورات الإدارة", v: memory.cyclesRun },
          { k: "أسئلة الملازم", v: memory.stats.questionsAutoGenerated },
          { k: "مفاهيم من النت", v: memory.stats.webConceptsLearned },
          { k: "أسئلة من النت", v: memory.stats.webQuestionsGenerated },
          { k: "دخول مدارة", v: memory.stats.authAttemptsTotal },
          { k: "هجمات محجوبة", v: memory.stats.authBlockedCount },
        ].map((m) => (
          <div key={m.k} className="rounded-2xl border border-white/15 bg-white/10 p-2.5 text-center">
            <div className="text-lg font-black text-cyan-200">{m.v}</div>
            <div className="text-[10px] text-white/80">{m.k}</div>
          </div>
        ))}
      </div>

      {/* مستعرض المهارات الـ 224 */}
      <div className="mt-4 rounded-2xl border border-cyan-300/25 bg-white/5 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Brain className="size-4 text-cyan-300" />
            <span className="text-xs font-bold text-cyan-100">
              خريطة المهارات الحية ({SKILL_DOMAINS.length} مجالات · {AI_SKILLS.length} مهارة متخصصة)
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setShowSkillsExplorer((v) => !v)}
          >
            <Sparkles className="size-3.5" />
            {showSkillsExplorer ? "إخفاء قائمة المهارات" : `استعراض الـ ${AI_SKILLS.length} مهارة كاملة`}
          </Button>
        </div>

        {/* شريط المجالات العشرة */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveDomain("all");
              setShowSkillsExplorer(true);
            }}
            className={cn(
              "cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition",
              activeDomain === "all"
                ? "bg-cyan-400 text-slate-950"
                : "bg-white/10 text-white/80 hover:bg-white/20",
            )}
          >
            الكل ({AI_SKILLS.length})
          </button>
          {SKILL_DOMAINS.map((dom) => {
            const count = AI_SKILLS.filter((s) => s.domain === dom.id).length;
            return (
              <button
                key={dom.id}
                type="button"
                onClick={() => {
                  setActiveDomain(dom.id);
                  setShowSkillsExplorer(true);
                }}
                className={cn(
                  "cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-bold transition",
                  activeDomain === dom.id
                    ? "bg-cyan-400 text-slate-950"
                    : "bg-white/10 text-white/80 hover:bg-white/20",
                )}
              >
                {dom.nameAr} ({count})
              </button>
            );
          })}
        </div>

        {showSkillsExplorer && (
          <div className="mt-3 space-y-2.5">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute top-2.5 right-3 size-3.5 text-cyan-200/70" />
              <input
                value={skillFilter}
                onChange={(e) => setSkillFilter(e.target.value)}
                placeholder="ابحث داخل المهارات (مثال: TMJ، فسلجة، باركود، PubMed)..."
                className="w-full rounded-xl border border-white/15 bg-slate-950/60 py-2 pr-9 pl-3 text-xs text-white placeholder:text-white/40 outline-none focus:border-cyan-400"
              />
            </div>

            <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSkills.map((sk) => {
                const hits = memory.skillHits?.[sk.id] ?? 0;
                return (
                  <div
                    key={sk.id}
                    className="rounded-xl border border-white/10 bg-slate-950/50 p-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] font-bold text-cyan-300">{sk.id}</span>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-bold",
                          hits > 0
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-white/10 text-white/60",
                        )}
                      >
                        {hits > 0 ? `${hits} استخدام حي` : "جاهزة"}
                      </span>
                    </div>
                    <p className="mt-1 font-bold text-white">{sk.nameAr}</p>
                    <p className="truncate text-[10px] text-cyan-200/70" dir="ltr">
                      {sk.nameEn}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* أحدث عمليات البحث الحي المتعلَّمة */}
      {memory.recentSearches?.length > 0 && (
        <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-3 text-xs">
          <p className="mb-2 font-bold text-cyan-200">بث مباشر لأحدث ما بحث عنه الطلبة (تعلّم ذاتي):</p>
          <div className="flex flex-wrap gap-2">
            {memory.recentSearches.slice(0, 8).map((rs, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/25 px-2.5 py-1 text-[11px]"
              >
                <span className="text-white">{rs.q}</span>
                <span className="text-cyan-300">({rs.resultsCount} نتيجة)</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {memory.learnedTopics.length > 0 && (
        <div className="mt-4 space-y-2 rounded-2xl border border-emerald-400/20 bg-emerald-950/25 p-3 text-xs">
          <p className="font-bold text-emerald-200">
            معرفة طبية متعلَّمة حديثاً من المصادر المفتوحة (PubMed / Wikipedia):
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {memory.learnedTopics.slice(0, 4).map((t, i) => (
              <div key={i} className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                <div className="flex items-center justify-between gap-2 font-bold text-cyan-200">
                  <span>{t.subject} — {t.topic}</span>
                  <span className="text-[10px] text-emerald-300">{t.source}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-white/75" dir="ltr">
                  {t.snippet}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {memory.recentLogs.length > 0 && (
        <div className="mt-4 space-y-1.5 rounded-2xl border border-white/10 bg-black/20 p-3 text-xs">
          <p className="font-bold text-cyan-200">أحدث قرارات الذكاء الحي:</p>
          {memory.recentLogs.slice(0, 5).map((lg, i) => (
            <div
              key={i}
              className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-1 last:border-0 last:pb-0"
            >
              <span className="text-white/90">
                <strong>{lg.action}:</strong> {lg.detail}
              </span>
              <span className="text-[10px] text-cyan-200/70">
                {new Date(lg.at).toLocaleString("ar-IQ")}
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
