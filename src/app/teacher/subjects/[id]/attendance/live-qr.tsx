"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { Maximize2, RefreshCw, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";

export function LiveQr({
  sessionId,
  sessionTitle,
}: {
  sessionId: string;
  sessionTitle: string;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(15);
  const [fullscreen, setFullscreen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchToken = useCallback(async () => {
    const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
    let tok = "";
    let exp = 15;

    if (!sbUrl || sbUrl.includes("YOUR-PROJECT")) {
      const now = Math.floor(Date.now() / 1000);
      const slot = Math.floor(now / 15);
      exp = 15 - (now % 15);
      tok = `DEMO${slot.toString(16).toUpperCase().slice(-8)}`;
    } else {
      const supabase = createClient();
      const { data, error: rpcErr } = await supabase.rpc("get_session_qr_token", {
        p_session: sessionId,
      });

      if (rpcErr || !data) {
        setError(rpcErr?.message ?? "تعذر جلب رمز QR");
        return;
      }

      const payload = data as { token: string; expires_in: number };
      tok = payload.token;
      exp = payload.expires_in || 15;
    }

    setError(null);
    setToken(tok);
    setSecondsLeft(exp);

    const url = `${window.location.origin}/student/attendance?s=${sessionId}&t=${tok}`;
    const img = await QRCode.toDataURL(url, {
      width: 360,
      margin: 2,
      color: { dark: "#071a4d", light: "#ffffff" },
    });
    setQrDataUrl(img);
  }, [sessionId]);

  useEffect(() => {
    fetchToken();
  }, [fetchToken]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          fetchToken();
          return 15;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [fetchToken]);

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {error}
      </div>
    );
  }

  const content = (big: boolean) => (
    <div className="flex flex-col items-center text-center">
      {qrDataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={qrDataUrl}
          alt="رمز QR للحضور"
          className={big ? "size-80 rounded-3xl shadow-lg md:size-96" : "size-56 rounded-2xl shadow-sm"}
        />
      ) : (
        <div className="grid size-56 place-items-center rounded-2xl bg-slate-100 text-sm text-slate-400">
          جارٍ التوليد...
        </div>
      )}

      <div className="mt-4 w-full max-w-xs">
        <div className="h-2 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full bg-brand-600 transition-all duration-1000 ease-linear"
            style={{ width: `${(secondsLeft / 15) * 100}%` }}
          />
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          يتجدد الرمز تلقائياً خلال <strong>{secondsLeft}</strong> ثانية لمنع التصوير والمشاركة
        </p>
      </div>

      {token && (
        <div className="mt-4 rounded-2xl border border-brand-200 bg-brand-50 px-5 py-2.5">
          <p className="text-[11px] text-slate-500">الرمز البديل لإدخاله يدوياً</p>
          <p dir="ltr" className={big ? "mt-1 font-mono text-3xl font-black tracking-widest text-brand-800" : "mt-0.5 font-mono text-xl font-black tracking-widest text-brand-800"}>
            {token.toUpperCase()}
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div className="rounded-2xl border border-brand-200 bg-gradient-to-b from-brand-50/60 to-white p-5">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-bold text-slate-900">رمز الحضور المباشر (QR)</span>
        <div className="flex gap-1.5">
          <Button size="sm" variant="ghost" onClick={fetchToken} title="تحديث الآن">
            <RefreshCw className="size-4" />
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setFullscreen(true)}>
            <Maximize2 className="size-4" /> عرض مكبّر للقاعة
          </Button>
        </div>
      </div>

      {content(false)}

      {fullscreen && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/90 p-6 text-white backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setFullscreen(false)}
            className="absolute top-6 left-6 cursor-pointer rounded-2xl bg-white/10 p-3 text-white hover:bg-white/20"
          >
            <X className="size-6" />
          </button>
          <h2 className="mb-6 text-2xl font-bold md:text-3xl">{sessionTitle}</h2>
          <div className="rounded-3xl bg-white p-8 text-slate-900 shadow-2xl">{content(true)}</div>
        </div>
      )}
    </div>
  );
}
