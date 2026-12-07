import Link from "next/link";
import type { Metadata } from "next";
import { Eye, GraduationCap, Presentation, ShieldCheck } from "lucide-react";
import { Logo, FrdBadge } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { GoogleButton } from "./google-button";
import { PhoneLoginForm } from "./phone-form";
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
      <div className="flex flex-col justify-between p-8 md:p-12">
        <div className="flex items-center justify-between">
          <Logo />
          <ThemeToggle showLabel />
        </div>
        <div className="mx-auto w-full max-w-sm py-10">
          <h1 className="text-3xl font-bold text-slate-900">أهلاً بك في {site.name} 👋</h1>
          <p className="mt-3 leading-7 text-slate-500">
            سجّل الدخول بحساب Google — سواء كنت طالباً أو أستاذاً، ستختار نوع حسابك في الخطوة التالية.
          </p>

          {error && (
            <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              حدث خطأ أثناء تسجيل الدخول، حاول مرة أخرى.
            </div>
          )}

          <div className="mt-7 space-y-5">
            <GoogleButton next={safeNext(next)} />

            <div className="relative flex items-center py-1">
              <div className="grow border-t border-slate-200" />
              <span className="mx-3 shrink text-xs text-slate-400">أو برقم الهاتف</span>
              <div className="grow border-t border-slate-200" />
            </div>

            <PhoneLoginForm next={safeNext(next)} />
          </div>

          {demoMode && (
            <div className="mt-6 rounded-2xl border border-brand-200 bg-brand-50/70 p-4">
              <p className="flex items-center gap-2 text-sm font-bold text-brand-900">
                <Eye className="size-4 text-brand-600" />
                معاينة المنصة من الداخل (وضع تجريبي)
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-600">
                لم يتم ربط مفاتيح Supabase بعد؛ يمكنك الدخول فوراً لاستعراض اللوحات الداخلية:
              </p>
              <div className="mt-3 grid gap-2">
                <Link href="/demo/student" className={buttonClass("primary", "sm", "w-full justify-start")}>
                  <GraduationCap className="size-4" /> دخول كطالب (المرحلة الرابعة)
                </Link>
                <Link href="/demo/teacher" className={buttonClass("white", "sm", "w-full justify-start")}>
                  <Presentation className="size-4" /> دخول كأستاذ (إدارة المواد والـ QR)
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
        <FrdBadge />
      </div>

      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-600 to-brand-950 p-12 text-white lg:flex lg:flex-col lg:justify-center">
        <div className="bg-grid absolute inset-0 opacity-30" />
        <div className="relative max-w-md">
          <h2 className="text-4xl leading-tight font-bold">
            {site.college}
            <span className="block text-brand-200">{site.university}</span>
          </h2>
          <ul className="mt-10 space-y-6">
            {[
              { icon: GraduationCap, t: "للطلاب", d: "محاضرات مجانية، حضور، غيابات ودرجات لحظية" },
              { icon: Presentation, t: "للأساتذة", d: "سجّل واكتب اسم مادتك وابدأ بالنشر" },
              { icon: ShieldCheck, t: "موثوقة", d: "حسابات الأساتذة لا تُفعّل إلا بموافقة العمادة" },
            ].map(({ icon: Icon, t, d }) => (
              <li key={t} className="flex gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/20">
                  <Icon className="size-6" />
                </span>
                <span>
                  <span className="block font-semibold">{t}</span>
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
