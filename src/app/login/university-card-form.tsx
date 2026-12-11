"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, KeyRound, Lock, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardBarcodeScanner } from "@/components/card-barcode-scanner";
import { cn } from "@/lib/utils";

export function UniversityCardLoginForm({ next = "/dashboard" }: { next?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [universityId, setUniversityId] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [stageId, setStageId] = useState<number>(1);
  const [studyType, setStudyType] = useState<"صباحي" | "مسائي">("صباحي");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      if (mode === "reset") {
        const res = await fetch("/api/auth/university-card/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            universityId: universityId.trim(),
            fullName: fullName.trim(),
            stageId,
            newPassword: password,
          }),
        });
        const json = (await res.json()) as { ok?: boolean; error?: string };
        setLoading(false);
        if (!res.ok || !json.ok) {
          setError(json.error ?? "تعذر إعادة ضبط كلمة المرور");
          return;
        }
        setMode("signin");
        setPassword("");
        setInfo("تمت إعادة ضبط كلمة المرور بنجاح ✓ يمكنك تسجيل الدخول الآن بالرمز الجديد.");
        return;
      }

      const res = await fetch("/api/auth/university-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          universityId: universityId.trim(),
          password,
          ...(mode === "signup" ? { fullName: fullName.trim(), stageId, studyType } : {}),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok || !json.ok) {
        setError(json.error ?? "تعذر التحقق من البطاقة الجامعية");
        setLoading(false);
        return;
      }

      router.push(next);
      router.refresh();
    } catch {
      setError("حدث خطأ بالاتصال، حاول مرة أخرى.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => {
            setMode("signin");
            setError(null);
            setInfo(null);
          }}
          className={cn(
            "cursor-pointer rounded-lg py-2 transition",
            mode === "signin" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600",
          )}
        >
          تسجيل الدخول
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setError(null);
            setInfo(null);
          }}
          className={cn(
            "cursor-pointer rounded-lg py-2 transition",
            mode === "signup" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600",
          )}
        >
          حساب جديد
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("reset");
            setError(null);
            setInfo(null);
          }}
          className={cn(
            "cursor-pointer rounded-lg py-2 transition",
            mode === "reset" ? "bg-white text-brand-700 shadow-sm" : "text-slate-600",
          )}
        >
          نسيت الرمز؟
        </button>
      </div>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="label mb-0">رقم الهوية الجامعية (الباركود)</label>
          <CardBarcodeScanner onDetected={(code) => setUniversityId(code)} compact />
        </div>

        <div className="relative">
          <CreditCard className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-slate-400" />
          <input
            type="text"
            dir="ltr"
            required
            value={universityId}
            onChange={(e) => setUniversityId(e.target.value)}
            placeholder="مثال: 25101138"
            className="input pr-10 font-mono text-left"
          />
        </div>
      </div>

      {(mode === "signup" || mode === "reset") && (
        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3">
          <p className="text-[11px] font-bold text-slate-600">
            {mode === "reset"
              ? "التحقق من بيانات البطاقة لإعادة ضبط كلمة المرور"
              : "بيانات البطاقة الجامعية"}
          </p>
          <div>
            <label className="label text-xs">الاسم الكامل كما في الهوية</label>
            <div className="relative">
              <User className="pointer-events-none absolute top-3 right-3 size-4 text-slate-400" />
              <input
                type="text"
                required
                minLength={5}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: عبد الله فاضل عبد عمران"
                className="input pr-9 text-sm"
              />
            </div>
          </div>
          <div className={mode === "signup" ? "grid grid-cols-2 gap-2.5" : ""}>
            <div>
              <label className="label text-xs">المرحلة</label>
              <select
                value={stageId}
                onChange={(e) => setStageId(Number(e.target.value))}
                className="input text-xs"
              >
                <option value={1}>المرحلة الأولى</option>
                <option value={2}>المرحلة الثانية</option>
                <option value={3}>المرحلة الثالثة</option>
                <option value={4}>المرحلة الرابعة</option>
                <option value={5}>المرحلة الخامسة</option>
              </select>
            </div>
            {mode === "signup" && (
              <div>
                <label className="label text-xs">الدراسة</label>
                <select
                  value={studyType}
                  onChange={(e) => setStudyType(e.target.value as "صباحي" | "مسائي")}
                  className="input text-xs"
                >
                  <option value="صباحي">صباحي</option>
                  <option value="مسائي">مسائي</option>
                </select>
              </div>
            )}
          </div>
        </div>
      )}

      <div>
        <label className="label">{mode === "reset" ? "كلمة المرور الجديدة" : "كلمة المرور"}</label>
        <div className="relative">
          {mode === "reset" ? (
            <KeyRound className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-slate-400" />
          ) : (
            <Lock className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-slate-400" />
          )}
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              mode === "reset"
                ? "اكتب كلمة مرور جديدة (6 أحرف على الأقل)"
                : mode === "signup"
                  ? "اختر كلمة مرور (6 أحرف على الأقل)"
                  : "أدخل كلمة المرور"
            }
            className="input pr-10"
          />
        </div>
      </div>

      {info && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
          {info}
        </p>
      )}

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={loading}>
        {loading
          ? "جاري المعالجة..."
          : mode === "reset"
            ? "إعادة ضبط كلمة المرور"
            : mode === "signup"
              ? "إنشاء حساب بالبطاقة الجامعية"
              : "دخول بالبطاقة الجامعية"}
      </Button>

      <p className="text-center text-[11px] leading-5 text-slate-400">
        {mode === "reset"
          ? "في حال تعذّر التطابق يمكنك مراجعة عمادة الكلية لإعادة تعيين رمزك فوراً."
          : "امسح باركود البطاقة بالكاميرا أو اختر صورة الهوية من جهازك لقراءة الرقم تلقائياً."}
      </p>
    </form>
  );
}
