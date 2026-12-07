"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  QrCode,
  Settings,
  Star,
  Upload,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { FrdBadge, Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { signOut } from "@/app/auth/actions";
import { dict, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { Profile, UserRole } from "@/lib/types";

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
  | "graduation";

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
};

export interface NavEntry {
  href: string;
  label: string;
  shortLabel?: string;
  icon: IconName;
  group: "main" | "tools";
  bottom?: boolean;
}

function getRoleNavItems(role: UserRole, lang: Lang): NavEntry[] {
  const t = dict[lang].nav;
  if (role === "student") {
    return [
      { href: "/student", label: t.home, shortLabel: t.home, icon: "dashboard", group: "main", bottom: true },
      { href: "/student#subjects", label: t.mySubjects, shortLabel: t.mySubjectsShort, icon: "subjects", group: "main", bottom: true },
      { href: "/favorites", label: t.favorites, shortLabel: t.favorites, icon: "star", group: "main" },
      { href: "/student/attendance", label: t.qrAttendance, shortLabel: t.qrShort, icon: "qr", group: "main", bottom: true },
      { href: "/student/absences", label: t.absences, icon: "absences", group: "main" },
      { href: "/student/grades", label: t.grades, shortLabel: t.gradesShort, icon: "grades", group: "main", bottom: true },
      { href: "/student/schedule", label: t.schedule, icon: "schedule", group: "tools" },
      { href: "/student/quizzes", label: t.quizzes, icon: "quizzes", group: "tools" },
      { href: "/settings", label: t.settings, icon: "settings", group: "tools" },
    ];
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
      { href: "/settings", label: t.settings, icon: "settings", group: "tools" },
    ];
  }
  return [
    { href: "/admin", label: t.adminHome, shortLabel: t.adminHomeShort, icon: "dashboard", group: "main", bottom: true },
    { href: "/admin#teachers", label: t.adminTeachers, icon: "users", group: "main" },
    { href: "/admin/students", label: t.adminStudents, shortLabel: t.adminStudentsShort, icon: "graduation", group: "main", bottom: true },
    { href: "/admin/subjects", label: t.adminSubjects, shortLabel: t.adminSubjectsShort, icon: "library", group: "main", bottom: true },
    { href: "/admin/schedule", label: t.adminSchedule, icon: "schedule", group: "main" },
    { href: "/admin/import", label: t.adminImport, shortLabel: t.adminImportShort, icon: "import", group: "main" },
    { href: "/admin/announcements", label: t.adminAnnouncements, shortLabel: t.adminAnnouncements, icon: "bell", group: "main", bottom: true },
    { href: "/favorites", label: t.favorites, shortLabel: t.favorites, icon: "star", group: "tools" },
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

export function DesktopSidebar({ role, lang }: { role: UserRole; lang: Lang }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const items = getRoleNavItems(role, lang);
  const mainItems = items.filter((i) => i.group === "main");
  const toolItems = items.filter((i) => i.group === "tools");
  const groups = dict[lang].navGroups;

  const renderGroup = (title: string, list: NavEntry[]) => (
    <div className="space-y-1">
      {!collapsed && (
        <p className="px-3 pb-1 text-[11px] font-bold tracking-wide text-slate-400">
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
              "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
              collapsed && "justify-center px-2",
              active
                ? "bg-brand-600 text-white shadow-soft"
                : "text-slate-700 hover:bg-brand-50 hover:text-brand-700",
            )}
          >
            <Icon className={cn("size-5 shrink-0", active ? "text-white" : "text-slate-500 group-hover:text-brand-600")} />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </div>
  );

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col bg-white p-4 transition-all duration-200 lg:flex",
        lang === "en" ? "border-r border-slate-200" : "border-l border-slate-200",
        collapsed ? "w-20" : "w-72",
      )}
    >
      <div className={cn("flex items-center", collapsed ? "justify-center" : "justify-between px-1")}>
        {!collapsed && <Logo lang={lang} />}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="grid size-9 cursor-pointer place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-brand-50 hover:text-brand-700"
          aria-label="Toggle sidebar"
        >
          {collapsed ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
      </div>

      <nav className="mt-7 flex-1 space-y-6 overflow-y-auto">
        {renderGroup(groups.main, mainItems)}
        {renderGroup(groups.tools, toolItems)}
      </nav>

      {!collapsed && <FrdBadge lang={lang} className="justify-center pt-3 text-xs" />}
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
  const [open, setOpen] = useState(false);
  const items = getRoleNavItems(profile.role, lang);
  const mainItems = items.filter((i) => i.group === "main");
  const toolItems = items.filter((i) => i.group === "tools");
  const initials = (profile.full_name ?? "؟").trim().charAt(0);
  const t = dict[lang];

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="grid size-10 cursor-pointer place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-brand-50 hover:text-brand-700 lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="size-5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setOpen(false)}
          />
          <div
            className={cn(
              "fixed inset-y-0 flex w-80 max-w-[85vw] flex-col bg-white p-5 shadow-2xl",
              lang === "en" ? "left-0" : "right-0",
            )}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <Logo lang={lang} />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid size-9 cursor-pointer place-items-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X className="size-5" />
              </button>
            </div>

            <Link
              href="/settings"
              onClick={() => setOpen(false)}
              className="mt-4 flex items-center gap-3 rounded-2xl bg-brand-50/70 p-3.5"
            >
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatar_url}
                  alt=""
                  className="size-11 rounded-full object-cover ring-2 ring-brand-200"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-600 font-bold text-white">
                  {initials}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">
                  {profile.academic_title ? `${profile.academic_title} ` : ""}
                  {profile.full_name}
                </p>
                <p className="text-xs text-slate-500">
                  {roleLabel} · {t.common.accountSettings}
                </p>
              </div>
            </Link>

            <nav className="mt-5 flex-1 space-y-5 overflow-y-auto">
              {[
                { title: t.navGroups.main, list: mainItems },
                { title: t.navGroups.tools, list: toolItems },
              ].map((grp) => (
                <div key={grp.title} className="space-y-1">
                  <p className="px-3 pb-1 text-[11px] font-bold text-slate-400">{grp.title}</p>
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
                            ? "bg-brand-600 text-white shadow-soft"
                            : "text-slate-700 hover:bg-brand-50 hover:text-brand-700",
                        )}
                      >
                        <Icon className="size-5 shrink-0" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>

            <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between">
                <ThemeToggle showLabel />
                <form action={signOut}>
                  <button className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100">
                    <LogOut className="size-4" />
                    {t.common.logoutShort}
                  </button>
                </form>
              </div>
              <FrdBadge lang={lang} className="justify-center text-xs" />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function MobileBottomNav({ role, lang }: { role: UserRole; lang: Lang }) {
  const pathname = usePathname();
  const bottomItems = getRoleNavItems(role, lang).filter((i) => i.bottom).slice(0, 4);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-2 py-1.5 backdrop-blur md:hidden">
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
                active ? "bg-brand-50 text-brand-700" : "text-slate-500 hover:text-brand-600",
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
