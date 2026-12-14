import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Download, ShieldCheck, Smartphone, WifiOff } from "lucide-react";
import { LandingHeader } from "@/components/landing-header";
import { SiteFooter } from "@/components/site-footer";
import { InstallGuide } from "@/components/install-guide";
import { buttonClass } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { getServerLang } from "@/lib/i18n-server";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "طريقة تحميل وتثبيت التطبيق لكل الأجهزة",
  description: "دليل خطوة بخطوة لتثبيت منصة طبية كتطبيق على iPhone وiPad وAndroid وWindows وMac",
};

export default async function InstallGuidePage() {
  const [{ user }, lang] = await Promise.all([getCurrentUser(), getServerLang()]);

  return (
    <div className="flex min-h-screen flex-col">
      <LandingHeader signedIn={!!user} lang={lang} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
        <div className="mb-8 space-y-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-brand-600"
          >
            <ArrowRight className="size-4" />
            العودة للرئيسية
          </Link>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-brand-200/80 bg-gradient-to-l from-brand-50 via-white to-cyan-50/70 p-6 shadow-xs dark:border-brand-500/30 dark:from-[#0f2454] dark:via-[#0b1838] dark:to-[#0c2648] sm:p-8">
            <div className="max-w-2xl space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3 py-1 text-xs font-bold text-white">
                <Download className="size-3.5" />
                دليل التثبيت الرسمي — {site.name}
              </span>
              <h1 className="text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
                ثبّت منصة طبية كتطبيق على هاتفك وحاسوبك
              </h1>
              <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">
                لا يحتاج متجر App Store أو Google Play — يُثبَّت مباشرة بأيقونة مستقلة، ويدعم{" "}
                <strong>إشعارات شاشة القفل</strong> و<strong>قراءة الملازم المحفوظة بدون إنترنت</strong>.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <div className="rounded-2xl border border-slate-200/80 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900/70">
                <Smartphone className="mx-auto mb-1 size-4 text-brand-600" />
                ملء الشاشة
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900/70">
                <WifiOff className="mx-auto mb-1 size-4 text-emerald-600" />
                ملازم بدون نت
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900/70">
                <ShieldCheck className="mx-auto mb-1 size-4 text-violet-600" />
                خفيف وآمن
              </div>
            </div>
          </div>
        </div>

        <InstallGuide />

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-center">
          <Link href={user ? "/dashboard" : "/login"} className={buttonClass("primary", "md", "rounded-2xl")}>
            {user ? "الانتقال إلى لوحتي" : "تسجيل الدخول للمنصة الآن"}
          </Link>
          <Link href="/" className={buttonClass("white", "md", "rounded-2xl")}>
            تصفح المواد والجدول
          </Link>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
