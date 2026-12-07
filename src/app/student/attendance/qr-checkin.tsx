"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, Hash, XCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface DetectedBarcode {
  rawValue: string;
}

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}

export function QrCheckin({
  initialSession,
  initialToken,
}: {
  initialSession?: string;
  initialToken?: string;
}) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    ok: boolean;
    message: string;
    detail?: string;
  } | null>(null);

  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ranInitial = useRef(false);

  async function submitQrParams(sessionId: string, token: string) {
    setLoading(true);
    setResult(null);
    const supabase = createClient();
    const { data, error } = await supabase.rpc("submit_qr_attendance", {
      p_session: sessionId,
      p_token: token,
    });
    setLoading(false);

    if (error || !data) {
      setResult({
        ok: false,
        message: error?.message ?? "تعذر تسجيل الحضور، تأكد من مسح الرمز الظاهر حالياً.",
      });
      return;
    }

    const payload = data as { subject_name?: string; session_title?: string };
    setResult({
      ok: true,
      message: "تم تسجيل حضورك بنجاح 🎉",
      detail: `${payload.subject_name ?? ""} — ${payload.session_title ?? ""}`,
    });
    router.refresh();
  }

  useEffect(() => {
    if (initialSession && initialToken && !ranInitial.current) {
      ranInitial.current = true;
      submitQrParams(initialSession, initialToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSession, initialToken]);

  async function handleCodeSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    setLoading(true);
    setResult(null);

    const supabase = createClient();
    const { data, error } = await supabase.rpc("submit_code_attendance", {
      p_code: code.trim(),
    });
    setLoading(false);

    if (error || !data) {
      setResult({
        ok: false,
        message: error?.message ?? "رمز الحضور غير صحيح أو منتهي الصلاحية.",
      });
      return;
    }

    const payload = data as { subject_name?: string; session_title?: string };
    setCode("");
    setResult({
      ok: true,
      message: "تم تسجيل حضورك بنجاح 🎉",
      detail: `${payload.subject_name ?? ""} — ${payload.session_title ?? ""}`,
    });
    router.refresh();
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  }

  useEffect(() => {
    return () => stopCamera();
  }, []);

  async function startCamera() {
    setCameraError(null);
    const DetectorCtor = (
      window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike }
    ).BarcodeDetector;

    if (!DetectorCtor) {
      setCameraError(
        "متصفحك لا يدعم المسح المباشر داخل الصفحة. افتح تطبيق الكاميرا في هاتفك ووجّهه نحو رمز QR مباشرة، أو اكتب الرمز المكوّن من 12 حرفاً بالأسفل.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setScanning(true);

      setTimeout(async () => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        const detector = new DetectorCtor({ formats: ["qr_code"] });
        const loop = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            if (barcodes.length > 0 && barcodes[0].rawValue) {
              const raw = barcodes[0].rawValue;
              stopCamera();
              try {
                const u = new URL(raw);
                const s = u.searchParams.get("s");
                const t = u.searchParams.get("t");
                if (s && t) {
                  await submitQrParams(s, t);
                  return;
                }
              } catch {
                // ليس رابطاً كاملاً — جربه كرمز مباشر
              }
              setCode(raw);
              return;
            }
          } catch {
            // تجاهل أخطاء الإطار الفردي
          }
          requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      }, 150);
    } catch {
      setCameraError("تعذر الوصول إلى الكاميرا. تأكد من منح صلاحية الكاميرا أو استخدم إدخال الرمز يدوياً.");
    }
  }

  return (
    <div className="space-y-6">
      {result && (
        <div
          className={
            result.ok
              ? "flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900"
              : "flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900"
          }
        >
          {result.ok ? (
            <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-emerald-600" />
          ) : (
            <XCircle className="mt-0.5 size-6 shrink-0 text-red-600" />
          )}
          <div>
            <p className="font-bold">{result.message}</p>
            {result.detail && <p className="mt-1 text-sm">{result.detail}</p>}
          </div>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {/* مسح الكاميرا */}
        <Card className="flex flex-col justify-between space-y-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Camera className="size-5 text-brand-600" />
              المسح بالكاميرا
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-500">
              يمكنك فتح كاميرا هاتفك العادية وتوجيهها نحو شاشة الأستاذ مباشرة، أو فتح الماسح هنا:
            </p>
          </div>

          {scanning ? (
            <div className="space-y-3">
              <video
                ref={videoRef}
                playsInline
                muted
                className="aspect-square w-full rounded-2xl bg-black object-cover"
              />
              <Button variant="danger" className="w-full" onClick={stopCamera}>
                إيقاف الكاميرا
              </Button>
            </div>
          ) : (
            <Button variant="secondary" size="lg" className="w-full" onClick={startCamera} disabled={loading}>
              <Camera className="size-5" />
              تشغيل كاميرا المسح
            </Button>
          )}

          {cameraError && (
            <p className="rounded-xl bg-amber-50 p-3 text-xs leading-6 text-amber-900">{cameraError}</p>
          )}
        </Card>

        {/* إدخال الرمز يدوياً */}
        <Card className="flex flex-col justify-between space-y-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Hash className="size-5 text-brand-600" />
              إدخال الرمز البديل
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-500">
              أدخل الرمز المتغيّر الظاهر أسفل الـ QR على شاشة الأستاذ:
            </p>
          </div>

          <form onSubmit={handleCodeSubmit} className="space-y-3">
            <input
              dir="ltr"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="مثال: A1B2C3D4E5F6"
              className="input text-center font-mono text-lg tracking-widest uppercase"
            />
            <Button type="submit" size="lg" className="w-full" disabled={loading || code.trim().length < 6}>
              {loading ? "جارٍ التحقق..." : "تسجيل الحضور الآن"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
