"use client";

import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader } from "@zxing/browser";
import { Camera, ImagePlus, ScanBarcode, X } from "lucide-react";

export function CardBarcodeScanner({
  onDetected,
  compact = false,
}: {
  onDetected: (code: string) => void;
  compact?: boolean;
}) {
  const [scanning, setScanning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!scanning) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let zxingControls: { stop: () => void } | null = null;

    async function startScan() {
      setStatusMsg(null);
      try {
        const BarcodeDetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => {
              detect: (src: HTMLVideoElement) => Promise<{ rawValue?: string }[]>;
            };
          }
        ).BarcodeDetector;

        if (BarcodeDetectorCtor && videoRef.current) {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "environment" },
          });
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          videoRef.current.srcObject = stream;
          await videoRef.current.play();

          const detector = new BarcodeDetectorCtor({
            formats: ["code_128", "code_39", "ean_13", "ean_8", "itf", "codabar", "qr_code"],
          });

          timer = setInterval(async () => {
            if (!videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const found = await detector.detect(videoRef.current);
              const raw = found[0]?.rawValue?.trim();
              if (raw) {
                onDetected(raw.replace(/[\s\-]/g, ""));
                setScanning(false);
              }
            } catch {
              // تجاهل الإطارات أثناء التركيز
            }
          }, 300);
          return;
        }

        // بديل شامل لمتصفحات iOS Safari وFirefox عبر @zxing/browser
        if (videoRef.current) {
          const reader = new BrowserMultiFormatReader();
          zxingControls = await reader.decodeFromVideoDevice(
            undefined,
            videoRef.current,
            (result) => {
              if (cancelled) return;
              const text = result?.getText()?.trim();
              if (text) {
                onDetected(text.replace(/[\s\-]/g, ""));
                setScanning(false);
              }
            },
          );
        }
      } catch {
        if (!cancelled) {
          setStatusMsg("تعذر فتح الكاميرا — يمكنك رفع صورة البطاقة أو كتابة الرقم يدوياً.");
        }
      }
    }

    startScan();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      if (zxingControls) {
        try {
          zxingControls.stop();
        } catch {
          // ignore
        }
      }
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [scanning, onDetected]);

  async function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setStatusMsg("جاري قراءة الباركود من صورة البطاقة...");
    const url = URL.createObjectURL(file);
    try {
      const reader = new BrowserMultiFormatReader();
      const result = await reader.decodeFromImageUrl(url);
      const raw = result?.getText()?.trim();
      if (raw) {
        onDetected(raw.replace(/[\s\-]/g, ""));
        setStatusMsg("تمت قراءة رقم البطاقة بنجاح ✓");
        setScanning(false);
      } else {
        setStatusMsg("لم يتم التعرف على الباركود في الصورة — تأكد من وضوح الخطوط واكتب الرقم يدوياً.");
      }
    } catch {
      setStatusMsg("لم يتم التعرف على الباركود في الصورة — جرّب صورة أوضح للباركود أو اكتب الرقم يدوياً.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return (
    <div className="space-y-2">
      <div className={compact ? "flex flex-wrap items-center gap-1.5" : "flex flex-wrap items-center gap-2"}>
        <button
          type="button"
          onClick={() => {
            setStatusMsg(null);
            setScanning((s) => !s);
          }}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700 hover:bg-brand-100"
        >
          {scanning ? <X className="size-3.5" /> : <Camera className="size-3.5" />}
          {scanning ? "إغلاق الكاميرا" : "مسح بالكاميرا"}
        </button>

        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-200">
          <ImagePlus className="size-3.5" />
          <span>من صورة البطاقة</span>
          <input type="file" accept="image/*" className="hidden" onChange={handlePhotoPick} />
        </label>
      </div>

      {scanning && (
        <div className="overflow-hidden rounded-xl border border-brand-200 bg-slate-950 p-2">
          <video ref={videoRef} className="h-44 w-full rounded-lg object-cover" playsInline muted />
          <p className="mt-1.5 flex items-center justify-center gap-1.5 text-[11px] font-medium text-cyan-200">
            <ScanBarcode className="size-3.5" />
            وجّه الكاميرا نحو باركود البطاقة الجامعية (يعمل على الآيفون والأندرويد)
          </p>
        </div>
      )}

      {statusMsg && (
        <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">{statusMsg}</p>
      )}
    </div>
  );
}
