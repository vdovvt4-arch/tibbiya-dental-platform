"use client";

import { useState } from "react";
import { Mail, Phone, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { GoogleButton } from "./google-button";
import { EmailAuthForm } from "./email-auth-form";
import { PhoneLoginForm } from "./phone-form";

export function AuthTabs({ next }: { next: string }) {
  const [tab, setTab] = useState<"google" | "email" | "phone">("google");

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-1.5 text-xs font-bold">
        {[
          { id: "google" as const, label: "Google", icon: Sparkles },
          { id: "email" as const, label: "البريد الإلكتروني", icon: Mail },
          { id: "phone" as const, label: "رقم الهاتف", icon: Phone },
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
            <Icon className="size-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {tab === "google" && (
        <div className="space-y-3">
          <GoogleButton next={next} />
          <p className="text-center text-xs leading-5 text-slate-400">
            دخول سريع بنقرة واحدة باستخدام حساب Google الجامعي أو الشخصي
          </p>
        </div>
      )}

      {tab === "email" && <EmailAuthForm next={next} />}

      {tab === "phone" && <PhoneLoginForm next={next} />}
    </div>
  );
}
