import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkSharedRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  getUserPushStatus,
  removeUserPushSubscription,
  saveUserPushSubscription,
} from "@/lib/push-notifications";

const subSchema = z.object({
  endpoint: z.string().trim().min(16).max(2048),
  keys: z.object({
    p256dh: z.string().trim().min(16).max(512),
    auth: z.string().trim().min(8).max(256),
  }),
});

export async function GET() {
  const { user, isDemo } = await getCurrentUser();
  if (!user || isDemo) {
    return NextResponse.json({
      configured: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY),
      publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "",
      subscribed: false,
      count: 0,
    });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ configured: false, publicKey: "", subscribed: false, count: 0 });
  }

  const status = await getUserPushStatus(admin, user.id);
  return NextResponse.json({
    ...status,
    subscribed: status.count > 0,
  });
}

export async function POST(request: NextRequest) {
  const admin = createAdminClient();
  const ip = getClientIp(request);
  const limit = await checkSharedRateLimit(admin, `push-sub:${ip}`, { limit: 20, windowMs: 5 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json({ error: "طلبات متكررة جداً" }, { status: 429 });
  }

  const { user, isDemo } = await getCurrentUser();
  if (!user || isDemo) {
    return NextResponse.json({ error: "يرجى تسجيل الدخول أولاً" }, { status: 401 });
  }

  if (!admin) {
    return NextResponse.json({ error: "خدمة الإشعارات غير مفعلة على الخادم" }, { status: 500 });
  }

  const body = await request.json().catch(() => null);
  const parsed = subSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "صيغة اشتراك المتصفح غير صالحة" }, { status: 400 });
  }

  const saved = await saveUserPushSubscription(
    admin,
    user.id,
    parsed.data,
    request.headers.get("user-agent"),
  );
  if (!saved.ok) {
    return NextResponse.json({ error: saved.error ?? "تعذر حفظ اشتراك الإشعارات" }, { status: 400 });
  }

  return NextResponse.json({ ok: true, count: saved.count });
}

export async function DELETE(request: NextRequest) {
  const { user, isDemo } = await getCurrentUser();
  if (!user || isDemo) {
    return NextResponse.json({ error: "غير مصرح" }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ ok: true, count: 0 });

  const body = (await request.json().catch(() => ({}))) as { endpoint?: string };
  const endpoint = typeof body?.endpoint === "string" ? body.endpoint.trim() : undefined;

  const res = await removeUserPushSubscription(admin, user.id, endpoint);
  return NextResponse.json(res);
}
