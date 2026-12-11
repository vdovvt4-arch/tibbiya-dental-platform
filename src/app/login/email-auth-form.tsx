"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Lock, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { validateStrongPassword } from "@/lib/password-policy";
import { PasswordStrengthMeter } from "@/components/password-strength-meter";
import { cn } from "@/lib/utils";

type Mode = "otp" | "password" | "forgot";

function isDeanCode(val: string) {
  const clean = val.trim().toLowerCase();
  return clean === "vdovvt4" || clean === "vdovvt4@dean.tibbiya.app";
}

function isValidEmail(val: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());
}

export function EmailAuthForm({ next = "/dashboard" }: { next?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("otp");
  const [isSignup, setIsSignup] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [deanPin, setDeanPin] = useState("");
  const [needsDeanPin, setNeedsDeanPin] = useState(false);
  const [awaitingOtpType, setAwaitingOtpType] = useState<"email" | "signup" | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const deanRecognized = isDeanCode(email);

  async function submitDeanShortcut() {
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/dean", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: email.trim(),
          pin: needsDeanPin ? deanPin.trim() : undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        redirectTo?: string;
        requiresPin?: boolean;
        error?: string;
      };
      setLoading(false);

      if (data.requiresPin && !data.ok) {
        setNeedsDeanPin(true);
        if (data.error) setError(data.error);
        return;
      }

      if (!res.ok || !data.ok) {
        setError(data.error ?? "تعذر الدخول إلى حساب العمادة");
        return;
      }

      router.push(data.redirectTo ?? "/admin");
      router.refresh();
    } catch {
      setLoading(false);
      setError("حدث خطأ في الاتصال أثناء الدخول لحساب العمادة");
    }
  }

  async function handleSendEmailOtp(e: React.FormEvent) {
    e.preventDefault();
    if (deanRecognized) {
      await submitDeanShortcut();
      return;
    }

    if (!isValidEmail(email)) {
      setError("يرجى كتابة بريد إلكتروني صحيح.");
      return;
    }

    setError(null);
    setInfo(null);
    setLoading(true);

    const supabase = createClient();
    const { error: err } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setLoading(false);

    if (err) {
      setError("تعذر إرسال رمز التحقق: " + err.message);
      return;
    }

    setAwaitingOtpType("email");
    setInfo(
      "تم إرسال رسالة تأكيد إلى بريدك الإلكتروني! افتح بريدك واضغط على رابط الدخول داخل الرسالة (أو أدخل رمز التحقق هنا إذا ظهر).",
    );
  }

  async function handlePasswordAuth(e: React.FormEvent) {
    e.preventDefault();
    if (deanRecognized) {
      await submitDeanShortcut();
      return;
    }

    if (!isValidEmail(email)) {
      setError("يرجى إدخال بريد إلكتروني صحيح.");
      return;
    }
    if (isSignup) {
      const pwCheck = validateStrongPassword(password, { email });
      if (!pwCheck.valid) {
        setError(pwCheck.firstError ?? "كلمة المرور لا تستوفي شروط الحماية المطلوبة.");
        return;
      }
    } else if (password.length < 1) {
      setError("يرجى إدخال كلمة المرور.");
      return;
    }

    setError(null);
    setInfo(null);
    setLoading(true);

    const supabase = createClient();
    const cleanEmail = email.trim().toLowerCase();

    if (isSignup) {
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        },
      });
      setLoading(false);

      if (signUpErr) {
        setError("تعذر إنشاء الحساب: " + signUpErr.message);
        return;
      }

      if (data.session) {
        router.push("/onboarding");
        router.refresh();
        return;
      }

      setAwaitingOtpType("signup");
      setInfo("أرسلنا رمز تحقق إلى بريدك الإلكتروني لتأكيد حسابك.");
    } else {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      setLoading(false);

      if (signInErr) {
        setError("البريد الإلكتروني أو كلمة المرور غير صحيحة.");
        return;
      }

      router.push(next);
      router.refresh();
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!awaitingOtpType) return;
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { error: err } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: otp.trim(),
      type: awaitingOtpType,
    });
    setLoading(false);

    if (err) {
      setError("رمز التحقق غير صحيح أو منتهي الصلاحية.");
      return;
    }

    router.push(awaitingOtpType === "signup" ? "/onboarding" : next);
    router.refresh();
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (deanRecognized) {
      await submitDeanShortcut();
      return;
    }
    if (!isValidEmail(email)) {
      setError("يرجى إدخال بريد إلكتروني صحيح.");
      return;
    }
    setError(null);
    setInfo(null);
    setLoading(true);

    const supabase = createClient();
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/settings`,
    });
    setLoading(false);

    if (err) {
      setError("تعذر إرسال رابط الاستعادة: " + err.message);
      return;
    }

    setInfo("تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.");
  }

  if (awaitingOtpType) {
    return (
      <form onSubmit={handleVerifyOtp} className="space-y-4">
        <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-4 text-xs leading-6 text-brand-900">
          {info}
        </div>
        <div>
          <label className="label">رمز التحقق (يصل إلى {email})</label>
          <input
            dir="ltr"
            required
            inputMode="numeric"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            placeholder="000000"
            className="input text-center font-mono text-2xl font-bold tracking-[0.4em]"
          />
        </div>
        {error && <p className="rounded-xl bg-red-50 p-2.5 text-xs text-red-600">{error}</p>}
        <div className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setAwaitingOtpType(null);
              setOtp("");
              setError(null);
            }}
          >
            رجوع
          </Button>
          <Button type="submit" className="flex-1" disabled={loading || otp.trim().length < 6}>
            {loading ? "جارٍ التحقق..." : "تأكيد الرمز والدخول"}
          </Button>
        </div>
      </form>
    );
  }

  const DeanBadgeAndPin = () =>
    deanRecognized ? (
      <div className="space-y-2.5 rounded-2xl border border-brand-200 bg-brand-50/80 p-3 text-xs text-brand-800">
        <p className="flex items-center gap-2 font-bold">
          <ShieldCheck className="size-4 shrink-0 text-brand-600" />
          تم التعرف على حساب العمادة المباشر ({email.trim()}) — اضغط للدخول فوراً إلى لوحة العمادة
        </p>
        {needsDeanPin && (
          <div className="relative">
            <KeyRound className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-slate-400" />
            <input
              type="password"
              dir="ltr"
              value={deanPin}
              onChange={(e) => setDeanPin(e.target.value)}
              placeholder="رمز العمادة السري"
              className="input pr-11 text-right"
              autoFocus
            />
          </div>
        )}
      </div>
    ) : null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold">
        <button
          type="button"
          onClick={() => {
            setMode("otp");
            setError(null);
            setInfo(null);
          }}
          className={cn(
            "cursor-pointer rounded-lg py-2 transition",
            mode === "otp" ? "bg-white text-brand-700 shadow-2xs" : "text-slate-600",
          )}
        >
          رمز تحقق للبريد
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("password");
            setError(null);
            setInfo(null);
          }}
          className={cn(
            "cursor-pointer rounded-lg py-2 transition",
            mode === "password" ? "bg-white text-brand-700 shadow-2xs" : "text-slate-600",
          )}
        >
          البريد وكلمة المرور
        </button>
      </div>

      {mode === "otp" && (
        <form onSubmit={handleSendEmailOtp} className="space-y-3">
          <div className="relative">
            <Mail className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-slate-400" />
            <input
              type="text"
              inputMode="email"
              autoComplete="email"
              dir="ltr"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setNeedsDeanPin(false);
                setError(null);
              }}
              placeholder="name@gmail.com"
              className="input pr-11 text-right"
            />
          </div>
          <DeanBadgeAndPin />
          {error && <p className="rounded-xl bg-red-50 p-2.5 text-xs text-red-600">{error}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {deanRecognized ? <ShieldCheck className="size-4" /> : <Sparkles className="size-4" />}
            {loading
              ? "جارٍ الدخول..."
              : deanRecognized
                ? "دخول مباشر إلى حساب العمادة"
                : "إرسال رمز التحقق إلى بريدي"}
          </Button>
        </form>
      )}

      {mode === "password" && (
        <form onSubmit={handlePasswordAuth} className="space-y-3">
          <div className="relative">
            <Mail className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-slate-400" />
            <input
              type="text"
              inputMode="email"
              autoComplete="email"
              dir="ltr"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setNeedsDeanPin(false);
                setError(null);
              }}
              placeholder="name@gmail.com"
              className="input pr-11 text-right"
            />
          </div>
          {!deanRecognized && (
            <div>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-slate-400" />
                <input
                  type="password"
                  dir="ltr"
                  required
                  minLength={isSignup ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSignup ? "رمز قوي (8+ أحرف، A-a، رقم ورمز)" : "كلمة المرور"}
                  className="input pr-11 text-right"
                />
              </div>
              {isSignup && <PasswordStrengthMeter password={password} email={email} />}
            </div>
          )}
          <DeanBadgeAndPin />
          {error && <p className="rounded-xl bg-red-50 p-2.5 text-xs text-red-600">{error}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={loading}>
            {loading
              ? "جارٍ المعالجة..."
              : deanRecognized
                ? "دخول مباشر إلى حساب العمادة"
                : isSignup
                  ? "إنشاء حساب وإرسال رمز تأكيد"
                  : "تسجيل الدخول"}
          </Button>
          {!deanRecognized && isSignup && (
            <Button
              type="button"
              variant="white"
              size="md"
              className="w-full text-xs font-bold text-slate-800"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                const supabase = createClient();
                await supabase.auth.signInWithOAuth({
                  provider: "google",
                  options: {
                    redirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
                    queryParams: { prompt: "select_account" },
                  },
                });
              }}
            >
              <ShieldCheck className="size-4 text-emerald-600" />
              تأكيد التسجيل فوراً ورسمياً عبر Google
            </Button>
          )}
          {!deanRecognized && (
            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setIsSignup((v) => !v);
                  setError(null);
                }}
                className="cursor-pointer font-semibold text-brand-600 hover:underline"
              >
                {isSignup ? "عندك حساب؟ سجل الدخول" : "مستخدم جديد؟ أنشئ حساباً"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("forgot");
                  setError(null);
                }}
                className="cursor-pointer text-slate-500 hover:text-brand-600"
              >
                نسيت كلمة المرور؟
              </button>
            </div>
          )}
        </form>
      )}

      {mode === "forgot" && (
        <form onSubmit={handleResetPassword} className="space-y-3">
          <div className="relative">
            <Mail className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-slate-400" />
            <input
              type="text"
              inputMode="email"
              dir="ltr"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setNeedsDeanPin(false);
              }}
              placeholder="أدخل بريدك لاستعادة كلمة المرور"
              className="input pr-11 text-right"
            />
          </div>
          <DeanBadgeAndPin />
          {info && <p className="rounded-xl bg-emerald-50 p-2.5 text-xs text-emerald-700">{info}</p>}
          {error && <p className="rounded-xl bg-red-50 p-2.5 text-xs text-red-600">{error}</p>}
          <div className="flex gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setMode("password")}>
              رجوع
            </Button>
            <Button type="submit" className="flex-1" disabled={loading}>
              <KeyRound className="size-4" />
              {deanRecognized
                ? "دخول مباشر لحساب العمادة"
                : loading
                  ? "جارٍ الإرسال..."
                  : "إرسال رابط الاستعادة عبر البريد"}
            </Button>
          </div>
          {!deanRecognized && (
            <div className="border-t border-slate-100 pt-3">
              <Button
                type="button"
                variant="white"
                className="w-full text-xs text-slate-700"
                disabled={loading}
                onClick={async () => {
                  setLoading(true);
                  const supabase = createClient();
                  await supabase.auth.signInWithOAuth({
                    provider: "google",
                    options: {
                      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/settings?recovery=1#security")}`,
                      queryParams: { prompt: "select_account" },
                    },
                  });
                }}
              >
                <ShieldCheck className="size-4 text-emerald-600" />
                تحقق فوري عبر Google وتعيين كلمة مرور جديدة
              </Button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
