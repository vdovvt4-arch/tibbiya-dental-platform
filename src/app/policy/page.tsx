import type { Metadata } from "next";
import { Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { SiteFooter } from "@/components/site-footer";
import { PolicyContent } from "@/components/policy-content";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "سياسة الاستخدام والخصوصية" };

export default async function PolicyPage() {
  const { profile } = await getCurrentUser();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-18 max-w-4xl items-center justify-between px-6">
          <Logo />
          <ThemeToggle showLabel />
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12">
        <h1 className="text-3xl font-bold text-slate-900">سياسة الاستخدام والخصوصية</h1>
        <p className="mt-2 mb-8 text-slate-500">
          كتبناها بلغة واضحة ومختصرة. الأقسام التي تخص نوع حسابك تظهر أولاً.
        </p>
        <PolicyContent role={profile?.role} />
      </main>
      <SiteFooter />
    </div>
  );
}
