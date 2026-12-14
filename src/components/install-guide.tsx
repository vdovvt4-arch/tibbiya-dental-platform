"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Compass,
  Download,
  Laptop,
  Monitor,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  TabletSmartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type DeviceTab = "ios" | "android" | "windows" | "macos";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DEVICE_TABS: {
  id: DeviceTab;
  label: string;
  sub: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "ios", label: "iPhone / iPad", sub: "Safari", Icon: Smartphone },
  { id: "android", label: "أندرويد", sub: "Chrome / Samsung", Icon: TabletSmartphone },
  { id: "windows", label: "ويندوز", sub: "Edge / Chrome", Icon: Monitor },
  { id: "macos", label: "ماك Mac", sub: "Safari / Chrome", Icon: Laptop },
];

const GUIDES: Record<
  DeviceTab,
  {
    title: string;
    browserNote: string;
    steps: { title: string; detail: string; badge?: string }[];
    extraTip: string;
  }
> = {
  ios: {
    title: "تثبيت التطبيق على الآيفون والآيباد (iOS / iPadOS)",
    browserNote: "يجب استخدام متصفح Safari الأصلي في الآيفون (خيار التثبيت لا يظهر في متصفح تليغرام أو كروم في iOS).",
    steps: [
      {
        title: "افتح الرابط داخل متصفح Safari",
        detail: "إذا فتحت الرابط من تليغرام أو واتساب، اضغط أولاً على زر البوصلة أو النقاط واختر «فتح في Safari».",
        badge: "Safari",
      },
      {
        title: "اضغط على زر المشاركة (Share)",
        detail: "ستجد أيقونة المربع الذي يخرج منه سهم للأعلى (⬆️) في الشريط السفلي من المتصفح.",
        badge: "⬆️ مشاركة",
      },
      {
        title: "اختر «إضافة إلى الشاشة الرئيسية»",
        detail: "اسحب القائمة للأعلى قليلاً واضغط على Add to Home Screen / إضافة إلى الشاشة الرئيسية.",
        badge: "Add to Home Screen",
      },
      {
        title: "اضغط «إضافة» (Add) أعلى الشاشة",
        detail: "ستظهر أيقونة «طبية» مباشرة على شاشة هاتفك، وافتحه منها لتصلك إشعارات شاشة القفل.",
        badge: "✓ جاهز",
      },
    ],
    extraTip: "بعد تثبيت التطبيق على الشاشة الرئيسية وفتحه لأول مرة، ادخل للإعدادات واضغط «تفعيل إشعارات الهاتف» لتصلك الملازم والدرجات على شاشة القفل.",
  },
  android: {
    title: "تثبيت التطبيق على أجهزة أندرويد (Android)",
    browserNote: "أفضل متصفح للتثبيت التلقائي هو Google Chrome أو Samsung Internet.",
    steps: [
      {
        title: "افتح المنصة بمتصفح Chrome",
        detail: "إذا كنت داخل متصفح تليغرام أو إنستغرام الداخلي، اضغط (⋮) واختر «فتح في المتصفح / Chrome».",
        badge: "Chrome",
      },
      {
        title: "اضغط قائمة المتصفح (⋮) أو زر التثبيت المباشر",
        detail: "إذا ظهر لك زر «تثبيت التطبيق مباشرة» في هذه الصفحة اضغطه فوراً، أو افتح قائمة النقاط الثلاث (⋮) بالأعلى.",
        badge: "⋮ القائمة",
      },
      {
        title: "اختر «تثبيت التطبيق» (Install app)",
        detail: "في Chrome اختر Install app (أو «الإضافة إلى الشاشة الرئيسية»)، وفي Samsung Internet اضغط أيقونة التنزيل (⬇️).",
        badge: "Install app",
      },
      {
        title: "وافق على التثبيت",
        detail: "اضغط «تثبيت» لتُثبَّت نسخة خفيفة تعمل بملء الشاشة، ويدعم قراءة الملازم المحفوظة بدون إنترنت.",
        badge: "✓ جاهز",
      },
    ],
    extraTip: "ميزة إضافية في أندرويد: يمكنك حفظ الملازم «بدون نت» ثم قراءتها حتى مع تشغيل وضع الطيران.",
  },
  windows: {
    title: "تثبيت التطبيق على حاسوب ويندوز (Windows 10 / 11)",
    browserNote: "يعمل بسلاسة كبرنامج مستقل على سطح المكتب عبر Microsoft Edge أو Google Chrome.",
    steps: [
      {
        title: "افتح الرابط في Edge أو Chrome",
        detail: "سجّل الدخول إلى حسابك مرة واحدة أو تصفح المنصة عبر Google Chrome أو Microsoft Edge.",
        badge: "Edge / Chrome",
      },
      {
        title: "اضغط أيقونة التثبيت في شريط العنوان",
        detail: "على يمين/يسار شريط الرابط ستظهر أيقونة شاشة صغيرة بسهم (⊕ / 📲). أو افتح القائمة (⋮) ← التطبيقات ← تثبيت هذا الموقع.",
        badge: "⊕ تثبيت",
      },
      {
        title: "أكّد التثبيت بالضغط على Install",
        detail: "سيُفتح تطبيق «طبية» في نافذة مستقلة خاصة به بدون أشرطة المتصفح، مع أيقونة على سطح المكتب وقائمة ابدأ.",
        badge: "✓ برنامج مستقل",
      },
    ],
    extraTip: "يمكنك تثبيت أيقونة «طبية» على شريط المهام (Taskbar) للوصول بنقرة واحدة أثناء المحاضرات.",
  },
  macos: {
    title: "تثبيت التطبيق على أجهزة ماك (macOS / MacBook)",
    browserNote: "مدعوم رسمياً في Safari (macOS Sonoma والأحدث) وكذلك Google Chrome.",
    steps: [
      {
        title: "من متصفح Safari",
        detail: "اضغط على قائمة «ملف» (File) في الشريط العلوي للنظام ← اختر «إضافة إلى Dock» (Add to Dock).",
        badge: "Add to Dock",
      },
      {
        title: "أو من متصفح Google Chrome",
        detail: "اضغط أيقونة التثبيت (⊕) داخل شريط العنوان، أو من قائمة Chrome ← Save and Share ← Install page as app.",
        badge: "Install app",
      },
      {
        title: "ثبّت الاسم واضغط Add / Install",
        detail: "سيصبح التطبيق متاحاً في شريط Dock وLaunchpad مع دعم كامل للوضع الليلي والقراءة بدون نت.",
        badge: "✓ جاهز",
      },
    ],
    extraTip: "النسخة المثبتة على macOS تدعم إشعارات النظام واختصارات لوحة المفاتيح مباشرة.",
  },
};

export function InstallGuide({ compact = false }: { compact?: boolean }) {
  const [activeTab, setActiveTab] = useState<DeviceTab>("ios");
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [inAppBrowser, setInAppBrowser] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(ua)) {
      setActiveTab("ios");
    } else if (/android/.test(ua)) {
      setActiveTab("android");
    } else if (/macintosh|mac os x/.test(ua)) {
      setActiveTab("macos");
    } else {
      setActiveTab("windows");
    }

    if (/telegram|tgwebapp|instagram|fban|fbav|whatsapp|line\//.test(ua)) {
      setInAppBrowser(true);
    }

    if (window.matchMedia("(display-mode: standalone)").matches) {
      setIsInstalled(true);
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

  async function handleDirectInstall() {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const res = await deferredPrompt.userChoice;
      if (res.outcome === "accepted") {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    } catch {}
    setInstalling(false);
  }

  const current = GUIDES[activeTab];

  return (
    <div className="space-y-5">
      {/* تنبيه المتصفح الداخلي لتليغرام وواتساب */}
      {inAppBrowser && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs leading-6 text-amber-950 shadow-2xs">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-extrabold">أنت تفتح الرابط الآن من داخل متصفح داخلي (مثل تليغرام أو واتساب)</p>
            <p className="mt-0.5">
              لتظهر لك ميزة التثبيت كتطبيق على هاتفك، اضغط النقاط (⋮) أو زر المشاركة واختر{" "}
              <strong>«فتح في Chrome / Open in Safari»</strong>.
            </p>
          </div>
        </div>
      )}

      {/* حالة التثبيت المباشر */}
      {(isInstalled || deferredPrompt) && (
        <div
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4",
            isInstalled
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-brand-200 bg-gradient-to-l from-brand-50 to-white text-slate-900 dark:border-brand-500/30 dark:from-brand-500/15 dark:to-[#0f1d3d] dark:text-white",
          )}
        >
          {isInstalled ? (
            <div className="flex items-center gap-2.5 text-sm font-bold">
              <CheckCircle2 className="size-5 text-emerald-600" />
              <span>التطبيق مثبّت ويعمل لديك الآن بصيغة التطبيق الكاملة ✓</span>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-brand-600 text-white shadow-soft">
                  <Download className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-extrabold">التثبيت التلقائي بضغطة واحدة متاح لجهازك الآن</p>
                  <p className="text-xs text-slate-500 dark:text-slate-300">
                    متصفحك يدعم التثبيت المباشر على سطح المكتب أو شاشة الهاتف
                  </p>
                </div>
              </div>
              <Button size="sm" onClick={handleDirectInstall} disabled={installing}>
                <Download className="size-4" />
                {installing ? "جارٍ التثبيت..." : "تثبيت التطبيق الآن"}
              </Button>
            </>
          )}
        </div>
      )}

      {/* أزرار اختيار الجهاز */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {DEVICE_TABS.map(({ id, label, sub, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={cn(
                "flex cursor-pointer items-center gap-2.5 rounded-2xl border-2 px-3.5 py-3 text-right transition",
                active
                  ? "border-brand-600 bg-brand-50/90 text-brand-900 shadow-soft dark:border-brand-400 dark:bg-brand-500/20 dark:text-white"
                  : "border-slate-200/90 bg-white text-slate-700 hover:border-brand-300 dark:border-slate-800 dark:bg-[#0d1935] dark:text-slate-200",
              )}
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-xl",
                  active
                    ? "bg-brand-600 text-white"
                    : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300",
                )}
              >
                <Icon className="size-4.5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-extrabold sm:text-sm">{label}</span>
                <span className="block truncate text-[10px] text-slate-500 dark:text-slate-400">{sub}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* بطاقة الخطوات التفصيلية للجهاز المحدد */}
      <Card className={cn("space-y-5", compact ? "p-5" : "p-6 sm:p-7")}>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">{current.title}</h3>
            <p className="text-xs leading-6 text-slate-500 dark:text-slate-300">{current.browserNote}</p>
          </div>
          <Badge tone="brand">
            {activeTab === "ios" && <Share className="ml-1 inline size-3.5" />}
            {activeTab === "android" && <MoreVertical className="ml-1 inline size-3.5" />}
            {activeTab === "windows" && <PlusSquare className="ml-1 inline size-3.5" />}
            {activeTab === "macos" && <Compass className="ml-1 inline size-3.5" />}
            خطوات سريعة
          </Badge>
        </div>

        <ol className="grid gap-3.5 sm:grid-cols-2">
          {current.steps.map((step, idx) => (
            <li
              key={step.title}
              className="flex items-start gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-[#09142c]"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-xl bg-brand-600 text-xs font-black text-white">
                {idx + 1}
              </span>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{step.title}</p>
                  {step.badge && (
                    <span className="rounded-lg bg-white px-2 py-0.5 text-[10px] font-bold text-brand-700 ring-1 ring-brand-200 dark:bg-slate-800 dark:text-brand-300 dark:ring-slate-700">
                      {step.badge}
                    </span>
                  )}
                </div>
                <p className="text-xs leading-6 text-slate-600 dark:text-slate-300">{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 text-xs leading-6 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200">
          <BellRing className="mt-0.5 size-4 shrink-0 text-emerald-600" />
          <p>{current.extraTip}</p>
        </div>
      </Card>

      {/* تذكير عام للروابط من التليغرام والواتساب */}
      <div className="rounded-2xl border border-slate-200/80 bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-600 dark:border-slate-800 dark:bg-[#0d1935] dark:text-slate-300">
        <strong>ملاحظة لطلاب التليغرام:</strong> عند فتح رابط المنصة من قناة التليغرام على الهاتف، افتحه أولاً في{" "}
        <strong>Safari</strong> (للآيفون) أو <strong>Chrome</strong> (للأندرويد) قبل الضغط على الإضافة للشاشة الرئيسية حتى يتفعل التطبيق وإشعارات شاشة القفل بشكل صحيح.
      </div>
    </div>
  );
}
