import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { demoStages } from "@/lib/demo";
import { getServerLang } from "@/lib/i18n-server";
import type { Stage } from "@/lib/types";
import { SettingsClient } from "./settings-client";

export const metadata: Metadata = { title: "إعدادات الحساب" };

export default async function UserSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ recovery?: string; require_phone?: string }>;
}) {
  const [{ recovery, require_phone }, { supabase, user, profile, isDemo }, lang] = await Promise.all([
    searchParams,
    requireUser(),
    getServerLang(),
  ]);

  const { data: stages } = isDemo
    ? { data: demoStages }
    : await supabase.from("stages").select("id, name").order("id");

  const metaObj = "user_metadata" in user && user.user_metadata ? user.user_metadata : null;
  const metaRecovery =
    metaObj && typeof metaObj.google_recovery_email === "string"
      ? metaObj.google_recovery_email
      : null;

  return (
    <AppShell profile={profile}>
      <PageTitle
        title={lang === "en" ? "Account Settings" : "إعدادات الحساب"}
        subtitle={
          lang === "en"
            ? "Update your name, phone, language, dark mode, and password"
            : "تعديل الاسم ورقم الهاتف، اللغة والمظهر الليلي، وتحديث رمز المرور وإعدادات الأمان"
        }
      />

      <SettingsClient
        profile={profile}
        authEmail={user.email ?? null}
        googleRecoveryEmail={metaRecovery}
        isRecoveryMode={recovery === "1"}
        requirePhone={require_phone === "1"}
        stages={(stages ?? []) as Stage[]}
        isDemo={isDemo}
        lang={lang}
      />
    </AppShell>
  );
}
