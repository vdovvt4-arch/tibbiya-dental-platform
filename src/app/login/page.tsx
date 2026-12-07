import Link from "next/link";
import type { Metadata } from "next";
import { Eye, GraduationCap, Presentation, ShieldCheck } from "lucide-react";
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
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  const demoMode = isDemoAvailable();

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-between p-6 sm:p-10 md:p-12">
        <div className="flex items-center justify-between">
          <Logo />
          <ThemeToggle showLabel />
        </div>

        <div className="mx-auto w-full max-w-md py-10">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-brand-900/5 sm:p-8">
            <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">أهلاً بك في {site.name} 👋</h1>
            <p className="mt-2 text-sm leading-7 text-slate-500">
              اختر طريقة الدخول المناسبة لك — بحساب Google أو البريد الإلكتروني مع رمز تحقق أو برقم الهاتف.
            </p>

            {error && (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                حدث خطأ أثناء تسجيل الدخول، حاول مرة أخرى.
              </div>
            )}

            <div className="mt-6">
              <AuthTabs next={safeNext(next)} />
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

            <p className="mt-6 text-center text-xs leading-6 text-slate-400">
              بالمتابعة فإنك توافق على{" "}
              <Link href="/policy" className="font-medium text-brand-600 hover:underline">
                سياسة الاستخدام والخصوصية
              </Link>
            </p>
          </div>
        </div>

        <FrdBadge />
      </div>

      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-600 via-brand-800 to-brand-950 p-12 text-white lg:flex lg:flex-col lg:justify-center">
        <div className="bg-grid absolute inset-0 opacity-30" />
        <div className="relative max-w-md">
          <span className="inline-block rounded-full bg-white/15 px-3.5 py-1 text-xs font-bold">
            بيئة تعليمية متكاملة
          </span>
          <h2 className="mt-4 text-4xl leading-tight font-black">
            {site.college}
            <span className="mt-1 block text-cyan-300">{site.university}</span>
          </h2>
          <ul className="mt-10 space-y-6">
            {[
              { icon: GraduationCap, t: "للطلاب", d: "ملازم مجانية بالأسابيع، بنك أسئلة، وحضور بالـ QR" },
              { icon: Presentation, t: "للأساتذة", d: "سجّل واختر مادتك وابدأ النشر والتواصل مع طلابك" },
              { icon: ShieldCheck, t: "موثوقة وآمنة", d: "توثيق الأساتذة من العمادة وحماية كاملة للدرجات والغياب" },
            ].map(({ icon: Icon, t, d }) => (
              <li key={t} className="flex gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/20">
                  <Icon className="size-6 text-cyan-300" />
                </span>
                <span>
                  <span className="block font-bold">{t}</span>
                  <span className="text-sm text-brand-100">{d}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
