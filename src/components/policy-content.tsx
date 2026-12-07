import { cn } from "@/lib/utils";
import { policySections, policySummary, POLICY_UPDATED, POLICY_VERSION, type Audience } from "@/lib/policy";
import { Badge } from "@/components/ui/card";

const audienceLabel: Record<Audience, { text: string; tone: "brand" | "green" | "amber" }> = {
  all: { text: "للجميع", tone: "brand" },
  student: { text: "للطلاب", tone: "green" },
  teacher: { text: "للأساتذة", tone: "amber" },
};

/** عرض السياسة: ملخص سريع + أقسام قابلة للطي، مع إبراز الأقسام الخاصة بدور المستخدم */
export function PolicyContent({ role }: { role?: "student" | "teacher" | "admin" | null }) {
  const sections = [...policySections].sort((a, b) => {
    const rank = (x: Audience) => (role && x === role ? 0 : x === "all" ? 1 : 2);
    return rank(a.audience) - rank(b.audience);
  });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
        <Badge>الإصدار {POLICY_VERSION}</Badge>
        <span>آخر تحديث: {POLICY_UPDATED}</span>
      </div>

      <div className="mt-6 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-900 p-6 text-white">
        <h2 className="text-lg font-bold">الخلاصة في 30 ثانية</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {policySummary.map((s) => (
            <li key={s.text} className="flex gap-3 rounded-xl bg-white/10 p-3 text-sm leading-6 ring-1 ring-white/15">
              <span className="text-lg">{s.icon}</span>
              <span>{s.text}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-8 space-y-3">
        {sections.map((s) => {
          const mine = role && s.audience === role;
          return (
            <details
              key={s.id}
              id={s.id}
              open={!!mine || s.audience === "all"}
              className={cn(
                "group rounded-2xl border bg-white p-5 open:shadow-sm",
                mine ? "border-brand-300 ring-2 ring-brand-100" : "border-slate-200",
              )}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
                <span className="font-bold text-slate-900">{s.title}</span>
                <span className="flex items-center gap-2">
                  {mine && <Badge tone="brand">يخصّك</Badge>}
                  <Badge tone={audienceLabel[s.audience].tone}>{audienceLabel[s.audience].text}</Badge>
                  <span className="text-slate-400 transition group-open:rotate-180">⌄</span>
                </span>
              </summary>
              <ul className="mt-4 space-y-2 pr-4 text-[15px] leading-7 text-slate-600">
                {s.items.map((it) => (
                  <li key={it} className="list-disc marker:text-brand-500">{it}</li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
    </div>
  );
}
