"use client";

import { CheckCircle2, Circle } from "lucide-react";
import { validateStrongPassword } from "@/lib/password-policy";
import { cn } from "@/lib/utils";

export function PasswordStrengthMeter({
  password,
  universityId,
  email,
  fullName,
}: {
  password: string;
  universityId?: string | null;
  email?: string | null;
  fullName?: string | null;
}) {
  const res = validateStrongPassword(password, { universityId, email, fullName });

  const rules = [
    { ok: res.checks.minLength, label: "8 أحرف على الأقل" },
    { ok: res.checks.hasUpper && res.checks.hasLower, label: "حرف كبير A-Z وحرف صغير a-z" },
    { ok: res.checks.hasDigit, label: "رقم واحد على الأقل (0-9)" },
    { ok: res.checks.hasSymbol, label: "رمز خاص (! @ # $ % & _)" },
    { ok: res.checks.notCommon && res.checks.noPersonalInfo, label: "خالية من رقم الهوية والرموز السهلة" },
  ];

  return (
    <div className="mt-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-700/80 dark:bg-slate-900/60">
      <div className="mb-2 flex items-center justify-between text-[11px] font-bold">
        <span className="text-slate-600 dark:text-slate-300">شروط حماية الرمز</span>
        {password && (
          <span className={res.valid ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}>
            {res.label}
          </span>
        )}
      </div>

      <div className="mb-2.5 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div className={cn("h-full transition-all duration-300", res.color)} style={{ width: `${res.score}%` }} />
      </div>

      <ul className="grid gap-1 sm:grid-cols-2">
        {rules.map((r) => (
          <li
            key={r.label}
            className={cn(
              "flex items-center gap-1.5 text-[11px]",
              !password
                ? "text-slate-400"
                : r.ok
                  ? "font-semibold text-emerald-700 dark:text-emerald-400"
                  : "text-slate-500 dark:text-slate-400",
            )}
          >
            {password && r.ok ? (
              <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" />
            ) : (
              <Circle className="size-3.5 shrink-0 text-slate-300" />
            )}
            <span>{r.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
