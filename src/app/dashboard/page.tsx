import { redirect } from "next/navigation";
import { requireUser, dashboardPath } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { runSilentAiAutopilotCycle } from "@/lib/local-ai-engine";

/** يوجّه المستخدم للوحة المناسبة حسب دوره وحالة حسابه */
export default async function DashboardRouter() {
  const { profile, isDemo } = await requireUser();
  if (!isDemo) {
    const admin = createAdminClient();
    if (admin) {
      void runSilentAiAutopilotCycle(admin).catch(() => null);
    }
  }
  redirect(dashboardPath[profile.role]);
}
