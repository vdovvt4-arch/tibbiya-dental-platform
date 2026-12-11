"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, KeyRound, ShieldCheck, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { GoogleButton } from "./google-button";
import { UniversityCardLoginForm } from "./university-card-form";

export function AuthTabs({
  next,
  initialTab = "google",
  initialCardMode = "signin",
}: {
  next: string;
  initialTab?: "google" | "card";
  initialCardMode?: "signin" | "signup" | "reset";
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"google" | "card">(initialTab);
  const [showDean, setShowDean] = useState(false);
  const [deanCode, setDeanCode] = useState("");
  const [deanPin, setDeanPin] = useState("");
  const [needsPin, setNeedsPin] = useState(false);
  const [deanLoading, setDeanLoading] = useState(false);
  const [deanErr, setDeanErr] = useState<string | null>(null);

  async function handleDeanLogin(e: React.FormEvent) {
    e.preventDefault();
    setDeanErr(null);
    setDeanLoading(true);
    try {
      const res = await fetch("/api/auth/dean", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: deanCode.trim(),
          pin: needsPin ? deanPin.trim() : undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectTo?: string;
        requiresPin?: boolean;
        error?: string;
      };
      setDeanLoading(false);
      if (data.requiresPin && !data.ok) {
        setNeedsPin(true);
        if (data.error) setDeanErr(data.error);
        return;
      }
      if (!res.ok || !data.ok) {
        setDeanErr(data.error ?? "تعذر الدخول إلى حساب العمادة");
        return;
      }
      router.push(data.redirectTo ?? "/admin");
      router.refresh();
    } catch {
      setDeanLoading(false);
      setDeanErr("تعذر الاتصال بالخادم");
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-1.5 text-xs font-bold">
        {[
          { id: "google" as const, label: "Google", icon: Sparkles },
          { id: "card" as const, label: "البطاقة الجامعية", icon: CreditCard },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2.5 transition",
              tab === id
                ? "bg-brand-600 text-white shadow-soft"
                : "text-slate-600 hover:bg-white hover:text-brand-700",
            )}
          >
            <Icon className="size-3.5 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {tab === "google" && (
        <div className="space-y-3">
          <GoogleButton next={next} />
          <p className="text-center text-xs leading-5 text-slate-400">
            دخول سريع ومؤكد رسمياً بحساب Google الجامعي أو الشخصي
          </p>
        </div>
      )}

      {tab === "card" && <UniversityCardLoginForm next={next} initialMode={initialCardMode} />}

      <div className="border-t border-slate-100 pt-3 text-center">
        <button
          type="button"
          onClick={() => setShowDean((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-brand-600"
        >
          <ShieldCheck className="size-3.5" />
          {showDean ? "إخفاء بوابة العمادة" : "دخول إدارة العمادة"}
        </button>

        {showDean && (
          <form onSubmit={handleDeanLogin} className="mt-3 space-y-2.5 rounded-2xl border border-brand-200 bg-brand-50/60 p-3 text-right">
            <input
              type="text"
              dir="ltr"
              required
              value={deanCode}
              onChange={(e) => {
                setDeanCode(e.target.value);
                setNeedsPin(false);
                setDeanErr(null);
              }}
              placeholder="معرّف العمادة"
              className="input text-right text-xs"
            />
            {needsPin && (
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-3 right-3 size-4 text-slate-400" />
                <input
                  type="password"
                  dir="ltr"
                  required
                  value={deanPin}
                  onChange={(e) => setDeanPin(e.target.value)}
                  placeholder="رمز PIN للعمادة"
                  className="input pr-9 text-right text-xs"
                  autoFocus
                />
              </div>
            )}
            {deanErr && <p className="text-xs text-red-600">{deanErr}</p>}
            <Button type="submit" size="sm" className="w-full" disabled={deanLoading}>
              {deanLoading ? "جارٍ الدخول..." : "دخول لوحة العمادة"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
