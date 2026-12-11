import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { evaluateLoginAttempt, recordAuthOutcome } from "@/lib/local-ai-engine";
import { normalizeArabicName } from "@/lib/text-utils";

function normalizeCardId(raw: string): string {
  return raw.replace(/[\s\-]/g, "").trim();
}

function namesMatch(inputName: string, storedName: string): boolean {
  const normA = normalizeArabicName(inputName);
  const normB = normalizeArabicName(storedName);
  if (!normA || !normB) return false;
  if (normA === normB) return true;

  const tokensA = normA.split(" ").filter((t) => t.length >= 2);
  const tokensB = normB.split(" ").filter((t) => t.length >= 2);
  if (tokensA.length < 2 || tokensB.length < 2) return false;

  let overlap = 0;
  for (const t of tokensA) {
    if (tokensB.includes(t)) overlap++;
  }
  const denom = Math.min(tokensA.length, tokensB.length);
  return overlap >= 2 && overlap / denom >= 0.75;
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const ipLimit = checkRateLimit(`card-reset-ip:${ip}`, {
      limit: 6,
      windowMs: 15 * 60 * 1000,
    });
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: `تم تجاوز الحد المسموح. يرجى المحاولة بعد ${ipLimit.retryAfterSec} ثانية.` },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSec) } },
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      universityId?: string;
      fullName?: string;
      stageId?: number;
      newPassword?: string;
    };

    const cardId = normalizeCardId(String(body.universityId ?? ""));
    const fullName = String(body.fullName ?? "").trim();
    const stageId = Number(body.stageId ?? 0);
    const newPassword = String(body.newPassword ?? "");

    if (!/^[A-Za-z0-9]{4,24}$/.test(cardId)) {
      return NextResponse.json({ error: "أدخل رقم البطاقة الجامعية بشكل صحيح." }, { status: 400 });
    }

    const cardLimit = checkRateLimit(`card-reset-id:${cardId.toLowerCase()}`, {
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!cardLimit.allowed) {
      return NextResponse.json(
        { error: `محاولات متكررة لهذه البطاقة. انتظر ${cardLimit.retryAfterSec} ثانية.` },
        { status: 429, headers: { "Retry-After": String(cardLimit.retryAfterSec) } },
      );
    }

    if (fullName.split(/\s+/).length < 2 || fullName.length < 5) {
      return NextResponse.json(
        { error: "أدخل اسمك الكامل كما هو مطبوع في البطاقة للتحقق من الهوية." },
        { status: 400 },
      );
    }

    if (!Number.isInteger(stageId) || stageId < 1 || stageId > 5) {
      return NextResponse.json({ error: "اختر المرحلة الدراسية الصحيحة." }, { status: 400 });
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      return NextResponse.json(
        { error: "الرمز الجديد يجب أن يكون بين 6 و 128 حرفاً." },
        { status: 400 },
      );
    }

    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json({ error: "الخدمة غير مفعلة حالياً" }, { status: 500 });
    }

    const ua = request.headers.get("user-agent");
    const aiRisk = await evaluateLoginAttempt(admin, {
      ip,
      targetKey: cardId,
      actionType: "card-reset",
      userAgent: ua,
    });
    if (!aiRisk.allowed) {
      return NextResponse.json(
        { error: aiRisk.reason ?? "تم إيقاف محاولات الاستعادة مؤقتاً للحماية" },
        { status: 429, headers: aiRisk.retryAfterSec ? { "Retry-After": String(aiRisk.retryAfterSec) } : {} },
      );
    }

    const { data: prof } = await admin
      .from("profiles")
      .select("id, role, full_name, stage_id")
      .eq("university_id", cardId)
      .maybeSingle();

    if (!prof || prof.role !== "student") {
      void recordAuthOutcome(admin, { ip, targetKey: cardId, actionType: "card-reset", success: false, userAgent: ua });
      return NextResponse.json(
        { error: "تعذر التحقق من بيانات البطاقة. تأكد من الرقم والاسم والمرحلة أو راجع العمادة." },
        { status: 400 },
      );
    }

    if (prof.stage_id !== stageId || !namesMatch(fullName, prof.full_name ?? "")) {
      void recordAuthOutcome(admin, { ip, targetKey: cardId, actionType: "card-reset", success: false, studentProfileId: prof.id, userAgent: ua });
      return NextResponse.json(
        { error: "الاسم الكامل أو المرحلة لا تطابق المسجل في المنصة لهذه البطاقة." },
        { status: 403 },
      );
    }

    const { error: updErr } = await admin.auth.admin.updateUserById(prof.id, {
      password: newPassword,
    });

    if (updErr) {
      return NextResponse.json({ error: "تعذر تحديث كلمة المرور، حاول مرة أخرى." }, { status: 500 });
    }

    void recordAuthOutcome(admin, { ip, targetKey: cardId, actionType: "card-reset", success: true, studentProfileId: prof.id, userAgent: ua });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "حدث خطأ غير متوقع" }, { status: 500 });
  }
}
