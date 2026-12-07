import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DEMO_COOKIE, demoProfiles, isDemoAvailable } from "@/lib/demo";
import type { Profile, UserRole } from "@/lib/types";

export const dashboardPath: Record<UserRole, string> = {
  student: "/student",
  teacher: "/teacher",
  admin: "/admin",
};

/** المستخدم الحالي وملفه (مخزّن مؤقتاً لكل طلب مع تخطي الاتصال إذا لم توجد جلسة) */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient();

  if (isDemoAvailable()) {
    const cookieStore = await cookies();
    const raw = cookieStore.get(DEMO_COOKIE)?.value;
    if (raw === "student" || raw === "teacher" || raw === "admin") {
      const profile = demoProfiles[raw];
      return {
        supabase,
        user: { id: profile.id, email: profile.email ?? undefined },
        profile,
        isDemo: true,
      };
    }
    return { supabase, user: null, profile: null as Profile | null, isDemo: false };
  }

  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore.getAll().some((c) => c.name.startsWith("sb-"));
  if (!hasAuthCookie) {
    return { supabase, user: null, profile: null as Profile | null, isDemo: false };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null as Profile | null, isDemo: false };

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<Profile>();

  return { supabase, user, profile: profile ?? null, isDemo: false };
});

/**
 * بوابة موحدة لكل الصفحات المحمية:
 * دخول ← إكمال الحساب ← الموافقة على السياسة ← توثيق الأستاذ ← الدور المطلوب
 */
export async function requireUser(role?: UserRole) {
  const ctx = await getCurrentUser();
  const { supabase, user, profile, isDemo } = ctx;

  if (!user) redirect("/login");
  if (!profile?.onboarded || !profile.role) redirect("/onboarding");

  if (!isDemo) {
    const { data: accepted } = await supabase.rpc("has_accepted_current_policy");
    if (!accepted) redirect("/policy/accept");

    if (profile.role === "teacher" && profile.teacher_status !== "approved") redirect("/pending");
  }

  if (role && profile.role !== role) redirect(dashboardPath[profile.role]);

  return { supabase, user, profile: profile as Profile & { role: UserRole }, isDemo };
}
