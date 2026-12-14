import Link from "next/link";
import { FrdBadge, Logo } from "@/components/brand";
import { site } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#071024]">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 px-6 py-8 md:flex-row">
        <Logo />
        <nav className="flex flex-wrap items-center justify-center gap-5 text-sm font-medium text-slate-500 dark:text-slate-400">
          <Link href="/#stages" className="transition hover:text-brand-600 dark:hover:text-brand-300">المراحل والجدول</Link>
          <Link href="/#features" className="transition hover:text-brand-600 dark:hover:text-brand-300">المميزات</Link>
          <Link href="/install" className="transition hover:text-brand-600 dark:hover:text-brand-300">تحميل التطبيق</Link>
          <Link href="/policy" className="transition hover:text-brand-600 dark:hover:text-brand-300">سياسة الاستخدام والخصوصية</Link>
          <Link href="/login" className="transition hover:text-brand-600 dark:hover:text-brand-300">تسجيل الدخول</Link>
        </nav>
        <div className="flex flex-col items-center gap-1.5 md:items-end">
          <FrdBadge />
          <span className="text-xs text-slate-400 dark:text-slate-500">
            الإصدار v{site.version} · © {new Date().getFullYear()} جميع الحقوق محفوظة
          </span>
        </div>
      </div>
    </footer>
  );
}
