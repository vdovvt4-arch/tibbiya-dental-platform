import Link from "next/link";
import { dict, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function ToothIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path
        d="M7.5 3C5 3 3 5 3 8c0 2.2.8 3.6 1.5 5 .7 1.5 1 3.5 1.3 5.6.3 1.8 1 2.9 2 2.9 1.4 0 1.7-1.7 2-3.5.3-1.6.7-3 2.2-3s1.9 1.4 2.2 3c.3 1.8.6 3.5 2 3.5 1 0 1.7-1.1 2-2.9.3-2.1.6-4.1 1.3-5.6.7-1.4 1.5-2.8 1.5-5 0-3-2-5-4.5-5-1.7 0-2.8.8-4.5.8S9.2 3 7.5 3Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** شعار طبية: سن أبيض بداخله علامة طبية زرقاء */
export function LogoMark({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="tibbiya-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3567ff" />
          <stop offset="1" stopColor="#0b2a7a" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={light ? "#fff" : "url(#tibbiya-g)"} />
      <path
        d="M22 13c-6 0-10 4.6-10 11 0 4.8 1.8 7.8 3.3 11 1.5 3.2 2.2 7.6 2.8 12 .6 4 2.1 6.3 4.3 6.3 3 0 3.7-3.7 4.3-7.6.6-3.4 1.5-6.4 5.3-6.4s4.7 3 5.3 6.4c.6 3.9 1.3 7.6 4.3 7.6 2.2 0 3.7-2.3 4.3-6.3.6-4.4 1.3-8.8 2.8-12 1.5-3.2 3.3-6.2 3.3-11 0-6.4-4-11-10-11-3.8 0-6.2 1.8-10 1.8S25.8 13 22 13Z"
        fill={light ? "#1e5eff" : "#fff"}
      />
      <path d="M32 20v12M26 26h12" stroke={light ? "#fff" : "#1e5eff"} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, light = false, lang = "ar" }: { className?: string; light?: boolean; lang?: Lang }) {
  const t = dict[lang];
  return (
    <Link href="/" className={cn("flex min-w-0 items-center gap-2 sm:gap-2.5", className)}>
      <LogoMark className="size-9 shrink-0 sm:size-11 drop-shadow-[0_8px_16px_rgba(30,94,255,0.3)]" light={light} />
      <span className="min-w-0 leading-tight">
        <span className={cn("block text-xl font-bold tracking-tight sm:text-2xl", light ? "text-white" : "text-slate-900")}>
          {t.brandName}
        </span>
        <span className={cn("block max-w-[152px] truncate text-[10px] sm:max-w-none sm:text-[11px]", light ? "text-brand-100" : "text-slate-500")}>
          {t.brandSub}
        </span>
      </span>
    </Link>
  );
}

export function FrdBadge({ className, lang = "ar" }: { className?: string; lang?: Lang }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm text-slate-500", className)}>
      {dict[lang].frdPrefix}
      <span className="rounded-md bg-gradient-to-l from-brand-600 to-brand-900 px-2 py-0.5 text-xs font-black tracking-widest text-white">
        FRD
      </span>
    </span>
  );
}
