"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Download, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaRegisterAndBanner() {
  const pathname = usePathname();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    if (window.matchMedia("(display-mode: standalone)").matches) {
      setIsInstalled(true);
      return;
    }

    if (localStorage.getItem("tibbiya_pwa_dismissed") === "1") {
      setDismissed(true);
    }

    const ua = navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(ua)) {
      setIsIos(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (isInstalled || dismissed || pathname === "/install") return null;
  if (!deferredPrompt && !isIos) return null;

  async function handleInstall() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  }

  return (
    <div className="fixed bottom-18 left-4 right-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-brand-200 bg-white p-3.5 shadow-2xl dark:border-brand-500/30 dark:bg-[#0f1d3d] md:bottom-5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-600 text-white">
          <Smartphone className="size-5" />
        </span>
        <div>
          <p className="text-sm font-bold text-slate-900 dark:text-white">ثبّت تطبيق طبية</p>
          <p className="text-xs text-slate-500 dark:text-slate-300">
            {isIos && !deferredPrompt
              ? "للآيفون: مشاركة ⬆️ ثم إضافة للشاشة الرئيسية"
              : "افتحه مباشرة من شاشة جهازك كتطبيق"}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        {deferredPrompt ? (
          <Button size="sm" onClick={handleInstall}>
            <Download className="size-3.5" />
            تثبيت
          </Button>
        ) : (
          <Link
            href="/install"
            className="inline-flex items-center gap-1 rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-700"
          >
            الخطوات
          </Link>
        )}
        <button
          type="button"
          onClick={() => {
            setDismissed(true);
            localStorage.setItem("tibbiya_pwa_dismissed", "1");
          }}
          className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="إغلاق"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
