"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export function setAppTheme(mode: "light" | "dark") {
  document.documentElement.classList.toggle("dark", mode === "dark");
  localStorage.setItem("tibbiya_theme", mode);
  window.dispatchEvent(new CustomEvent("tibbiya-theme-change", { detail: mode }));
}

export function ThemeToggle({
  showLabel = false,
  className,
}: {
  showLabel?: boolean;
  className?: string;
}) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const sync = () => {
      setDark(document.documentElement.classList.contains("dark"));
    };
    sync();
    window.addEventListener("tibbiya-theme-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("tibbiya-theme-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  function toggle() {
    setAppTheme(dark ? "light" : "dark");
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white/80 text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700",
        showLabel ? "h-10 px-3.5 text-xs font-semibold" : "size-10",
        className,
      )}
      aria-label={dark ? "التبديل للوضع النهاري" : "التبديل للوضع الليلي"}
      title={dark ? "الوضع النهاري" : "الوضع الليلي"}
    >
      {dark ? <Sun className="size-4.5 text-amber-400" /> : <Moon className="size-4.5" />}
      {showLabel && <span>{dark ? "نهاري" : "ليلي"}</span>}
    </button>
  );
}
