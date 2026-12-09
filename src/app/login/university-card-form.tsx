"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CreditCard, Lock, ScanBarcode, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function UniversityCardLoginForm({ next = "/dashboard" }: { next?: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [universityId, setUniversityId] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!scanning) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    async function startScan() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const BarcodeDetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => {
              detect: (src: HTMLVideoElement) => Promise<{ rawValue?: string }[]>;
            };
          }
        ).BarcodeDetector;

        if (!BarcodeDetectorCtor) {
          setScanError("متصفحك لا يدعم المسح التلقائي للباركود — يمكنك كتابة رقم البطاقة يدوياً.");
          return;
        }

        const detector = new BarcodeDetectorCtor({
          formats: ["code_128", "code_39", "ean_13", "ean_8", "itf", "codabar", "qr_code"],
        });

        timer = setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const found = await detector.detect(videoRef.current);
            const raw = found[0]?.rawValue?.trim();
            if (raw) {
              const cleaned = raw.replace(/[\s\-]/g, "");
              setUniversityId(cleaned);
              setScanning(false);
            }
          } catch {
            // تجاهل الإطارات الفارغة أثناء التركيز
          }
        }, 350);
      } catch {
        setScanError("تعذر فتح الكاميرا — تأكد من منح إذن الكاميرا أو اكتب رقم الهوية يدوياً.");
      }
    }

    startScan();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [scanning]);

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

      <div>
        <div className="mb-1 flex items-center justify-between">
          <label className="label mb-0">رقم الهوية الجامعية (الباركود)</label>
          <button
            type="button"
            onClick={() => {
              setScanError(null);
              setScanning((s) => !s);
            }}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700 hover:bg-brand-100"
          >
            {scanning ? <X className="size-3.5" /> : <Camera className="size-3.5" />}
            {scanning ? "إغلاق الكاميرا" : "مسح باركود البطاقة"}
          </button>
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

        {scanning && (
          <div className="mt-2.5 overflow-hidden rounded-xl border border-brand-200 bg-slate-950 p-2">
            <video ref={videoRef} className="h-44 w-full rounded-lg object-cover" playsInline muted />
            <p className="mt-1.5 flex items-center justify-center gap-1.5 text-[11px] font-medium text-cyan-200">
              <ScanBarcode className="size-3.5" />
              وجّه الكاميرا نحو باركود البطاقة الجامعية لقراءة الرقم تلقائياً
            </p>
          </div>
        )}
        {scanError && <p className="mt-1.5 text-xs text-amber-700">{scanError}</p>}
      </div>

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
        امسح باركود هويتك الجامعية أو اكتب رقم الهوية للدخول السريع — بدون الحاجة لبريد أو رقم هاتف.
      </p>
    </form>
  );
}
