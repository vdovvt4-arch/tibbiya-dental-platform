import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { DEMO_COOKIE, isDemoAvailable } from "@/lib/demo";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { evaluateLoginAttempt, recordAuthOutcome } from "@/lib/local-ai-engine";

const DEAN_EMAIL_DEFAULT = "vdovvt4@dean.tibbiya.app";
const DEAN_ALLOWED_IDENTIFIERS = new Set([
  "vdovvt4",
  "vdovvt4@gmail.com",
  "vdovvt4@dean.tibbiya.app",
]);

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const deanLimit = checkRateLimit(`dean-ip:${ip}`, { limit: 8, windowMs: 10 * 60 * 1000 });
    if (!deanLimit.allowed) {
      return NextResponse.json(
        { error: `تم حظر المحاولات مؤقتاً للحماية. انتظر ${deanLimit.retryAfterSec} ثانية.` },
        { status: 429, headers: { "Retry-After": String(deanLimit.retryAfterSec) } },
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      identifier?: string;
      pin?: string;
    };
    const identifier = String(body.identifier ?? "").trim().toLowerCase();

    if (!DEAN_ALLOWED_IDENTIFIERS.has(identifier)) {
      return NextResponse.json({ error: "معرّف العمادة غير معروف" }, { status: 400 });
    }

    if (isDemoAvailable()) {
      const res = NextResponse.json({ ok: true, redirectTo: "/admin" });
      res.cookies.set(DEMO_COOKIE, "admin", { path: "/", maxAge: 60 * 60 * 24 });
      return res;
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !anonKey || !serviceKey) {
      return NextResponse.json(
        { error: "إعدادات خادم العمادة غير مكتملة (SUPABASE_SERVICE_ROLE_KEY)" },
        { status: 500 },
      );
    }

    const admin = createSupabaseClient(url, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const ua = request.headers.get("user-agent");
    const aiRisk = await evaluateLoginAttempt(admin, {
      ip,
      targetKey: identifier,
      actionType: "dean-login",
      userAgent: ua,
    });
    if (!aiRisk.allowed) {
      return NextResponse.json(
        { error: aiRisk.reason ?? "تم حظر الدخول مؤقتاً للحماية" },
        { status: 429, headers: aiRisk.retryAfterSec ? { "Retry-After": String(aiRisk.retryAfterSec) } : {} },
      );
    }

    // التحقق من إعدادات الدخول السريع للعمادة
    const { data: quickSetting } = await admin
      .from("app_settings")
      .select("value")
      .eq("key", "dean_quick_login")
      .maybeSingle();

    const quickCfg = (quickSetting?.value ?? {}) as {
      enabled?: boolean;
      requires_pin?: boolean;
    };

    if (quickCfg.enabled === false) {
      return NextResponse.json(
        { error: "تم تعطيل الدخول السريع للعمادة مؤقتاً من لوحة الإعدادات" },
        { status: 403 },
      );
    }

    const envPin = process.env.DEAN_ADMIN_PIN?.trim();
    if (envPin || quickCfg.requires_pin) {
      const providedPin = String(body.pin ?? "").trim();
      if (!providedPin) {
        return NextResponse.json({ requiresPin: true });
      }
      if (envPin) {
        if (providedPin !== envPin) {
          void recordAuthOutcome(admin, { ip, targetKey: identifier, actionType: "dean-login", success: false, userAgent: ua });
          return NextResponse.json(
            { error: "رمز الدخول السري غير صحيح", requiresPin: true },
            { status: 401 },
          );
        }
      } else {
        const { data: pinOk, error: pinErr } = await admin.rpc("verify_dean_quick_pin", {
          p_pin: providedPin,
        });
        if (pinErr || !pinOk) {
          void recordAuthOutcome(admin, { ip, targetKey: identifier, actionType: "dean-login", success: false, userAgent: ua });
          return NextResponse.json(
            { error: "رمز الدخول السري غير صحيح", requiresPin: true },
            { status: 401 },
          );
        }
      }
    }

    const targetEmail =
      identifier === "vdovvt4@gmail.com" ? "vdovvt4@gmail.com" : DEAN_EMAIL_DEFAULT;

    // البحث عن حساب العمادة أو إنشاؤه تلقائياً
    let userId: string | null = null;
    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id")
      .ilike("email", targetEmail)
      .maybeSingle();

    if (existingProfile?.id) {
      userId = existingProfile.id;
    } else {
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email: targetEmail,
        email_confirm: true,
        user_metadata: {
          full_name: "عمادة كلية طب الأسنان",
          name: "عمادة كلية طب الأسنان",
          dean_code: "vdovvt4",
        },
      });

      if (created?.user?.id) {
        userId = created.user.id;
      } else if (createErr) {
        const { data: listed } = await admin.auth.admin.listUsers({
          page: 1,
          perPage: 1000,
        });
        const matched = listed?.users?.find(
          (u) => (u.email ?? "").toLowerCase() === targetEmail,
        );
        userId = matched?.id ?? null;
      }
    }

    if (!userId) {
      return NextResponse.json(
        { error: "تعذر تهيئة حساب العمادة في قاعدة المصادقة" },
        { status: 500 },
      );
    }

    // ترقية وتثبيت صلاحيات العمادة والموافقة على السياسة
    await admin.from("profiles").upsert(
      {
        id: userId,
        email: targetEmail,
        full_name: "عمادة كلية طب الأسنان",
        role: "admin",
        academic_title: "عميد الكلية",
        onboarded: true,
        account_status: "active",
      },
      { onConflict: "id" },
    );

    const { data: curPolicy } = await admin
      .from("policy_versions")
      .select("id")
      .eq("is_current", true)
      .maybeSingle();

    if (curPolicy?.id) {
      await admin
        .from("policy_acceptances")
        .upsert(
          { user_id: userId, policy_version_id: curPolicy.id },
          { onConflict: "user_id,policy_version_id" },
        );
    }

    // توليد رمز دخول فوري والتحقق منه لإصدار كوكيز الجلسة الحقيقية
    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: "magiclink",
      email: targetEmail,
    });

    const tokenHash = linkData?.properties?.hashed_token;
    if (linkErr || !tokenHash) {
      return NextResponse.json(
        { error: linkErr?.message ?? "تعذر إنشاء جلسة العمادة" },
        { status: 500 },
      );
    }

    const cookieStore = await cookies();
    const pendingCookies: {
      name: string;
      value: string;
      options: Parameters<NextResponse["cookies"]["set"]>[2];
    }[] = [];

    const serverClient = createServerClient(url, anonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach((c) => {
            pendingCookies.push(c);
            try {
              cookieStore.set(c.name, c.value, c.options);
            } catch {}
          });
        },
      },
    });

    const { error: otpErr } = await serverClient.auth.verifyOtp({
      token_hash: tokenHash,
      type: "magiclink",
    });

    if (otpErr) {
      return NextResponse.json(
        { error: "تعذر تفعيل جلسة العمادة: " + otpErr.message },
        { status: 500 },
      );
    }

    void recordAuthOutcome(admin, {
      ip,
      targetKey: identifier,
      actionType: "dean-login",
      success: true,
      studentProfileId: userId,
      userAgent: ua,
    });

    const res = NextResponse.json({ ok: true, redirectTo: "/admin" });
    for (const c of pendingCookies) {
      res.cookies.set(c.name, c.value, c.options);
    }
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "خطأ غير متوقع" },
      { status: 500 },
    );
  }
}
