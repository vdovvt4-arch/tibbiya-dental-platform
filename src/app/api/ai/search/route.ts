import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { runLiveAiSearch } from "@/lib/ai-search-engine";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`ai-search:${ip}`, { limit: 60, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `تم تجاوز حد البحث المؤقت. انتظر ${rl.retryAfterSec} ثانية.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  try {
    const q = request.nextUrl.searchParams.get("q") ?? "";
    const learnWeb = request.nextUrl.searchParams.get("learn") === "1";

    const { supabase, user, profile, isDemo } = await getCurrentUser();
    const admin = isDemo ? null : createAdminClient();

    const result = await runLiveAiSearch(supabase, admin, q, {
      role: profile?.role ?? null,
      userId: user?.id ?? null,
      stageId: profile?.stage_id ?? null,
      learnWeb,
    });

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "تعذر تنفيذ البحث الذكي الحي" }, { status: 500 });
  }
}
