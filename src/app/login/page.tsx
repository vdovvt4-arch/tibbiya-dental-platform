import Link from "next/link";
import type { Metadata } from "next";
import { Eye, GraduationCap, Presentation, ShieldCheck, Smartphone } from "lucide-react";
import { Logo, FrdBadge } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { AuthTabs } from "./auth-tabs";
import { safeNext } from "@/lib/utils";
import { site } from "@/lib/site";
import { isDemoAvailable } from "@/lib/demo";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "تسجيل الدخول" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string; tab?: string; card_mode?: string }>;
}) {
  const { next, error, tab, card_mode } = await searchParams;
  const demoMode = isDemoAvailable();
  const initialTab = tab === "card" ? "card" : "google";
  const initialCardMode = card_mode === "reset" || card_mode === "signup" ? card_mode : "signin";

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-between p-6 sm:p-10 md:p-12">
        <div className="flex items-center justify-between">
          <Logo />
          <ThemeToggle showLabel />
        </div>

        <div className="mx-auto w-full max-w-md py-10">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-brand-900/5 sm:p-8">
            <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">أهلاً بك في {site.name} 👋</h1>
            <p className="mt-2 text-sm leading-7 text-slate-500">
              سجّل الدخول بحساب Google الرسمي أو بالبطاقة الجامعية (الباركود).
            </p>

            {error && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                حدث خطأ أثناء تسجيل الدخول، حاول مرة أخرى.
              </div>
            )}

            <div className="mt-6">
              <AuthTabs next={safeNext(next)} initialTab={initialTab} initialCardMode={initialCardMode} />
            </div>

            {demoMode && (
              <div className="mt-6 rounded-2xl border border-brand-200 bg-brand-50/70 p-4">
                <p className="flex items-center gap-2 text-sm font-bold text-brand-900">
                  <Eye className="size-4 text-brand-600" />
                  معاينة المنصة من الداخل (وضع تجريبي)
                </p>
                <div className="mt-3 grid gap-2">
                  <Link href="/demo/student" className={buttonClass("primary", "sm", "w-full justify-start")}>
                    <GraduationCap className="size-4" /> دخول كطالب (المرحلة الرابعة)
                  </Link>
                  <Link href="/demo/teacher" className={buttonClass("white", "sm", "w-full justify-start")}>
                    <Presentation className="size-4" /> دخول كأستاذ
                  </Link>
                  <Link href="/demo/admin" className={buttonClass("white", "sm", "w-full justify-start")}>
                    <ShieldCheck className="size-4" /> دخول كعمادة الكلية
                  </Link>
                </div>
              </div>
            )}

            <div className="mt-5 text-center">
              <Link
                href="/install"
                className="inline-flex items-center gap-2 rounded-2xl border border-brand-200/90 bg-brand-50/70 px-4 py-2 text-xs font-bold text-brand-800 transition hover:bg-brand-100 dark:border-brand-500/30 dark:bg-brand-500/15 dark:text-brand-200"
              >
                <Smartphone className="size-4 text-brand-600 dark:text-brand-300" />
                طريقة تحميل التطبيق (iPhone · Android · Windows · Mac)
              </Link>
            </div>

            <p className="mt-5 text-center text-xs leading-6 text-slate-400">
              بالمتابعة فإنك توافق على{" "}
              <Link href="/policy" className="font-medium text-brand-600 hover:underline">
                سياسة الاستخدام والخصوصية
              </Link>
            </p>
          </div>
        </div>

        <FrdBadge />
      </div>

      <div className="relative hidden overflow-hidden bg-[#060d24] p-12 text-white lg:flex lg:flex-col lg:justify-center">
        {/* أضواء الشفق القطبي (Aurora Curtains) */}
        <div className="pointer-events-none absolute -top-24 left-6 h-[420px] w-56 rotate-12 rounded-full bg-gradient-to-b from-emerald-400/35 via-cyan-400/20 to-transparent blur-3xl" />
        <div className="pointer-events-none absolute -top-16 right-10 h-[460px] w-64 -rotate-12 rounded-full bg-gradient-to-b from-violet-500/30 via-fuchsia-400/15 to-transparent blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 inset-x-0 h-56 bg-gradient-to-t from-cyan-500/20 via-indigo-900/20 to-transparent blur-2xl" />
        <div className="bg-grid absolute inset-0 opacity-20" />
        <div className="relative mx-auto w-full max-w-md space-y-6">
          <div className="overflow-hidden rounded-3xl border border-white/20 bg-white/10 p-2 shadow-2xl backdrop-blur-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/dental-hero.jpg"
              alt="كلية طب الأسنان — طبية"
              className="h-48 w-full rounded-2xl object-cover object-center"
            />
          </div>
          <div>
            <span className="inline-block rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold text-cyan-200">
              بيئة تعليمية متكاملة
            </span>
            <h2 className="mt-3 text-3xl leading-tight font-black">
              {site.college}
              <span className="mt-1 block text-cyan-300">{site.university}</span>
            </h2>
          </div>
          <ul className="space-y-4">
            {[
              { icon: GraduationCap, t: "للطلاب", d: "ملازم مجانية بالأسابيع، بنك أسئلة، وحضور بالـ QR", pill: "bg-cyan-500/20 text-cyan-300" },
              { icon: Presentation, t: "للأساتذة", d: "سجّل واختر مادتك وابدأ النشر والتواصل مع طلابك", pill: "bg-emerald-500/20 text-emerald-300" },
              { icon: ShieldCheck, t: "موثوقة وآمنة", d: "توثيق الأساتذة من العمادة وحماية كاملة للدرجات والغياب", pill: "bg-amber-500/20 text-amber-300" },
            ].map(({ icon: Icon, t, d, pill }) => (
              <li key={t} className="flex gap-3.5">
                <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ring-1 ring-white/20 ${pill}`}>
                  <Icon className="size-5.5" />
                </span>
                <span>
                  <span className="block text-sm font-bold">{t}</span>
                  <span className="text-xs text-brand-100">{d}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </main>
  );
}
