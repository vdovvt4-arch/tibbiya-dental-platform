"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Languages,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  QrCode,
  Settings,
  Smartphone,
  Star,
  Upload,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { setLanguage } from "@/app/settings/lang-actions";
import { FrdBadge, Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { signOut } from "@/app/auth/actions";
import { dict, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { Profile, UserRole } from "@/lib/types";

const emptySubscribe = () => () => {};

type IconName =
  | "dashboard"
  | "subjects"
  | "qr"
  | "absences"
  | "grades"
  | "schedule"
  | "quizzes"
  | "settings"
  | "library"
  | "lectures"
  | "users"
  | "import"
  | "bell"
  | "cog"
  | "policy"
  | "star"
  | "graduation"
  | "install";

const iconMap: Record<IconName, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  subjects: BookOpen,
  qr: QrCode,
  absences: CalendarCheck,
  grades: ChartColumn,
  schedule: CalendarDays,
  quizzes: ClipboardCheck,
  settings: UserCog,
  library: Library,
  lectures: BookOpen,
  users: Users,
  import: Upload,
  bell: Bell,
  cog: Settings,
  policy: FileText,
  star: Star,
  graduation: GraduationCap,
  install: Smartphone,
};

export interface NavEntry {
  href: string;
  label: string;
  shortLabel?: string;
  icon: IconName;
  group: "main" | "tools";
  bottom?: boolean;
}

function getRoleNavItems(role: UserRole, lang: Lang, isStageRep = false): NavEntry[] {
  const t = dict[lang].nav;
  if (role === "student") {
    const base: NavEntry[] = [
      { href: "/student", label: t.home, shortLabel: t.home, icon: "dashboard", group: "main", bottom: true },
      { href: "/student#subjects", label: t.mySubjects, shortLabel: t.mySubjectsShort, icon: "subjects", group: "main", bottom: true },
      { href: "/favorites", label: t.favorites, shortLabel: t.favorites, icon: "star", group: "main" },
      { href: "/student/attendance", label: t.qrAttendance, shortLabel: t.qrShort, icon: "qr", group: "main", bottom: true },
      { href: "/student/absences", label: t.absences, icon: "absences", group: "main" },
      { href: "/student/grades", label: t.grades, shortLabel: t.gradesShort, icon: "grades", group: "main", bottom: true },
      { href: "/student/schedule", label: t.schedule, icon: "schedule", group: "tools" },
      { href: "/student/quizzes", label: t.quizzes, icon: "quizzes", group: "tools" },
      { href: "/student/offline", label: lang === "en" ? "Offline Lectures" : "ملازمي بدون نت", icon: "library", group: "tools" },
      { href: "/student/rep", label: lang === "en" ? "Stage Rep Chat" : "مراسلة ممثل المرحلة", icon: "bell", group: "tools" },
      { href: "/install", label: lang === "en" ? "Install App" : "تحميل التطبيق", icon: "install", group: "tools" },
      { href: "/settings", label: t.settings, icon: "settings", group: "tools" },
    ];
    if (isStageRep) {
      base.splice(1, 0, {
        href: "/rep",
        label: lang === "en" ? "Stage Rep Panel" : "لوحة ممثل المرحلة 🎖️",
        shortLabel: "الممثل",
        icon: "graduation",
        group: "main",
      });
    }
    return base;
  }
  if (role === "teacher") {
    return [
      { href: "/teacher", label: t.home, shortLabel: t.home, icon: "dashboard", group: "main", bottom: true },
      { href: "/teacher#subjects", label: t.teacherSubjects, shortLabel: t.teacherSubjects, icon: "library", group: "main" },
      { href: "/teacher/students", label: t.teacherStudents, shortLabel: t.teacherStudents, icon: "users", group: "main" },
      { href: "/teacher/lectures", label: t.teacherLectures, shortLabel: t.teacherLectures, icon: "lectures", group: "main", bottom: true },
      { href: "/teacher/attendance", label: t.teacherAttendance, shortLabel: t.qrShort, icon: "absences", group: "main", bottom: true },
      { href: "/teacher/grades", label: t.teacherGrades, shortLabel: t.teacherGrades, icon: "grades", group: "main", bottom: true },
      { href: "/favorites", label: t.favorites, shortLabel: t.favorites, icon: "star", group: "tools" },
      { href: "/install", label: lang === "en" ? "Install App" : "تحميل التطبيق", icon: "install", group: "tools" },
      { href: "/settings", label: t.settings, icon: "settings", group: "tools" },
    ];
  }
  return [
    { href: "/admin", label: t.adminHome, shortLabel: t.adminHomeShort, icon: "dashboard", group: "main", bottom: true },
    { href: "/admin#teachers", label: t.adminTeachers, icon: "users", group: "main" },
    { href: "/admin/students", label: t.adminStudents, shortLabel: t.adminStudentsShort, icon: "graduation", group: "main", bottom: true },
    { href: "/admin/subjects", label: t.adminSubjects, shortLabel: t.adminSubjectsShort, icon: "library", group: "main", bottom: true },
    { href: "/admin/absences", label: lang === "en" ? "Absence Lists" : "قوائم الغيابات", shortLabel: "الغيابات", icon: "absences", group: "main" },
    { href: "/admin/schedule", label: t.adminSchedule, icon: "schedule", group: "main" },
    { href: "/admin/import", label: t.adminImport, shortLabel: t.adminImportShort, icon: "import", group: "main" },
    { href: "/admin/announcements", label: t.adminAnnouncements, shortLabel: t.adminAnnouncements, icon: "bell", group: "main", bottom: true },
    { href: "/favorites", label: t.favorites, shortLabel: t.favorites, icon: "star", group: "tools" },
    { href: "/install", label: lang === "en" ? "Install App" : "تحميل التطبيق", icon: "install", group: "tools" },
    { href: "/admin/settings", label: t.adminSettings, icon: "cog", group: "tools" },
    { href: "/settings", label: t.adminMySettings, icon: "settings", group: "tools" },
    { href: "/policy", label: t.policy, icon: "policy", group: "tools" },
  ];
}

function isLinkActive(pathname: string, href: string) {
  const clean = href.split("#")[0];
  if (clean === "/student" || clean === "/teacher" || clean === "/admin") {
    return pathname === clean && !href.includes("#");
  }
  return pathname === clean || pathname.startsWith(clean + "/");
}

export function DesktopSidebar({
  role,
  lang,
  isStageRep = false,
}: {
  role: UserRole;
  lang: Lang;
  isStageRep?: boolean;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const items = getRoleNavItems(role, lang, isStageRep);
  const mainItems = items.filter((i) => i.group === "main");
  const toolItems = items.filter((i) => i.group === "tools");
  const groups = dict[lang].navGroups;

  const renderGroup = (title: string, list: NavEntry[]) => (
    <div className="space-y-1.5">
      {!collapsed && (
        <p className="px-3 pb-1 text-[10px] font-bold tracking-wider text-blue-200/60 uppercase">
          {title}
        </p>
      )}
      {list.map((item) => {
        const Icon = iconMap[item.icon];
        const active = isLinkActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            title={collapsed ? item.label : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-semibold transition-all duration-150",
              collapsed && "justify-center px-2",
              active
                ? "bg-white text-slate-900 shadow-lg shadow-slate-950/25"
                : "text-blue-100/85 hover:bg-white/12 hover:text-white",
            )}
          >
            <Icon
              className={cn(
                "size-4.5 shrink-0 transition",
                active
                  ? "text-brand-600"
                  : "text-cyan-200/80 group-hover:text-white",
              )}
            />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </div>
  );

  return (
    <aside
      className={cn(
        "sticky top-3 hidden h-[calc(100vh-1.5rem)] shrink-0 flex-col overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-b from-[#0b1e4b] via-[#123070] to-[#0a2248] p-4 text-white shadow-2xl shadow-brand-950/25 backdrop-blur-2xl transition-all duration-200 lg:m-3 lg:flex",
        collapsed ? "w-20" : "w-72",
      )}
    >
      <div className={cn("flex items-center", collapsed ? "justify-center" : "justify-between px-1")}>
        {!collapsed && (
          <div className="[&_span]:text-white [&_p]:text-cyan-200/80">
            <Logo lang={lang} />
          </div>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="grid size-9 cursor-pointer place-items-center rounded-full border border-white/15 bg-white/10 text-white transition hover:bg-white/20"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
      </div>

      <nav className="mt-6 flex-1 space-y-5 overflow-y-auto pr-0.5">
        {renderGroup(groups.main, mainItems)}
        {renderGroup(groups.tools, toolItems)}
      </nav>

      {!collapsed && (
        <div className="mt-3 rounded-2xl border border-white/10 bg-white/8 px-3 py-2 text-center">
          <FrdBadge lang={lang} className="justify-center text-xs text-cyan-100" />
        </div>
      )}
    </aside>
  );
}

export function MobileDrawerButton({
  profile,
  roleLabel,
  lang,
}: {
  profile: Profile & { role: UserRole };
  roleLabel: string;
  lang: Lang;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pendingLang, startTransition] = useTransition();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const items = getRoleNavItems(profile.role, lang, Boolean(profile.is_stage_rep));
  const mainItems = items.filter((i) => i.group === "main");
  const toolItems = items.filter((i) => i.group === "tools");
  const initials = (profile.full_name ?? "؟").trim().charAt(0);
  const t = dict[lang];
  const isEn = lang === "en";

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
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="grid size-10 cursor-pointer place-items-center rounded-xl border border-slate-200/90 bg-white text-slate-700 shadow-xs transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 dark:border-slate-700/90 dark:bg-slate-800/90 dark:text-slate-100 dark:hover:border-brand-500/60 dark:hover:bg-slate-700 lg:hidden"
        aria-label={isEn ? "Open menu" : "فتح القائمة"}
        aria-expanded={open}
      >
        <Menu className="size-5" />
      </button>

      {mounted &&
        open &&
        createPortal(
          <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true">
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
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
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
                href="/settings"
                onClick={() => setOpen(false)}
                className="mt-4 flex items-center gap-3 rounded-2xl border border-brand-100 bg-brand-50/75 p-3.5 transition hover:border-brand-200 dark:border-brand-500/25 dark:bg-brand-950/50"
              >
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatar_url}
                    alt=""
                    className="size-11 shrink-0 rounded-full object-cover ring-2 ring-brand-200 dark:ring-brand-500/40"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-600 font-bold text-white shadow-sm">
                    {initials}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {profile.academic_title ? `${profile.academic_title} ` : ""}
                    {profile.full_name}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-300">
                    {roleLabel} · {t.common.accountSettings}
                  </p>
                </div>
              </Link>

              <nav className="mt-5 flex-1 space-y-5 overflow-y-auto pr-0.5">
                {[
                  { title: t.navGroups.main, list: mainItems },
                  { title: t.navGroups.tools, list: toolItems },
                ].map((grp) => (
                  <div key={grp.title} className="space-y-1">
                    <p className="px-3 pb-1 text-[11px] font-bold tracking-wide text-slate-400 dark:text-slate-500">
                      {grp.title}
                    </p>
                    {grp.list.map((item) => {
                      const Icon = iconMap[item.icon];
                      const active = isLinkActive(pathname, item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setOpen(false)}
                          className={cn(
                            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                            active
                              ? "bg-brand-600 text-white shadow-md shadow-brand-600/25"
                              : "text-slate-700 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-200 dark:hover:bg-slate-800/80 dark:hover:text-white",
                          )}
                        >
                          <Icon
                            className={cn(
                              "size-5 shrink-0",
                              active ? "text-white" : "text-slate-500 dark:text-slate-400",
                            )}
                          />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </nav>

              <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <ThemeToggle showLabel className="flex-1" />
                  <button
                    type="button"
                    disabled={pendingLang}
                    onClick={toggleLang}
                    className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 bg-white/85 px-3 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-60 dark:border-slate-700/80 dark:bg-slate-800/85 dark:text-slate-100 dark:hover:border-brand-500/60 dark:hover:bg-slate-700/90"
                  >
                    <Languages className="size-4 text-brand-600 dark:text-brand-300" />
                    <span>{isEn ? "العربية" : "English"}</span>
                  </button>
                </div>
                <form action={signOut}>
                  <button className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-red-50 px-3 text-xs font-semibold text-red-700 transition hover:bg-red-100 dark:bg-red-500/15 dark:text-red-300 dark:hover:bg-red-500/25">
                    <LogOut className="size-4" />
                    {t.common.logoutShort}
                  </button>
                </form>
                <FrdBadge lang={lang} className="justify-center text-xs" />
              </div>
            </aside>
          </div>,
          document.body,
        )}
    </>
  );
}

export function MobileBottomNav({ role, lang }: { role: UserRole; lang: Lang }) {
  const pathname = usePathname();
  const bottomItems = getRoleNavItems(role, lang).filter((i) => i.bottom).slice(0, 4);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 px-2 py-1.5 backdrop-blur-xl dark:border-slate-800 dark:bg-[#09132b]/95 md:hidden">
      <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
        {bottomItems.map((item) => {
          const Icon = iconMap[item.icon];
          const active = isLinkActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition",
                active
                  ? "bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200"
                  : "text-slate-500 hover:text-brand-600 dark:text-slate-400 dark:hover:text-brand-300",
              )}
            >
              <Icon className="size-5" />
              <span className="truncate">{item.shortLabel ?? item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
