"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, BellOff, BellRing, Check, Loader2, Send, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushToggle({
  variant = "card",
  isDemo = false,
}: {
  variant?: "compact" | "card";
  isDemo?: boolean;
}) {
  const [supported, setSupported] = useState(false);
  const [isIosBrowser, setIsIosBrowser] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [publicKey, setPublicKey] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [deviceCount, setDeviceCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const canPush =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;

    setSupported(canPush);

    if (typeof window !== "undefined") {
      const ua = navigator.userAgent.toLowerCase();
      const isIos = /iphone|ipad|ipod/.test(ua);
      const isStandalone = window.matchMedia("(display-mode: standalone)").matches;
      setIsIosBrowser(isIos && !isStandalone);
    }

    if (!canPush || isDemo) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/push/subscribe");
        if (!res.ok) return;
        const json = (await res.json()) as {
          configured?: boolean;
          publicKey?: string;
          subscribed?: boolean;
          count?: number;
        };
        if (cancelled) return;
        setConfigured(Boolean(json.configured));
        setPublicKey(json.publicKey ?? "");
        setDeviceCount(json.count ?? 0);

        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const activeSub = await reg?.pushManager.getSubscription();
        if (!cancelled) {
          setSubscribed(Boolean(activeSub) && Boolean(json.subscribed));
        }
      } catch {}
    })();

    return () => {
      cancelled = true;
    };
  }, [isDemo]);

  async function enablePush() {
    if (isDemo) {
      setMsg({ ok: false, text: "التنبيهات متاحة بعد تسجيل الدخول الفعلي." });
      return;
    }
    if (!supported || !configured || !publicKey) {
      setMsg({ ok: false, text: "خدمة الإشعارات الفورية غير مهيأة على هذا المتصفح حالياً." });
      return;
    }
    setLoading(true);
    setMsg(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setMsg({
          ok: false,
          text: "تم رفض إذن الإشعارات من المتصفح. فعّل الإشعارات من إعدادات الموقع ثم أعد المحاولة.",
        });
        setLoading(false);
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const subJson = sub.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: {
            p256dh: subJson.keys?.p256dh ?? "",
            auth: subJson.keys?.auth ?? "",
          },
        }),
      });
      const data = (await res.json()) as { ok?: boolean; count?: number; error?: string };
      if (!res.ok || !data.ok) {
        setMsg({ ok: false, text: data.error ?? "تعذر تفعيل اشتراك هذا الجهاز" });
      } else {
        setSubscribed(true);
        setDeviceCount(data.count ?? 1);
        setMsg({
          ok: true,
          text: "تم تفعيل إشعارات الهاتف الفورية بنجاح ✓ ستصلك حتى عند إغلاق التطبيق.",
        });
      }
    } catch {
      setMsg({ ok: false, text: "تعذر تفعيل الإشعارات، تأكد من تثبيت التطبيق أو السماح بالإشعارات." });
    }
    setLoading(false);
  }

  async function disablePush() {
    setLoading(true);
    setMsg(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const activeSub = await reg?.pushManager.getSubscription();
      const endpoint = activeSub?.endpoint;
      if (activeSub) await activeSub.unsubscribe().catch(() => {});

      const res = await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint }),
      });
      const data = (await res.json()) as { count?: number };
      setSubscribed(false);
      setDeviceCount(data.count ?? 0);
      setMsg({ ok: true, text: "تم إيقاف إشعارات هذا الجهاز." });
    } catch {
      setMsg({ ok: false, text: "تعذر إيقاف الاشتراك مؤقتاً." });
    }
    setLoading(false);
  }

  async function sendTestPush() {
    setTesting(true);
    setMsg(null);
    try {
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = (await res.json()) as { ok?: boolean; sent?: number; error?: string };
      if (!res.ok || !data.ok) {
        setMsg({ ok: false, text: data.error ?? "فشل إرسال الإشعار التجريبي" });
      } else {
        setMsg({ ok: true, text: "أُرسل إشعار تجريبي إلى جهازك الآن ✓" });
      }
    } catch {
      setMsg({ ok: false, text: "تعذر الاتصال بالخادم" });
    }
    setTesting(false);
  }

  if (variant === "compact") {
    if (!supported && !isIosBrowser) return null;
    return (
      <div className="border-b border-slate-100 bg-brand-50/50 px-4 py-2.5">
        {isIosBrowser ? (
          <p className="flex items-start gap-2 text-[11px] leading-5 text-slate-600">
            <Smartphone className="mt-0.5 size-3.5 shrink-0 text-brand-600" />
            <span>
              لتصلك إشعارات الآيفون على شاشة القفل: اضغط المشاركة ثم <strong>إضافة للشاشة الرئيسية</strong> (
              <Link href="/install" className="font-bold text-brand-700 underline">
                عرض الخطوات
              </Link>
              ).
            </span>
          </p>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
              <BellRing className={cn("size-3.5", subscribed ? "text-emerald-600" : "text-brand-600")} />
              {subscribed ? "إشعارات الهاتف مفعّلة ✓" : "إشعارات الهاتف الفورية"}
            </span>
            <div className="flex items-center gap-1.5">
              {subscribed ? (
                <>
                  <button
                    type="button"
                    disabled={testing}
                    onClick={sendTestPush}
                    className="cursor-pointer rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50"
                  >
                    {testing ? "..." : "تجربة"}
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={disablePush}
                    className="cursor-pointer rounded-lg px-2 py-1 text-[10px] font-semibold text-slate-500 hover:bg-white"
                  >
                    إيقاف
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={loading}
                  onClick={enablePush}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-brand-700"
                >
                  {loading ? <Loader2 className="size-3 animate-spin" /> : <Bell className="size-3" />}
                  تفعيل الآن
                </button>
              )}
            </div>
          </div>
        )}
        {msg && (
          <p className={cn("mt-1.5 text-[11px] font-semibold", msg.ok ? "text-emerald-700" : "text-red-600")}>
            {msg.text}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-2xl border border-brand-200/80 bg-brand-50/40 p-4 dark:border-brand-500/25 dark:bg-brand-500/10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <BellRing className={cn("size-4", subscribed ? "text-emerald-600" : "text-brand-600")} />
            إشعارات الهاتف الفورية (شاشة القفل — حتى مع إغلاق التطبيق)
          </p>
          <p className="text-xs leading-5 text-slate-600 dark:text-slate-300">
            تصلك فورياً عند رفع ملزمة جديدة، صدور درجة، اقتراب حد الغياب، أو نشر تبليغ رسمي.
            {deviceCount > 0 && ` (الأجهزة المرتبطة بحسابك: ${deviceCount})`}
          </p>
        </div>

        {isIosBrowser ? (
          <Link
            href="/install"
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
          >
            <Smartphone className="size-4 shrink-0" />
            في iPhone: أضف التطبيق للشاشة الرئيسية أولاً — عرض الخطوات ←
          </Link>
        ) : !supported ? (
          <span className="text-xs font-semibold text-slate-500">المتصفح الحالي لا يدعم إشعارات الخلفية</span>
        ) : subscribed ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="white" disabled={testing} onClick={sendTestPush}>
              <Send className="size-3.5" />
              {testing ? "جارٍ الإرسال..." : "إرسال إشعار تجريبي"}
            </Button>
            <Button type="button" size="sm" variant="secondary" disabled={loading} onClick={disablePush}>
              <BellOff className="size-3.5" />
              {loading ? "..." : "إيقاف على هذا الجهاز"}
            </Button>
          </div>
        ) : (
          <Button type="button" size="sm" variant="primary" disabled={loading || !configured} onClick={enablePush}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            تفعيل إشعارات الهاتف على هذا الجهاز
          </Button>
        )}
      </div>

      {msg && (
        <p className={cn("mt-2.5 text-xs font-semibold", msg.ok ? "text-emerald-700" : "text-red-600")}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
