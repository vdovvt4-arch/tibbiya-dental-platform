"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Lock, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { CardBarcodeScanner } from "@/components/card-barcode-scanner";
import { cn } from "@/lib/utils";

export function UniversityCardLoginForm({ next = "/dashboard" }: { next?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [universityId, setUniversityId] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [stageId, setStageId] = useState<number>(1);
  const [studyType, setStudyType] = useState<"صباحي" | "مسائي">("صباحي");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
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
      const json = (await res.json()) as { ok?: boolean; email?: string; error?: string };

      if (!res.ok || !json.email) {
        setError(json.error ?? "تعذر التحقق من البطاقة الجامعية");
        setLoading(false);
        return;
      }

      const supabase = createClient();
      const { error: signErr } = await supabase.auth.signInWithPassword({
        email: json.email,
        password,
      });

      if (signErr) {
        if (json.email.endsWith("@card.tibbiya.app")) {
          setError("رقم البطاقة الجامعية أو كلمة المرور غير صحيحة.");
        } else {
          setError(
            "هذه البطاقة مرتبطة بحساب مسجل بـ Google أو البريد الإلكتروني — تأكد من كلمة المرور أو ادخل من تبويب Google/البريد.",
          );
        }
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
      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => {
            setMode("signin");
            setError(null);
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
          }}
          className={cn(
            "cursor-pointer rounded-lg py-2 transition",
            mode === "signup" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600",
          )}
        >
          حساب جديد بالبطاقة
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

      {mode === "signup" && (
        <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3">
          <p className="text-[11px] font-bold text-slate-600">بيانات البطاقة الجامعية</p>
          <div>
            <label className="label text-xs">الاسم الكامل كما في الهوية</label>
            <div className="relative">
              <User className="pointer-events-none absolute top-3 right-3 size-4 text-slate-400" />
              <input
                type="text"
                required
                minLength={3}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: عبد الله فاضل عبد عمران"
                className="input pr-9 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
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
          </div>
        </div>
      )}

      <div>
        <label className="label">كلمة المرور</label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-3.5 right-3.5 size-4 text-slate-400" />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === "signup" ? "اختر كلمة مرور (6 أحرف على الأقل)" : "أدخل كلمة المرور"}
            className="input pr-10"
          />
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={loading}>
        {loading
          ? "جاري التحقق..."
          : mode === "signup"
            ? "إنشاء حساب بالبطاقة الجامعية"
            : "دخول بالبطاقة الجامعية"}
      </Button>

      <p className="text-center text-[11px] leading-5 text-slate-400">
        امسح باركود البطاقة بالكاميرا أو اختر صورة الهوية من جهازك لقراءة الرقم تلقائياً (يعمل على الآيفون والأندرويد).
      </p>
    </form>
  );
}
