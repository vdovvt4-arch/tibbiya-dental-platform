"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Languages,
  Layers,
  Menu,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { setLanguage } from "@/app/settings/lang-actions";
import { FrdBadge, Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonClass } from "@/components/ui/button";
import { dict, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};

export function LandingHeader({ signedIn, lang = "ar" }: { signedIn: boolean; lang?: Lang }) {
  const [open, setOpen] = useState(false);
  const [pendingLang, startTransition] = useTransition();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const router = useRouter();
  const t = dict[lang].landing;
  const isEn = lang === "en";
  const ChevronDir = isEn ? ChevronRight : ChevronLeft;

  const links = [
    { href: "/#features", label: t.features, Icon: Sparkles },
    { href: "/#roles", label: t.roles, Icon: Users },
    { href: "/#stages", label: t.stages, Icon: Layers },
    { href: "/install", label: isEn ? "Install App" : "تحميل التطبيق", Icon: Download },
    { href: "/policy", label: t.policy, Icon: ShieldCheck },
  ];

  useEffect(() => {
    if (!open) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function toggleLang() {
    startTransition(async () => {
      await setLanguage(isEn ? "ar" : "en");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/75 bg-white/88 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#081024]/88">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3.5 sm:gap-3 sm:px-6 md:h-18">
        <Logo lang={lang} />

        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-lg px-2 py-1 transition hover:text-brand-600 dark:hover:text-brand-300"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ThemeToggle showLabel className="hidden sm:inline-flex" />
          <ThemeToggle className="sm:hidden" />
          <Link
            href={signedIn ? "/dashboard" : "/login"}
            className={buttonClass(
              "primary",
              "sm",
              "h-10 rounded-xl px-3.5 text-xs shadow-sm sm:h-11 sm:rounded-2xl sm:px-5 sm:text-sm",
            )}
          >
            {signedIn ? t.dashboard : t.login}
          </Link>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="grid size-10 cursor-pointer place-items-center rounded-xl border border-slate-200/90 bg-slate-50/90 text-slate-700 shadow-xs transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-700/90 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:border-brand-500/60 dark:hover:bg-slate-700 dark:hover:text-white md:hidden"
            aria-label={isEn ? "Open navigation menu" : "فتح القائمة"}
            aria-expanded={open}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {mounted &&
        open &&
        createPortal(
          <div className="fixed inset-0 z-[70] md:hidden" role="dialog" aria-modal="true">
            <div
              className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm transition-opacity"
              onClick={() => setOpen(false)}
            />
            <aside
              dir={isEn ? "ltr" : "rtl"}
              className={cn(
                "fixed inset-y-0 flex w-80 max-w-[88vw] flex-col bg-white p-5 shadow-2xl dark:bg-[#09132b]",
                isEn
                  ? "left-0 border-r border-slate-200/80 dark:border-slate-800"
                  : "right-0 border-l border-slate-200/80 dark:border-slate-800",
              )}
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800/90">
                <Logo lang={lang} />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border border-slate-200/90 bg-slate-100/90 text-slate-700 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  aria-label={isEn ? "Close menu" : "إغلاق القائمة"}
                >
                  <X className="size-5" />
                </button>
              </div>

              <Link
                href="/#stage2-schedule"
                onClick={() => setOpen(false)}
                className="mt-4 flex items-center gap-3 rounded-2xl border border-brand-200/80 bg-gradient-to-l from-brand-50/90 to-white p-3.5 transition hover:border-brand-300 dark:border-brand-500/30 dark:from-brand-950/60 dark:to-slate-900/90"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-600 text-white shadow-sm">
                  <CalendarDays className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {isEn ? "Stage 2 Timetable · 2026-2027" : "الجدول الرسمي · المرحلة الثانية"}
                  </p>
                  <p className="truncate text-[11px] text-slate-500 dark:text-slate-300">
                    {isEn ? "Rooms 4 & 5 · Weekly lectures" : "2026-2027 · قاعة 4 و 5"}
                  </p>
                </div>
                <ChevronDir className="size-4 shrink-0 text-brand-600 dark:text-brand-300" />
              </Link>

              <nav className="mt-5 flex-1 space-y-1.5 overflow-y-auto">
                {links.map(({ href, label, Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setOpen(false)}
                    className="group flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-slate-800/80 dark:hover:text-white"
                  >
                    <span className="flex items-center gap-3">
                      <span className="grid size-8 place-items-center rounded-lg bg-slate-100 text-slate-600 transition group-hover:bg-brand-100 group-hover:text-brand-700 dark:bg-slate-800 dark:text-slate-300 dark:group-hover:bg-brand-500/20 dark:group-hover:text-brand-300">
                        <Icon className="size-4" />
                      </span>
                      <span>{label}</span>
                    </span>
                    <ChevronDir className="size-4 text-slate-400 transition group-hover:text-brand-600 dark:text-slate-500 dark:group-hover:text-brand-300" />
                  </Link>
                ))}
              </nav>

              <div className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800/90">
                <div className="flex items-center gap-2">
                  <ThemeToggle showLabel className="flex-1" />
                  <button
                    type="button"
                    disabled={pendingLang}
                    onClick={toggleLang}
                    className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white/85 px-3 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-60 dark:border-slate-700/80 dark:bg-slate-800/85 dark:text-slate-100 dark:hover:border-brand-500/60 dark:hover:bg-slate-700/90"
                  >
                    <Languages className="size-4 text-brand-600 dark:text-brand-300" />
                    <span>{isEn ? "العربية" : "English"}</span>
                  </button>
                </div>

                <Link
                  href={signedIn ? "/dashboard" : "/login"}
                  onClick={() => setOpen(false)}
                  className={buttonClass(
                    "primary",
                    "md",
                    "w-full justify-center rounded-2xl shadow-lg shadow-brand-600/25",
                  )}
                >
                  {signedIn ? t.dashboard : t.login}
                </Link>

                <FrdBadge lang={lang} className="justify-center text-xs" />
              </div>
            </aside>
          </div>,
          document.body,
        )}
    </header>
  );
}
