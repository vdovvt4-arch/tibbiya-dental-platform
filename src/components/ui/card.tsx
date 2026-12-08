import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm", className)}
      {...props}
    />
  );
}

export function Badge({
  className,
  tone = "brand",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: "brand" | "green" | "amber" | "red" | "slate" }) {
  const tones = {
    brand: "bg-brand-50 text-brand-700 ring-brand-200",
    green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    amber: "bg-amber-50 text-amber-700 ring-amber-200",
    red: "bg-red-50 text-red-700 ring-red-200",
    slate: "bg-slate-100 text-slate-600 ring-slate-200",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}

const statTones = {
  brand: {
    box: "border-blue-200/80 bg-gradient-to-br from-white via-white to-blue-50/70 dark:border-blue-500/25 dark:from-[#0f1d3d] dark:to-[#11244d]",
    icon: "bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/25",
    val: "text-blue-700 dark:text-blue-300",
  },
  green: {
    box: "border-emerald-200/80 bg-gradient-to-br from-white via-white to-emerald-50/70 dark:border-emerald-500/25 dark:from-[#0f1d3d] dark:to-[#0d2b2b]",
    icon: "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-md shadow-emerald-500/25",
    val: "text-emerald-700 dark:text-emerald-300",
  },
  violet: {
    box: "border-violet-200/80 bg-gradient-to-br from-white via-white to-violet-50/70 dark:border-violet-500/25 dark:from-[#0f1d3d] dark:to-[#1d1942]",
    icon: "bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-md shadow-violet-500/25",
    val: "text-violet-700 dark:text-violet-300",
  },
  amber: {
    box: "border-amber-200/80 bg-gradient-to-br from-white via-white to-amber-50/70 dark:border-amber-500/25 dark:from-[#0f1d3d] dark:to-[#271e12]",
    icon: "bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/25",
    val: "text-amber-700 dark:text-amber-300",
  },
};

export function StatCard({
  label,
  value,
  icon,
  hint,
  tone = "brand",
}: {
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  hint?: string;
  tone?: keyof typeof statTones;
}) {
  const s = statTones[tone];
  return (
    <Card className={cn("flex items-start gap-4 p-5 transition hover:-translate-y-0.5 hover:shadow-md", s.box)}>
      <div className={cn("grid size-12 shrink-0 place-items-center rounded-2xl", s.icon)}>
        {icon}
      </div>
      <div>
        <p className="text-sm font-medium text-slate-500 dark:text-slate-300">{label}</p>
        <p className={cn("mt-0.5 text-2xl font-black", s.val)}>{value}</p>
        {hint && <p className="mt-1 text-xs text-slate-400 dark:text-slate-400">{hint}</p>}
      </div>
    </Card>
  );
}
