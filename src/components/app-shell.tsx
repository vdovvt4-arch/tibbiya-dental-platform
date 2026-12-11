import Link from "next/link";
import { LogOut } from "lucide-react";
import { Logo } from "@/components/brand";
import { LiveAiSearch } from "@/components/live-ai-search";
import { NotificationsBell } from "@/components/notifications-bell";
import { RealtimeStatusPill } from "@/components/realtime-status-pill";
import { ThemeToggle } from "@/components/theme-toggle";
import { DesktopSidebar, MobileBottomNav, MobileDrawerButton } from "@/components/app-nav";
import { signOut } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";
import { demoNotifications, isDemoAvailable } from "@/lib/demo";
import { getCollegeConfig } from "@/lib/college";
import { dict } from "@/lib/i18n";
import { getServerLang } from "@/lib/i18n-server";
import { cn } from "@/lib/utils";
import type { NotificationItem, Profile, UserRole } from "@/lib/types";

export async function AppShell({
  profile,
  children,
}: {
  profile: Profile & { role: UserRole };
  children: React.ReactNode;
}) {
  const lang = await getServerLang();
  const t = dict[lang];
  const roleLabel = t.roles;
  const initials = (profile.full_name ?? "؟").trim().charAt(0);
  const demoMode = isDemoAvailable();

  let notifications: NotificationItem[] = demoNotifications;
  let bannerText = "";
  if (!demoMode) {
    const supabase = await createClient();
    const [{ data }, collegeCfg] = await Promise.all([
      supabase
        .from("notifications")
        .select("id, user_id, title, body, link, read_at, created_at")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(12),
      getCollegeConfig(supabase),
    ]);
    notifications = (data ?? []) as NotificationItem[];
    bannerText = collegeCfg.maintenance_banner?.trim() ?? "";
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
        {/* الشريط الجانبي الاحترافي للديسكتوب */}
        <DesktopSidebar role={profile.role} lang={lang} isStageRep={Boolean(profile.is_stage_rep)} />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* الشريط العلوي المتجاوب */}
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/88 px-3 backdrop-blur-xl dark:border-slate-800 dark:bg-[#081024]/88 sm:gap-3 sm:px-4 md:h-18 md:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5 lg:hidden">
              <MobileDrawerButton profile={profile} roleLabel={roleLabel[profile.role]} lang={lang} />
              <Logo lang={lang} className="min-w-0 flex-1" />
            </div>
            <div className="hidden lg:block" />

            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <LiveAiSearch variant="header" />
              <RealtimeStatusPill userId={profile.id} role={profile.role} />
              <ThemeToggle />
              <NotificationsBell notifications={notifications} userId={profile.id} />

              <Link
                href="/settings"
                className="flex items-center gap-2 rounded-xl p-1 transition hover:bg-slate-100 dark:hover:bg-slate-800 sm:gap-2.5 sm:px-2 sm:py-1"
                title="إعدادات الحساب"
              >
                <div className="hidden text-left leading-tight sm:block">
                  <p className="text-sm font-semibold text-slate-900">
                    {profile.academic_title ? `${profile.academic_title} ` : ""}
                    {profile.full_name}
                  </p>
                  <p className="text-xs text-slate-500">{roleLabel[profile.role]}</p>
                </div>
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatar_url}
                    alt=""
                    className="size-9 rounded-full object-cover ring-2 ring-brand-100 sm:size-10"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="grid size-9 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white sm:size-10">
                    {initials}
                  </span>
                )}
              </Link>

              <form action={signOut} className="hidden sm:block">
                <button
                  className="grid size-10 cursor-pointer place-items-center rounded-xl text-slate-500 hover:bg-red-50 hover:text-red-600"
                  aria-label="تسجيل الخروج"
                  title="تسجيل الخروج"
                >
                  <LogOut className="size-5" />
                </button>
              </form>
            </div>
          </header>

          {bannerText && (
            <div className="border-b border-amber-200 bg-gradient-to-l from-amber-50 to-orange-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 sm:text-sm">
              📢 تعميم عاجل من عمادة الكلية: {bannerText}
            </div>
          )}

          <main className="flex-1 p-4 pb-24 sm:p-6 sm:pb-24 md:p-8 md:pb-8">{children}</main>
        </div>
      </div>

      {/* شريط تنقل سفلي مخصص للموبايل مثل التطبيقات */}
      <MobileBottomNav role={profile.role} lang={lang} />
    </div>
  );
}

export function PageTitle({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 md:mb-8">
      <div>
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500 sm:text-base">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
