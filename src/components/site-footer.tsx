import Link from "next/link";
import { FrdBadge, Logo } from "@/components/brand";
import { site } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 md:flex-row">
        <Logo />
        <nav className="flex flex-wrap items-center gap-6 text-sm text-slate-500">
          <Link href="/policy" className="hover:text-brand-600">سياسة الاستخدام والخصوصية</Link>
          <Link href="/#features" className="hover:text-brand-600">المميزات</Link>
          <Link href="/login" className="hover:text-brand-600">تسجيل الدخول</Link>
        </nav>
        <div className="flex flex-col items-center gap-1 md:items-end">
          <FrdBadge />
          <span className="text-xs text-slate-400">
            الإصدار v{site.version} · © {new Date().getFullYear()} جميع الحقوق محفوظة
          </span>
        </div>
      </div>
    </footer>
  );
}
