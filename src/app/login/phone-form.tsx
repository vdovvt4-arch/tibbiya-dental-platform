"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function normalizeIraqiPhone(raw: string): string {
  const digits = raw.replace(/[\s\-()]/g, "");
  if (digits.startsWith("+")) return digits;
  if (digits.startsWith("00")) return "+" + digits.slice(2);
  if (digits.startsWith("07")) return "+964" + digits.slice(1);
  if (digits.startsWith("7") && digits.length === 10) return "+964" + digits;
  return digits.startsWith("+") ? digits : "+" + digits;
}

function phoneToAuthIdentifier(normalizedPhone: string): string {
  const digitsOnly = normalizedPhone.replace(/\D/g, "");
  return `p${digitsOnly}@phone.tibbiya.app`;
}

export function PhoneLoginForm({ next = "/dashboard" }: { next?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const rawTrimmed = phone.trim();
    const isEmailInput = rawTrimmed.includes("@") && mode === "signin";
    const normalized = isEmailInput ? rawTrimmed.toLowerCase() : normalizeIraqiPhone(rawTrimmed);

    if (!isEmailInput && !/^\+\d{10,15}$/.test(normalized)) {
      setError("أدخل رقم هاتف صحيحاً (مثال: 07701234567)");
      return;
    }
    if (password.length < 6) {
      setError("كلمة المرور يجب ألا تقل عن 6 أحرف أو أرقام");
      return;
    }

    const emailIdentifier = isEmailInput ? normalized : phoneToAuthIdentifier(normalized);
    const supabase = createClient();
    setLoading(true);

    if (mode === "signup") {
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: emailIdentifier,
        password,
        options: {
          data: { phone: normalized },
        },
      });
      setLoading(false);

      if (signUpErr) {
        if (signUpErr.message.toLowerCase().includes("already registered")) {
          setError("هذا الرقم مسجّل مسبقاً، اختر «تسجيل دخول» وأدخل كلمة المرور.");
        } else {
          setError("تعذر إنشاء الحساب: " + signUpErr.message);
        }
        return;
      }

      if (data.session) {
        router.push("/onboarding");
        router.refresh();
        return;
      }

      // في حال تطلب إعداد البريد تأكيداً، نجرب تسجيل الدخول مباشرة
      const { error: loginErr } = await supabase.auth.signInWithPassword({
        email: emailIdentifier,
        password,
      });
      if (loginErr) {
        setError("تم إنشاء الحساب — يرجى إيقاف Confirm Email من إعدادات Supabase أو تسجيل الدخول.");
        return;
      }
      router.push("/onboarding");
      router.refresh();
    } else {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: emailIdentifier,
        password,
      });
      setLoading(false);

      if (signInErr) {
        setError("رقم الهاتف أو كلمة المرور غير صحيحة (إذا كانت أول مرة اختر «حساب جديد»).");
        return;
      }

      router.push(next);
      router.refresh();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => {
            setMode("signin");
            setError(null);
          }}
          className={cn(
            "cursor-pointer rounded-lg py-1.5 transition",
            mode === "signin" ? "bg-white text-brand-700 shadow-2xs" : "text-slate-600",
          )}
        >
          دخول برقم الهاتف
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setError(null);
          }}
          className={cn(
            "cursor-pointer rounded-lg py-1.5 transition",
            mode === "signup" ? "bg-white text-brand-700 shadow-2xs" : "text-slate-600",
          )}
        >
          حساب جديد بالهاتف
        </button>
      </div>

      <div className="relative">
        <Phone className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-slate-400" />
        <input
          type="tel"
          dir="ltr"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="0770 000 0000"
          className="input pr-10 text-right"
        />
      </div>

      <div className="relative">
        <Lock className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-slate-400" />
        <input
          type="password"
          dir="ltr"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="كلمة المرور (6 أحرف أو أكثر)"
          className="input pr-10 text-right"
        />
      </div>

      {error && <p className="rounded-lg bg-red-50 p-2 text-xs text-red-600">{error}</p>}

      <Button type="submit" variant="secondary" className="w-full" disabled={loading}>
        <Phone className="size-4" />
        {loading
          ? "جارٍ المعالجة..."
          : mode === "signup"
            ? "إنشاء حساب برقم الهاتف"
            : "الدخول برقم الهاتف"}
      </Button>
    </form>
  );
}
