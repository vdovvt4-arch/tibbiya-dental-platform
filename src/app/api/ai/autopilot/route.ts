import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireUser } from "@/lib/auth";
import { runSilentAiAutopilotCycle } from "@/lib/local-ai-engine";

/** نقطة تشغيل الإدارة الذاتية الخفية (تدعم الاستدعاء الداخلي الموثق أو Vercel Cron) */
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET?.trim();
    const isCron = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

    if (!isCron) {
      const { profile, isDemo } = await requireUser("admin");
      if (isDemo || profile.role !== "admin") {
        return NextResponse.json({ error: "غير مصرح" }, { status: 403 });
      }
    }

    const admin = createAdminClient();
    if (!admin) return NextResponse.json({ error: "الخدمة غير مفعلة" }, { status: 500 });

    const res = await runSilentAiAutopilotCycle(admin, { force: true });
    return NextResponse.json({ ok: true, ...res });
  } catch {
    return NextResponse.json({ error: "تعذر تشغيل دورة الذكاء المحلي" }, { status: 500 });
  }
}
