import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AI_SKILLS, SKILL_DOMAINS } from "@/lib/ai-skills-registry";
import {
  defaultLocalAiMemory,
  getLocalAiMemory,
  runSilentAiAutopilotCycle,
} from "@/lib/local-ai-engine";

export const dynamic = "force-dynamic";

/** نقطة البث الحي لحالة المحرك الذكي والمهارات الـ 224 */
export async function GET() {
  try {
    const { supabase, profile, isDemo } = await getCurrentUser();
    const isAdmin = profile?.role === "admin";

    if (!isAdmin) {
      return NextResponse.json(
        {
          ok: true,
          alive: true,
          skillsCount: AI_SKILLS.length,
          domainsCount: SKILL_DOMAINS.length,
          domains: SKILL_DOMAINS,
        },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const admin = isDemo ? null : createAdminClient();
    const memory = isDemo ? defaultLocalAiMemory() : await getLocalAiMemory(admin ?? supabase);

    return NextResponse.json(
      {
        ok: true,
        alive: memory.enabled,
        skillsCount: AI_SKILLS.length,
        domains: SKILL_DOMAINS,
        memory,
        serverTime: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "تعذر قراءة نبض الذكاء الحي" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { profile, isDemo } = await getCurrentUser();
    if (profile?.role !== "admin") {
      return NextResponse.json({ error: "غير مصرح" }, { status: 403 });
    }
    if (isDemo) {
      return NextResponse.json({
        ok: true,
        ran: false,
        memory: defaultLocalAiMemory(),
        summary: ["وضع معاينة: المحرك الذكي محاكي فقط"],
      });
    }

    const body = (await request.json().catch(() => ({}))) as { force?: boolean };
    const admin = createAdminClient();
    if (!admin) return NextResponse.json({ error: "مفتاح الخادم غير متوفر" }, { status: 500 });

    const res = await runSilentAiAutopilotCycle(admin, { force: Boolean(body.force) });
    return NextResponse.json({
      ok: true,
      skillsCount: AI_SKILLS.length,
      ...res,
    });
  } catch {
    return NextResponse.json({ error: "تعذر تحديث الدورة الحية" }, { status: 500 });
  }
}
