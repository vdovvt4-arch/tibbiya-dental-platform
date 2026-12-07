"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonClass } from "@/components/ui/button";
import { dict, type Lang } from "@/lib/i18n";

export function LandingHeader({ signedIn, lang = "ar" }: { signedIn: boolean; lang?: Lang }) {
  const [open, setOpen] = useState(false);
  const t = dict[lang].landing;
  const links = [
    { href: "/#features", label: t.features },
    { href: "/#roles", label: t.roles },
    { href: "/#stages", label: t.stages },
    { href: "/policy", label: t.policy },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 md:h-18">
        <Logo lang={lang} />

        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="transition hover:text-brand-600">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle showLabel className="hidden sm:inline-flex" />
          <ThemeToggle className="sm:hidden" />
          <Link href={signedIn ? "/dashboard" : "/login"} className={buttonClass("primary", "sm", "sm:h-11 sm:px-5 sm:text-sm")}>
            {signedIn ? t.dashboard : t.login}
          </Link>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="grid size-10 cursor-pointer place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="القائمة"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="space-y-1 border-t border-slate-100 bg-white px-4 py-3 md:hidden">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="block rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-700"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
