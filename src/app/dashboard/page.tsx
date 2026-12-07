import { redirect } from "next/navigation";
import { requireUser, dashboardPath } from "@/lib/auth";

/** يوجّه المستخدم للوحة المناسبة حسب دوره وحالة حسابه */
export default async function DashboardRouter() {
  const { profile } = await requireUser();
  redirect(dashboardPath[profile.role]);
}
