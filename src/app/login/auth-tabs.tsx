"use client";

import { useState } from "react";
import { CreditCard, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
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
  const [tab, setTab] = useState<"google" | "card">(initialTab);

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
    </div>
  );
}
