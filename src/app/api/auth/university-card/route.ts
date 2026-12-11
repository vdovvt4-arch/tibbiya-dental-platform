import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { evaluateLoginAttempt, recordAuthOutcome } from "@/lib/local-ai-engine";
import { validateStrongPassword } from "@/lib/password-policy";
import { GOOGLE_RESET_COOKIE, verifyGoogleResetProofToken } from "@/lib/google-reset-proof";

function normalizeCardId(raw: string): string {
  return raw.replace(/[\s\-]/g, "").trim();
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const ipLimit = checkRateLimit(`card-ip:${ip}`, { limit: 12, windowMs: 10 * 60 * 1000 });
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: `تم تجاوز الحد المسموح لمحاولات الدخول. يرجى الانتظار ${ipLimit.retryAfterSec} ثانية.` },
        { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSec) } },
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      mode?: "signin" | "signup";
      universityId?: string;
      password?: string;
      fullName?: string;
      stageId?: number;
      studyType?: string;
      birthYear?: number | null;
      avatarDataUrl?: string | null;
    };

    const mode = body.mode === "signup" ? "signup" : "signin";
    const cardId = normalizeCardId(String(body.universityId ?? ""));
    const password = String(body.password ?? "");
    const fullName = String(body.fullName ?? "").trim().slice(0, 80);
    const stageId = Number(body.stageId ?? 0) || null;
    const studyType = body.studyType === "مسائي" ? "مسائي" : "صباحي";
    const currentYear = new Date().getFullYear();
    const rawBirth = Number(body.birthYear ?? 0);
    const birthYear =
      Number.isInteger(rawBirth) && rawBirth >= 1970 && rawBirth <= currentYear - 15
        ? rawBirth
        : null;
    const avatarDataUrl = typeof body.avatarDataUrl === "string" ? body.avatarDataUrl : null;

    if (!/^[A-Za-z0-9]{4,24}$/.test(cardId)) {
      return NextResponse.json(
        { error: "أدخل رقم البطاقة الجامعية بشكل صحيح (أرقام أو أحرف بطول 4 إلى 24)" },
        { status: 400 },
      );
    }

    const cardLimit = checkRateLimit(`card-id:${cardId.toLowerCase()}`, {
      limit: 8,
      windowMs: 10 * 60 * 1000,
    });
    if (!cardLimit.allowed) {
      return NextResponse.json(
        { error: `محاولات متكررة على هذه البطاقة. يرجى المحاولة بعد ${cardLimit.retryAfterSec} ثانية.` },
        { status: 429, headers: { "Retry-After": String(cardLimit.retryAfterSec) } },
      );
    }

    if (password.length < 1 || password.length > 128) {
      return NextResponse.json(
        { error: "يرجى إدخال كلمة المرور" },
        { status: 400 },
      );
    }

    const admin = createAdminClient();
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!admin || !url || !anonKey) {
      return NextResponse.json({ error: "الخدمة غير مفعلة حالياً" }, { status: 500 });
    }

    const syntheticEmail = `u${cardId.toLowerCase()}@card.tibbiya.app`;
    let targetEmail = syntheticEmail;
    let studentProfileId: string | null = null;
    const ua = request.headers.get("user-agent");

    const aiRisk = await evaluateLoginAttempt(admin, {
      ip,
      targetKey: cardId,
      actionType: mode === "signup" ? "card-signup" : "card-login",
      userAgent: ua,
    });
    if (!aiRisk.allowed) {
      return NextResponse.json(
        { error: aiRisk.reason ?? "تم حظر المحاولة مؤقتاً للحماية" },
        { status: 429, headers: aiRisk.retryAfterSec ? { "Retry-After": String(aiRisk.retryAfterSec) } : {} },
      );
    }

    if (mode === "signup") {
      const cookieStore = await cookies();
      const googleProof = verifyGoogleResetProofToken(cookieStore.get(GOOGLE_RESET_COOKIE)?.value);
      if (!googleProof.valid) {
        return NextResponse.json(
          { error: "لتأكيد التسجيل بشكل رسمي وحماية حسابك: يرجى تأكيد حسابك عبر Google أولاً." },
          { status: 403 },
        );
      }

      const verifiedEmail = googleProof.email;
      const pwCheck = validateStrongPassword(password, {
        universityId: cardId,
        fullName,
        email: verifiedEmail,
      });
      if (!pwCheck.valid) {
        return NextResponse.json(
          { error: pwCheck.firstError ?? "كلمة المرور لا تستوفي شروط الحماية" },
          { status: 400 },
        );
      }

      const { data: existingProfile } = await admin
        .from("profiles")
        .select("id")
        .eq("university_id", cardId)
        .maybeSingle();

      if (existingProfile) {
        return NextResponse.json(
          { error: "هذه البطاقة الجامعية مسجلة مسبقاً — انتقل إلى «تسجيل الدخول»." },
          { status: 409 },
        );
      }

      const { data: existingEmailProfile } = await admin
        .from("profiles")
        .select("id, onboarded")
        .eq("email", verifiedEmail)
        .maybeSingle();

      if (existingEmailProfile?.onboarded) {
        return NextResponse.json(
          { error: "حساب Google هذا مرتبط مسبقاً بحساب فعّال في المنصة — يمكنك تسجيل الدخول به مباشرة." },
          { status: 409 },
        );
      }

      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email: syntheticEmail,
        password,
        email_confirm: true,
        user_metadata: {
          university_id: cardId,
          ...(fullName ? { full_name: fullName } : {}),
          ...(birthYear ? { birth_year: birthYear } : {}),
          google_recovery_email: verifiedEmail,
          google_verified_official: true,
          google_verified_at: new Date().toISOString(),
        },
      });

      if (createErr) {
        if (createErr.message.toLowerCase().includes("already")) {
          return NextResponse.json(
            { error: "هذه البطاقة مسجلة مسبقاً — يمكنك تسجيل الدخول مباشرة." },
            { status: 409 },
          );
        }
        return NextResponse.json({ error: createErr.message }, { status: 400 });
      }

      if (created.user?.id) {
        let uploadedAvatarUrl: string | null = null;
        if (avatarDataUrl && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(avatarDataUrl)) {
          const match = avatarDataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
          if (match) {
            const mime = match[1];
            const buf = Buffer.from(match[2], "base64");
            if (buf.length > 0 && buf.length <= 512 * 1024) {
              const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
              const avatarPath = `${created.user.id}/card-avatar.${ext}`;
              const { error: upErr } = await admin.storage
                .from("avatars")
                .upload(avatarPath, buf, { contentType: mime, upsert: true });
              if (!upErr) {
                const { data: pub } = admin.storage.from("avatars").getPublicUrl(avatarPath);
                uploadedAvatarUrl = pub.publicUrl ?? null;
              }
            }
          }
        }

        const baseUpdate: Record<string, unknown> = {
          university_id: cardId,
          ...(fullName ? { full_name: fullName } : {}),
          ...(stageId && stageId >= 1 && stageId <= 5 ? { stage_id: stageId } : {}),
          study_type: studyType,
          ...(uploadedAvatarUrl ? { avatar_url: uploadedAvatarUrl } : {}),
        };

        if (birthYear) {
          const { error: withBirthErr } = await admin
            .from("profiles")
            .update({ ...baseUpdate, birth_year: birthYear })
            .eq("id", created.user.id);
          if (withBirthErr) {
            await admin.from("profiles").update(baseUpdate).eq("id", created.user.id);
          }
        } else {
          await admin.from("profiles").update(baseUpdate).eq("id", created.user.id);
        }

        await admin.from("notifications").insert({
          user_id: created.user.id,
          title: "تم تأكيد تسجيلك رسمياً عبر Google ✓",
          body: `تم توثيق بطاقتك الجامعية وربطها رسمياً ببريد Google (${verifiedEmail}).`,
          link: "/settings",
        });
      }
    } else {
      // البحث عن البريد داخلياً على الخادم دون كشفه أبداً للمتصفح (منع ثغرة User Enumeration)
      const { data: prof } = await admin
        .from("profiles")
        .select("id, email")
        .eq("university_id", cardId)
        .maybeSingle();

      if (prof?.id) {
        studentProfileId = prof.id;
        const { data: userRes } = await admin.auth.admin.getUserById(prof.id);
        targetEmail = userRes?.user?.email ?? prof.email ?? syntheticEmail;
      }
    }

    // تسجيل الدخول على الخادم مباشرة وتثبيت الكوكيز الآمنة
    const cookieStore = await cookies();
    const pendingCookies: { name: string; value: string; options: Record<string, unknown> }[] = [];

    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach((c) => pendingCookies.push(c));
        },
      },
    });

    const { error: signErr } = await supabase.auth.signInWithPassword({
      email: targetEmail,
      password,
    });

    if (signErr) {
      void recordAuthOutcome(admin, {
        ip,
        targetKey: cardId,
        actionType: mode === "signup" ? "card-signup" : "card-login",
        success: false,
        studentProfileId,
        userAgent: ua,
      });
      return NextResponse.json(
        { error: "رقم البطاقة الجامعية أو كلمة المرور غير صحيحة." },
        { status: 401 },
      );
    }

    void recordAuthOutcome(admin, {
      ip,
      targetKey: cardId,
      actionType: mode === "signup" ? "card-signup" : "card-login",
      success: true,
      studentProfileId,
      userAgent: ua,
    });

    const res = NextResponse.json({ ok: true });
    for (const c of pendingCookies) {
      res.cookies.set(c.name, c.value, c.options);
    }
    if (mode === "signup") {
      res.cookies.delete(GOOGLE_RESET_COOKIE);
    }
    return res;
  } catch {
    return NextResponse.json({ error: "تعذر معالجة طلب البطاقة الجامعية" }, { status: 500 });
  }
}
