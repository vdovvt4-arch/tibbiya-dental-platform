"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { Calendar, CheckCircle2, CreditCard, ImagePlus, KeyRound, Lock, ShieldCheck, Sparkles, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { CardBarcodeScanner } from "@/components/card-barcode-scanner";
import { PasswordStrengthMeter } from "@/components/password-strength-meter";
import { validateStrongPassword } from "@/lib/password-policy";
import { cn } from "@/lib/utils";

async function cropImageRegionToDataUrl(
  file: File,
  box: [number, number, number, number] | null,
): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        const size = 256;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(url);
          resolve(null);
          return;
        }

        if (box) {
          const [ymin, xmin, ymax, xmax] = box;
          const sx = Math.max(0, (xmin / 1000) * img.width);
          const sy = Math.max(0, (ymin / 1000) * img.height);
          const sw = Math.max(20, ((xmax - xmin) / 1000) * img.width);
          const sh = Math.max(20, ((ymax - ymin) / 1000) * img.height);
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);
        } else {
          // قص مربع وسطي إذا اختار الطالب صورة شخصية مباشرة
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        }

        const out = canvas.toDataURL("image/jpeg", 0.82);
        URL.revokeObjectURL(url);
        resolve(out);
      } catch {
        URL.revokeObjectURL(url);
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

export function UniversityCardLoginForm({
  next = "/dashboard",
  initialMode = "signin",
}: {
  next?: string;
  initialMode?: "signin" | "signup" | "reset";
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup" | "reset">(initialMode);
  const [universityId, setUniversityId] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [birthYear, setBirthYear] = useState<string>("");
  const [googleVerifiedEmail, setGoogleVerifiedEmail] = useState<string | null>(null);
  const [checkingGoogle, setCheckingGoogle] = useState(false);
  const [stageId, setStageId] = useState<number>(1);
  const [studyType, setStudyType] = useState<"صباحي" | "مسائي">("صباحي");
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(null);
  const [scanningCard, setScanningCard] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    try {
      const rawDraft = sessionStorage.getItem("tibbiya_card_draft");
      if (rawDraft) {
        const d = JSON.parse(rawDraft) as {
          universityId?: string;
          fullName?: string;
          birthYear?: string;
          stageId?: number;
          studyType?: "صباحي" | "مسائي";
        };
        if (d.universityId) setUniversityId(d.universityId);
        if (d.fullName) setFullName(d.fullName);
        if (d.birthYear) setBirthYear(d.birthYear);
        if (d.stageId) setStageId(d.stageId);
        if (d.studyType) setStudyType(d.studyType);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (mode !== "reset" && mode !== "signup") return;
    let cancelled = false;
    setCheckingGoogle(true);
    fetch("/api/auth/google-reset-status")
      .then((r) => r.json())
      .then((d: { verified?: boolean; email?: string | null }) => {
        if (!cancelled) {
          setGoogleVerifiedEmail(d.verified && d.email ? d.email : null);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCheckingGoogle(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode]);

  async function startGoogleVerification(intent: "google-reset" | "google-signup") {
    setError(null);
    setCheckingGoogle(true);
    try {
      sessionStorage.setItem(
        "tibbiya_card_draft",
        JSON.stringify({ universityId, fullName, birthYear, stageId, studyType }),
      );
    } catch {
      // ignore storage errors
    }
    const supabase = createClient();
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?intent=${intent}`,
        queryParams: { prompt: "select_account" },
      },
    });
    if (oauthErr) {
      setCheckingGoogle(false);
      setError("تعذر الاتصال بـ Google للتحقق، حاول مرة أخرى.");
    }
  }

  const currentYear = new Date().getFullYear();
  const parsedBirth = Number(birthYear);
  const calculatedAge =
    Number.isInteger(parsedBirth) && parsedBirth >= 1970 && parsedBirth <= currentYear - 15
      ? currentYear - parsedBirth
      : null;

  async function handleSmartCardPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setError(null);
    setInfo(null);
    setScanningCard(true);

    // 1) محاولة قراءة الباركود محلياً من الصورة
    const objUrl = URL.createObjectURL(file);
    try {
      const reader = new BrowserMultiFormatReader();
      const decoded = await reader.decodeFromImageUrl(objUrl);
      const code = decoded?.getText()?.trim().replace(/[\s\-]/g, "");
      if (code) setUniversityId(code);
    } catch {
      // قد يكون الباركود مائلاً أو غير مقروء محلياً — نكمل عبر الخادم
    } finally {
      URL.revokeObjectURL(objUrl);
    }

    // 2) استخراج الاسم والعمر والمرحلة والصورة عبر الخادم
    try {
      const fd = new FormData();
      fd.append("card", file);
      const res = await fetch("/api/auth/university-card/scan", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as {
        aiEnabled?: boolean;
        universityId?: string | null;
        fullName?: string | null;
        birthYear?: number | null;
        age?: number | null;
        stageId?: number | null;
        studyType?: "صباحي" | "مسائي" | null;
        photoBox?: [number, number, number, number] | null;
        error?: string;
      };

      if (data.error) {
        setError(data.error);
        setScanningCard(false);
        return;
      }

      if (data.universityId) setUniversityId(data.universityId);
      if (data.fullName) setFullName(data.fullName);
      if (data.birthYear) setBirthYear(String(data.birthYear));
      if (data.stageId) setStageId(data.stageId);
      if (data.studyType) setStudyType(data.studyType);

      if (data.photoBox) {
        const cropped = await cropImageRegionToDataUrl(file, data.photoBox);
        if (cropped) setAvatarDataUrl(cropped);
      }

      if (data.aiEnabled && (data.fullName || data.birthYear || data.universityId)) {
        setInfo("تم استخراج بيانات البطاقة الجامعية والصورة بنجاح ✓ يمكنك مراجعتها أو تعديلها.");
      } else {
        setInfo("تمت قراءة صورة البطاقة — أكمل أو تأكد من الاسم وسنة الولادة وأضف صورتك الشخصية.");
      }
    } catch {
      setError("تعذر تحليل صورة البطاقة، يمكنك كتابة البيانات يدوياً.");
    } finally {
      setScanningCard(false);
    }
  }

  async function handlePickPersonalAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const cropped = await cropImageRegionToDataUrl(file, null);
    if (cropped) setAvatarDataUrl(cropped);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);

    try {
      if (mode === "reset") {
        if (!googleVerifiedEmail) {
          setLoading(false);
          setError("يرجى تأكيد هويتك عبر حساب Google أولاً قبل إعادة ضبط الرمز.");
          return;
        }
        const pwCheck = validateStrongPassword(password, {
          universityId: universityId.trim(),
          fullName: fullName.trim(),
          email: googleVerifiedEmail,
        });
        if (!pwCheck.valid) {
          setLoading(false);
          setError(pwCheck.firstError ?? "كلمة المرور لا تستوفي شروط الحماية المطلوبة.");
          return;
        }

        const res = await fetch("/api/auth/university-card/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            universityId: universityId.trim(),
            fullName: fullName.trim(),
            stageId,
            birthYear: parsedBirth || null,
            newPassword: password,
          }),
        });
        const json = (await res.json()) as { ok?: boolean; error?: string };
        setLoading(false);
        if (!res.ok || !json.ok) {
          setError(json.error ?? "تعذر إعادة ضبط كلمة المرور");
          return;
        }
        setGoogleVerifiedEmail(null);
        setMode("signin");
        setPassword("");
        setInfo("تمت إعادة ضبط كلمة المرور بنجاح بعد التحقق عبر Google ✓ يمكنك الدخول الآن.");
        return;
      }

      if (mode === "signup") {
        if (!googleVerifiedEmail) {
          setLoading(false);
          setError("لتأكيد التسجيل رسمياً: يرجى تأكيد حسابك عبر Google أولاً.");
          return;
        }
        const pwCheck = validateStrongPassword(password, {
          universityId: universityId.trim(),
          fullName: fullName.trim(),
          email: googleVerifiedEmail,
        });
        if (!pwCheck.valid) {
          setLoading(false);
          setError(pwCheck.firstError ?? "كلمة المرور لا تستوفي شروط الحماية المطلوبة.");
          return;
        }
      }

      const res = await fetch("/api/auth/university-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          universityId: universityId.trim(),
          password,
          ...(mode === "signup"
            ? {
                fullName: fullName.trim(),
                stageId,
                studyType,
                birthYear: parsedBirth || null,
                avatarDataUrl,
              }
            : {}),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; redirectTo?: string; error?: string };

      if (!res.ok || !json.ok) {
        setError(json.error ?? "تعذر التحقق من البطاقة الجامعية");
        setLoading(false);
        return;
      }

      try {
        sessionStorage.removeItem("tibbiya_card_draft");
      } catch {}

      router.push(json.redirectTo ?? next);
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

      {mode === "signup" && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-brand-900">
                <Sparkles className="size-3.5 text-brand-600" />
                قراءة الاسم والعمر والصورة من بطاقتك
              </p>
              <p className="text-[11px] text-slate-600">
                صوّر بطاقتك الجامعية لتعبئة الاسم، رقم الهوية، العمر، والصورة تلقائياً.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-brand-700">
              <ImagePlus className="size-3.5" />
              <span>{scanningCard ? "جاري القراءة..." : "ارفع صورة البطاقة"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                disabled={scanningCard}
                onChange={handleSmartCardPhoto}
              />
            </label>
          </div>
        </div>
      )}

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
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold text-slate-600">
              {mode === "reset"
                ? "التحقق من بيانات البطاقة لإعادة ضبط كلمة المرور"
                : "بيانات البطاقة الجامعية"}
            </p>
            {mode === "signup" && (
              <div className="flex items-center gap-2">
                {avatarDataUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarDataUrl}
                    alt="صورة الطالب"
                    className="size-10 rounded-xl border border-brand-200 object-cover shadow-xs"
                  />
                )}
                <label className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100">
                  {avatarDataUrl ? "تغيير الصورة" : "+ صورة البطاقة"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={handlePickPersonalAvatar}
                  />
                </label>
              </div>
            )}
          </div>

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

          <div className={mode === "signup" ? "grid grid-cols-3 gap-2" : "grid grid-cols-2 gap-2"}>
            <div>
              <label className="label text-xs">
                سنة الولادة {calculatedAge ? `(${calculatedAge} سنة)` : ""}
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute top-3 right-2.5 size-3.5 text-slate-400" />
                <input
                  type="number"
                  dir="ltr"
                  min={1975}
                  max={currentYear - 15}
                  value={birthYear}
                  onChange={(e) => setBirthYear(e.target.value)}
                  placeholder="2007"
                  className="input pr-8 text-xs font-mono"
                />
              </div>
            </div>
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

      {(mode === "reset" || mode === "signup") && (
        <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-3.5">
          {googleVerifiedEmail ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-bold text-emerald-700">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                {mode === "signup"
                  ? `تم تأكيد التسجيل رسمياً عبر Google (${googleVerifiedEmail})`
                  : `تم التحقق من هويتك عبر Google (${googleVerifiedEmail})`}
              </span>
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/auth/google-reset-status", { method: "DELETE" });
                  setGoogleVerifiedEmail(null);
                  void startGoogleVerification(mode === "signup" ? "google-signup" : "google-reset");
                }}
                className="cursor-pointer font-semibold text-brand-700 underline"
              >
                تغيير الحساب
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-brand-900">
                <ShieldCheck className="size-4 shrink-0 text-brand-600" />
                {mode === "signup"
                  ? "الخطوة 1: تأكيد التسجيل الرسمي عبر حساب Google"
                  : "الخطوة 1: الحماية الإلزامية عبر حساب Google"}
              </p>
              <p className="text-[11px] leading-5 text-slate-600">
                {mode === "signup"
                  ? "لتوثيق تسجيلك بشكل رسمي وحماية هويتك الجامعية ومنع الحسابات الوهمية، أكّد بريدك عبر Google."
                  : "لحماية حسابك ومنع أي شخص يحمل صورة بطاقتك من تغيير الرمز، يجب تأكيد هويتك بحساب Google أولاً."}
              </p>
              <Button
                type="button"
                variant="white"
                size="sm"
                className="w-full font-bold text-slate-800"
                disabled={checkingGoogle}
                onClick={() => void startGoogleVerification(mode === "signup" ? "google-signup" : "google-reset")}
              >
                <ShieldCheck className="size-4 text-emerald-600" />
                {checkingGoogle
                  ? "جارٍ التحويل إلى Google..."
                  : mode === "signup"
                    ? "تأكيد التسجيل بحساب Google الرسمي الآن"
                    : "تأكيد الهوية عبر حساب Google الآن"}
              </Button>
            </div>
          )}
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
            minLength={mode === "signin" ? 1 : 8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              mode === "reset"
                ? "اكتب كلمة مرور قوية (8+ أحرف، كبير وصغير، رقم ورمز)"
                : mode === "signup"
                  ? "اختر كلمة مرور قوية (8+ أحرف، A-a، رقم ورمز)"
                  : "أدخل كلمة المرور"
            }
            className="input pr-10"
          />
        </div>
        {(mode === "signup" || mode === "reset") && (
          <PasswordStrengthMeter password={password} universityId={universityId} fullName={fullName} />
        )}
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
          : "امسح باركود البطاقة بالكاميرا أو ارفع صورة البطاقة لقراءة الاسم والعمر والصورة تلقائياً."}
      </p>
    </form>
  );
}
