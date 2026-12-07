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
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  QrCode,
  Settings,
  Upload,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { FrdBadge, Logo } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { signOut } from "@/app/auth/actions";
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
  | "policy";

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
};

export interface NavEntry {
  href: string;
  label: string;
  shortLabel?: string;
  icon: IconName;
  group: "main" | "tools";
  bottom?: boolean;
}

export const roleNavItems: Record<UserRole, NavEntry[]> = {
  student: [
    { href: "/student", label: "الرئيسية", shortLabel: "الرئيسية", icon: "dashboard", group: "main", bottom: true },
    { href: "/student#subjects", label: "موادي ومحاضراتي", shortLabel: "موادي", icon: "subjects", group: "main", bottom: true },
    { href: "/student/attendance", label: "تسجيل الحضور (QR)", shortLabel: "الحضور", icon: "qr", group: "main", bottom: true },
    { href: "/student/absences", label: "سجل الغيابات", icon: "absences", group: "main" },
    { href: "/student/grades", label: "درجاتي", shortLabel: "الدرجات", icon: "grades", group: "main", bottom: true },
    { href: "/student/schedule", label: "الجدول الأسبوعي", icon: "schedule", group: "tools" },
    { href: "/student/quizzes", label: "بنك الأسئلة", icon: "quizzes", group: "tools" },
    { href: "/settings", label: "إعدادات الحساب", icon: "settings", group: "tools" },
  ],
  teacher: [
    { href: "/teacher", label: "الرئيسية", shortLabel: "الرئيسية", icon: "dashboard", group: "main", bottom: true },
    { href: "/teacher#subjects", label: "موادي", shortLabel: "موادي", icon: "library", group: "main" },
    { href: "/teacher/lectures", label: "المحاضرات", shortLabel: "المحاضرات", icon: "lectures", group: "main", bottom: true },
    { href: "/teacher/attendance", label: "الحضور والغياب", shortLabel: "الحضور", icon: "absences", group: "main", bottom: true },
    { href: "/teacher/grades", label: "الدرجات", shortLabel: "الدرجات", icon: "grades", group: "main", bottom: true },
    { href: "/settings", label: "إعدادات الحساب", icon: "settings", group: "tools" },
  ],
  admin: [
    { href: "/admin", label: "لوحة العمادة", shortLabel: "العمادة", icon: "dashboard", group: "main", bottom: true },
    { href: "/admin#teachers", label: "توثيق الأساتذة", icon: "users", group: "main" },
    { href: "/admin/subjects", label: "المواد والمراحل", shortLabel: "المواد", icon: "library", group: "main", bottom: true },
    { href: "/admin/import", label: "استيراد الملازم", shortLabel: "استيراد", icon: "import", group: "main", bottom: true },
    { href: "/admin/announcements", label: "الإعلانات", shortLabel: "الإعلانات", icon: "bell", group: "main", bottom: true },
    { href: "/admin/settings", label: "إعدادات الكلية والتدقيق", icon: "cog", group: "tools" },
    { href: "/settings", label: "إعدادات حسابي", icon: "settings", group: "tools" },
    { href: "/policy", label: "سياسة الاستخدام", icon: "policy", group: "tools" },
  ],
};

function isLinkActive(pathname: string, href: string) {
  const clean = href.split("#")[0];
  if (clean === "/student" || clean === "/teacher" || clean === "/admin") {
    return pathname === clean && !href.includes("#");
  }
  return pathname === clean || pathname.startsWith(clean + "/");
}

export function DesktopSidebar({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const items = roleNavItems[role];
  const mainItems = items.filter((i) => i.group === "main");
  const toolItems = items.filter((i) => i.group === "tools");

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
        "sticky top-0 hidden h-screen shrink-0 flex-col border-l border-slate-200 bg-white p-4 transition-all duration-200 lg:flex",
        collapsed ? "w-20" : "w-72",
      )}
    >
      <div className={cn("flex items-center", collapsed ? "justify-center" : "justify-between px-1")}>
        {!collapsed && <Logo />}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="grid size-9 cursor-pointer place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:bg-brand-50 hover:text-brand-700"
          aria-label={collapsed ? "توسيع القائمة" : "طي القائمة"}
          title={collapsed ? "توسيع القائمة" : "طي القائمة"}
        >
          {collapsed ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
      </div>

      <nav className="mt-7 flex-1 space-y-6 overflow-y-auto">
        {renderGroup("القائمة الرئيسية", mainItems)}
        {renderGroup("الأدوات والحساب", toolItems)}
      </nav>

      {!collapsed && <FrdBadge className="justify-center pt-3 text-xs" />}
    </aside>
  );
}

export function MobileDrawerButton({
  profile,
  roleLabel,
}: {
  profile: Profile & { role: UserRole };
  roleLabel: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = roleNavItems[profile.role];
  const mainItems = items.filter((i) => i.group === "main");
  const toolItems = items.filter((i) => i.group === "tools");
  const initials = (profile.full_name ?? "؟").trim().charAt(0);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="grid size-10 cursor-pointer place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-brand-50 hover:text-brand-700 lg:hidden"
        aria-label="فتح القائمة"
      >
        <Menu className="size-5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 flex w-80 max-w-[85vw] flex-col bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <Logo />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid size-9 cursor-pointer place-items-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="إغلاق القائمة"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* بطاقة المستخدم */}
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
                <p className="text-xs text-slate-500">{roleLabel} · إعدادات الحساب</p>
              </div>
            </Link>

            <nav className="mt-5 flex-1 space-y-5 overflow-y-auto">
              {[
                { title: "القائمة الرئيسية", list: mainItems },
                { title: "الأدوات والحساب", list: toolItems },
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
                    خروج
                  </button>
                </form>
              </div>
              <FrdBadge className="justify-center text-xs" />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function MobileBottomNav({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const bottomItems = roleNavItems[role].filter((i) => i.bottom).slice(0, 4);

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
