"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, MessageSquareCode, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { PasswordStrengthMeter } from "@/components/password-strength-meter";
import { validateStrongPassword } from "@/lib/password-policy";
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
  const [method, setMethod] = useState<"sms" | "password">("password");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [smsOtp, setSmsOtp] = useState("");
  const [awaitingSmsOtp, setAwaitingSmsOtp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSendSmsOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const normalized = normalizeIraqiPhone(phone.trim());
    if (!/^\+\d{10,15}$/.test(normalized)) {
      setError("أدخل رقم هاتف صحيحاً (مثال: 07701234567)");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase.auth.signInWithOtp({ phone: normalized });
    setLoading(false);

    if (err) {
      if (err.message.toLowerCase().includes("phone") || err.message.toLowerCase().includes("provider")) {
        setError(
          "خدمة رسائل SMS للرقم غير مفعّلة بعد (تحتاج ربط مزوّد SMS مدفوع مثل Twilio). يمكنك التسجيل الآن برقم الهاتف وكلمة المرور مجاناً أو الدخول بالبريد الإلكتروني مع رمز تحقق حقيقي.",
        );
      } else {
        setError("تعذر إرسال رمز SMS: " + err.message);
      }
      return;
    }

    setPhone(normalized);
    setAwaitingSmsOtp(true);
  }

  async function handleVerifySmsOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const { error: err } = await supabase.auth.verifyOtp({
      phone,
      token: smsOtp.trim(),
      type: "sms",
    });
    setLoading(false);

    if (err) {
      setError("رمز التحقق غير صحيح أو منتهي الصلاحية.");
      return;
    }
    router.push(next);
    router.refresh();
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const rawTrimmed = phone.trim();
    const isEmailInput = rawTrimmed.includes("@") && mode === "signin";
    const normalized = isEmailInput ? rawTrimmed.toLowerCase() : normalizeIraqiPhone(rawTrimmed);

    if (!isEmailInput && !/^\+\d{10,15}$/.test(normalized)) {
      setError("أدخل رقم هاتف صحيحاً (مثال: 07701234567)");
      return;
    }
    if (mode === "signup") {
      const pwCheck = validateStrongPassword(password, { universityId: normalized });
      if (!pwCheck.valid) {
        setError(pwCheck.firstError ?? "كلمة المرور لا تستوفي شروط الحماية المطلوبة.");
        return;
      }
    } else if (password.length < 1) {
      setError("يرجى إدخال كلمة المرور");
      return;
    }

    const emailIdentifier = isEmailInput ? normalized : phoneToAuthIdentifier(normalized);
    const supabase = createClient();
    setLoading(true);

    if (mode === "signup") {
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: emailIdentifier,
        password,
        options: { data: { phone: normalized } },
      });
      setLoading(false);

      if (signUpErr) {
        if (signUpErr.message.toLowerCase().includes("already registered")) {
          setError("هذا الرقم مسجّل مسبقاً، اختر «دخول» وأدخل كلمة المرور.");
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

      const { error: loginErr } = await supabase.auth.signInWithPassword({
        email: emailIdentifier,
        password,
      });
      if (loginErr) {
        setError("تم إنشاء الحساب — سجّل الدخول الآن أو استخدم تبويب البريد لرمز التحقق.");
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

  if (awaitingSmsOtp) {
    return (
      <form onSubmit={handleVerifySmsOtp} className="space-y-3">
        <p className="text-xs text-slate-600">
          تم إرسال رمز التحقق SMS إلى <span dir="ltr" className="font-bold">{phone}</span>
        </p>
        <input
          dir="ltr"
          required
          inputMode="numeric"
          value={smsOtp}
          onChange={(e) => setSmsOtp(e.target.value)}
          placeholder="000000"
          className="input text-center font-mono text-2xl font-bold tracking-[0.4em]"
        />
        {error && <p className="rounded-xl bg-red-50 p-2.5 text-xs text-red-600">{error}</p>}
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => setAwaitingSmsOtp(false)}>
            تغيير الرقم
          </Button>
          <Button type="submit" className="flex-1" disabled={loading}>
            {loading ? "جارٍ التحقق..." : "تأكيد والدخول"}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold">
        <button
          type="button"
          onClick={() => {
            setMethod("password");
            setError(null);
          }}
          className={cn(
            "cursor-pointer rounded-lg py-2 transition",
            method === "password" ? "bg-white text-brand-700 shadow-2xs" : "text-slate-600",
          )}
        >
          هاتف + كلمة مرور
        </button>
        <button
          type="button"
          onClick={() => {
            setMethod("sms");
            setError(null);
          }}
          className={cn(
            "cursor-pointer rounded-lg py-2 transition",
            method === "sms" ? "bg-white text-brand-700 shadow-2xs" : "text-slate-600",
          )}
        >
          رمز تحقق SMS
        </button>
      </div>

      {method === "sms" ? (
        <form onSubmit={handleSendSmsOtp} className="space-y-3">
          <div className="relative">
            <Phone className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-slate-400" />
            <input
              type="tel"
              dir="ltr"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0770 000 0000"
              className="input pr-11 text-right"
            />
          </div>
          {error && <p className="rounded-xl bg-amber-50 p-2.5 text-xs leading-5 text-amber-900">{error}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            <MessageSquareCode className="size-4" />
            {loading ? "جارٍ الإرسال..." : "إرسال رمز تحقق SMS"}
          </Button>
        </form>
      ) : (
        <form onSubmit={handlePasswordSubmit} className="space-y-3">
          <div className="relative">
            <Phone className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-slate-400" />
            <input
              type="tel"
              dir="ltr"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0770 000 0000"
              className="input pr-11 text-right"
            />
          </div>

          <div>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-slate-400" />
              <input
                type="password"
                dir="ltr"
                required
                minLength={mode === "signup" ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "signup" ? "رمز قوي (8+ أحرف، A-a، رقم ورمز)" : "كلمة المرور"}
                className="input pr-11 text-right"
              />
            </div>
            {mode === "signup" && <PasswordStrengthMeter password={password} />}
          </div>

          {error && <p className="rounded-xl bg-red-50 p-2.5 text-xs text-red-600">{error}</p>}

          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            <Phone className="size-4" />
            {loading
              ? "جارٍ المعالجة..."
              : mode === "signup"
                ? "إنشاء حساب برقم الهاتف"
                : "الدخول برقم الهاتف"}
          </Button>

          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === "signin" ? "signup" : "signin"));
              setError(null);
            }}
            className="block w-full cursor-pointer text-center text-xs font-semibold text-brand-600 hover:underline"
          >
            {mode === "signup" ? "عندك حساب برقم الهاتف؟ سجل الدخول" : "أول مرة؟ أنشئ حساباً جديداً برقم هاتفك"}
          </button>
        </form>
      )}
    </div>
  );
}
