import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/rate-limit";
import { sendPushToUsers } from "@/lib/push-notifications";

export async function POST(_request: NextRequest) {
  void _request;
  const { user, isDemo } = await getCurrentUser();
  if (!user || isDemo) {
    return NextResponse.json({ error: "غير مصرح في وضع المعاينة" }, { status: 401 });
  }

  const limit = checkRateLimit(`push-test:${user.id}`, { limit: 6, windowMs: 5 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json({ error: "تم تجاوز الحد المؤقت للإشعارات التجريبية" }, { status: 429 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "الخادم غير مهيأ" }, { status: 500 });
  }

  const result = await sendPushToUsers(admin, [user.id], {
    title: "🔔 إشعارات منصة طبية مفعّلة",
    body: "ستصلك الآن تنبيهات الملازم الجديدة والدرجات والغياب مباشرة على شاشة القفل.",
    url: "/dashboard",
    tag: "tibbiya-test-push",
  });

  if (result.sent === 0) {
    return NextResponse.json(
      { ok: false, error: "لم يتم العثور على جهاز مشترك نشط؛ أعد تفعيل الإشعارات." },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, ...result });
}
