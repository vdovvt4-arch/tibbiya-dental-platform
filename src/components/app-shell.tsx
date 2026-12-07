import Link from "next/link";
import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  LayoutDashboard,
  LogOut,
  QrCode,
  Users,
  Library,
  FileText,
  Bell,
  Settings,
  Upload,
  UserCog,
} from "lucide-react";
import { Logo, FrdBadge } from "@/components/brand";
import { NotificationsBell } from "@/components/notifications-bell";
import { ThemeToggle } from "@/components/theme-toggle";
import { signOut } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";
import { demoNotifications, isDemoAvailable } from "@/lib/demo";
import { cn } from "@/lib/utils";
import type { NotificationItem, Profile, UserRole } from "@/lib/types";

type NavItem = { href: string; label: string; icon: React.ComponentType<{ className?: string }> };

const nav: Record<UserRole, NavItem[]> = {
  student: [
    { href: "/student", label: "الرئيسية", icon: LayoutDashboard },
    { href: "/student#subjects", label: "موادي ومحاضراتي", icon: BookOpen },
    { href: "/student/attendance", label: "تسجيل الحضور", icon: QrCode },
    { href: "/student/absences", label: "غياباتي", icon: CalendarCheck },
    { href: "/student/grades", label: "درجاتي", icon: ChartColumn },
    { href: "/student/schedule", label: "الجدول الأسبوعي", icon: CalendarDays },
    { href: "/student/quizzes", label: "بنك الأسئلة", icon: ClipboardCheck },
    { href: "/settings", label: "إعدادات الحساب", icon: UserCog },
  ],
  teacher: [
    { href: "/teacher", label: "الرئيسية", icon: LayoutDashboard },
    { href: "/teacher#subjects", label: "موادي", icon: Library },
    { href: "/teacher/lectures", label: "المحاضرات", icon: BookOpen },
    { href: "/teacher/attendance", label: "الحضور والغياب", icon: CalendarCheck },
    { href: "/teacher/grades", label: "الدرجات", icon: ChartColumn },
    { href: "/settings", label: "إعدادات الحساب", icon: UserCog },
  ],
  admin: [
    { href: "/admin", label: "لوحة العمادة", icon: LayoutDashboard },
    { href: "/admin#teachers", label: "توثيق الأساتذة", icon: Users },
    { href: "/admin/subjects", label: "المواد والمراحل", icon: Library },
    { href: "/admin/import", label: "استيراد الملازم", icon: Upload },
    { href: "/admin/announcements", label: "الإعلانات", icon: Bell },
    { href: "/admin/settings", label: "إعدادات الكلية والتدقيق", icon: Settings },
    { href: "/settings", label: "إعدادات حسابي", icon: UserCog },
    { href: "/policy", label: "سياسة الاستخدام", icon: FileText },
  ],
};

const roleLabel: Record<UserRole, string> = { student: "طالب", teacher: "أستاذ", admin: "العمادة" };

export async function AppShell({
  profile,
  children,
}: {
  profile: Profile & { role: UserRole };
  children: React.ReactNode;
}) {
  const items = nav[profile.role];
  const initials = (profile.full_name ?? "؟").trim().charAt(0);
  const demoMode = isDemoAvailable();

  let notifications: NotificationItem[] = demoNotifications;
  if (!demoMode) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("notifications")
      .select("id, user_id, title, body, link, read_at, created_at")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(12);
    notifications = (data ?? []) as NotificationItem[];
  }

  return (
    <div className="flex min-h-screen flex-col">
      {demoMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-brand-900 px-4 py-2 text-xs text-white">
          <span className="font-medium">
            👁️ وضع المعاينة التجريبي — تتصفح المنصة الآن بصفة: <strong>{roleLabel[profile.role]}</strong>
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span>تبديل الحساب:</span>
            {(
              [
                ["student", "طالب"],
                ["teacher", "أستاذ"],
                ["admin", "العمادة"],
              ] as const
            ).map(([r, label]) => (
              <Link
                key={r}
                href={`/demo/${r}`}
                className={cn(
                  "rounded-lg px-2.5 py-1 font-semibold transition",
                  profile.role === r ? "bg-white text-brand-900" : "bg-white/15 hover:bg-white/25",
                )}
              >
                {label}
              </Link>
            ))}
            <Link href="/demo/exit" className="mr-2 rounded-lg bg-red-500/80 px-2.5 py-1 font-semibold hover:bg-red-500">
              خروج
            </Link>
          </div>
        </div>
      )}

      <div className="flex flex-1">
        {/* الشريط الجانبي */}
        <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-l border-slate-200 bg-white p-5 lg:flex">
          <Logo />
          <nav className="mt-8 flex-1 space-y-1 overflow-y-auto">
            {items.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-brand-50 hover:text-brand-700"
              >
                <Icon className="size-5" />
                {label}
              </Link>
            ))}
          </nav>
          <FrdBadge className="justify-center text-xs" />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* الشريط العلوي */}
          <header className="sticky top-0 z-20 flex h-18 items-center justify-between border-b border-slate-200 bg-white/80 px-6 backdrop-blur">
            <div className="lg:hidden"><Logo /></div>
            <div className="hidden lg:block" />
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <NotificationsBell notifications={notifications} />
              <Link
                href="/settings"
                className="flex items-center gap-2.5 rounded-xl px-2 py-1 transition hover:bg-slate-100"
                title="إعدادات الحساب"
              >
                <div className="text-left leading-tight">
                  <p className="text-sm font-semibold text-slate-900">
                    {profile.academic_title ? `${profile.academic_title} ` : ""}{profile.full_name}
                  </p>
                  <p className="text-xs text-slate-500">{roleLabel[profile.role]}</p>
                </div>
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatar_url} alt="" className="size-10 rounded-full object-cover ring-2 ring-brand-100" referrerPolicy="no-referrer" />
                ) : (
                  <span className="grid size-10 place-items-center rounded-full bg-brand-600 font-bold text-white">{initials}</span>
                )}
              </Link>
              <form action={signOut}>
                <button className="grid size-10 cursor-pointer place-items-center rounded-xl text-slate-500 hover:bg-red-50 hover:text-red-600" aria-label="تسجيل الخروج" title="تسجيل الخروج">
                  <LogOut className="size-5" />
                </button>
              </form>
            </div>
          </header>

          {/* تنقل الموبايل */}
          <nav className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 lg:hidden">
            {items.map(({ href, label }) => (
              <Link key={href} href={href} className="shrink-0 rounded-lg bg-slate-100 px-3 py-1.5 text-sm text-slate-700 hover:bg-brand-50 hover:text-brand-700">
                {label}
              </Link>
            ))}
          </nav>

          <main className="flex-1 p-6 md:p-8">{children}</main>
        </div>
      </div>
    </div>
  );
}

export function PageTitle({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-slate-500">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
