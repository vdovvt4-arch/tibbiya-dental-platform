import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { safeNext } from "@/lib/utils";
import { createGoogleResetProofToken, GOOGLE_RESET_COOKIE } from "@/lib/google-reset-proof";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const intent = searchParams.get("intent");
  const next = safeNext(searchParams.get("next"));

  const supabase = await createClient();

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if ((intent === "google-reset" || intent === "google-signup") && data.user?.email) {
        const purpose = intent === "google-signup" ? "signup" : "reset";
        const token = createGoogleResetProofToken(data.user.email, data.user.id, 15 * 60 * 1000, purpose);

        // إذا أُنشئ سجل مؤقت لحظياً عبر Google فقط لغرض التحقق من الهوية ولم يُكمل الإعداد، نحذفه لمنع ترك حسابات فارغة
        const admin = createAdminClient();
        if (admin && intent === "google-signup") {
          const { data: prof } = await admin
            .from("profiles")
            .select("onboarded, created_at")
            .eq("id", data.user.id)
            .maybeSingle();
          const createdRecently =
            data.user.created_at && Date.now() - new Date(data.user.created_at).getTime() < 2 * 60 * 1000;
          if (prof && !prof.onboarded && createdRecently) {
            await admin.auth.admin.deleteUser(data.user.id).catch(() => {});
          }
        }

        await supabase.auth.signOut({ scope: "local" }).catch(() => {});

        const cardMode = intent === "google-signup" ? "signup" : "reset";
        const res = NextResponse.redirect(`${origin}/login?tab=card&card_mode=${cardMode}&g_verified=1`);
        const cookieStore = await cookies();
        for (const c of cookieStore.getAll()) {
          if (c.name.startsWith("sb-")) {
            res.cookies.delete(c.name);
          }
        }
        if (token) {
          res.cookies.set(GOOGLE_RESET_COOKIE, token, {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path: "/",
            maxAge: 900,
          });
        }
        return res;
      }

      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) {
      if (type === "recovery") {
        return NextResponse.redirect(`${origin}/settings?recovery=1#security`);
      }
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}
