"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Camera, CheckCircle2, ScanBarcode, X, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { markAttendanceByUniversityId } from "./actions";

export function BarcodeAttendanceScanner({
  subjectId,
  sessionId,
  onStudentMarked,
}: {
  subjectId: string;
  sessionId: string;
  onStudentMarked: (studentId: string) => void;
}) {
  const [manualId, setManualId] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastScannedRef = useRef<{ id: string; at: number } | null>(null);

  function submitUniversityId(rawId: string) {
    const clean = rawId.trim();
    if (!clean) return;
    startTransition(async () => {
      const res = await markAttendanceByUniversityId(subjectId, sessionId, clean);
      if (res.error) {
        setScanMsg({ ok: false, text: res.error });
      } else if (res.studentId) {
        onStudentMarked(res.studentId);
        setManualId("");
        setScanMsg({
          ok: true,
          text: `تم تسجيل حضور: ${res.studentName ?? "طالب"} (${res.universityId}) ✓`,
        });
      }
    });
  }

  useEffect(() => {
    if (!scanning) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    async function runCamera() {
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
          setScanMsg({
            ok: false,
            text: "متصفحك لا يدعم قراءة الباركود بالكاميرا — استخدم خانة الإدخال السريع أو قارئ USB.",
          });
          return;
        }

        const detector = new BarcodeDetectorCtor({
          formats: ["code_128", "code_39", "ean_13", "codabar", "itf"],
        });

        timer = setInterval(async () => {
          if (!videoRef.current || cancelled) return;
          try {
            const found = await detector.detect(videoRef.current);
            const val = found[0]?.rawValue?.trim();
            if (!val) return;
            const now = Date.now();
            if (
              lastScannedRef.current &&
              lastScannedRef.current.id === val &&
              now - lastScannedRef.current.at < 2500
            ) {
              return;
            }
            lastScannedRef.current = { id: val, at: now };
            submitUniversityId(val);
          } catch {
            // تجاهل الإطارات الفارغة
          }
        }, 350);
      } catch {
        setScanMsg({ ok: false, text: "تعذر فتح الكاميرا، يمكنك كتابة رقم الهوية مباشرة." });
      }
    }

    void runCamera();
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanning, subjectId, sessionId]);

  return (
    <Card className="border-emerald-200/80 bg-gradient-to-l from-emerald-50/70 via-white to-cyan-50/50 p-4 dark:border-emerald-500/30 dark:from-emerald-950/30 dark:via-slate-900 dark:to-cyan-950/20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white">
            <ScanBarcode className="size-5 text-emerald-600" />
            تحضير سريع بباركود الهوية الجامعية
          </h4>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            مرّر باركود بطاقة الطالب أمام الكاميرا أو اكتب رقم الهوية (يدعم قارئ الباركود USB).
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant={scanning ? "danger" : "primary"}
          onClick={() => setScanning((s) => !s)}
        >
          {scanning ? (
            <>
              <X className="size-4" /> إيقاف الكاميرا
            </>
          ) : (
            <>
              <Camera className="size-4" /> مسح الهويات بالكاميرا
            </>
          )}
        </Button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitUniversityId(manualId);
        }}
        className="mt-3 flex gap-2"
      >
        <input
          value={manualId}
          onChange={(e) => setManualId(e.target.value)}
          dir="ltr"
          placeholder="أدخل رقم الهوية أو امسح بـ USB (مثال: 25101138)"
          className="input flex-1 text-right font-mono"
        />
        <Button type="submit" size="sm" variant="secondary" disabled={isPending || !manualId.trim()}>
          {isPending ? "جارٍ..." : "تسجيل حضور"}
        </Button>
      </form>

      {scanMsg && (
        <div
          className={`mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold ${
            scanMsg.ok
              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200"
              : "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200"
          }`}
        >
          {scanMsg.ok ? <CheckCircle2 className="size-4 shrink-0" /> : <XCircle className="size-4 shrink-0" />}
          <span>{scanMsg.text}</span>
        </div>
      )}

      {scanning && (
        <div className="mt-3 overflow-hidden rounded-2xl border border-emerald-300 bg-slate-950 p-2">
          <video ref={videoRef} playsInline muted className="h-48 w-full rounded-xl object-cover" />
        </div>
      )}
    </Card>
  );
}
