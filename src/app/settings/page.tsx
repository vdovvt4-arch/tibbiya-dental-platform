import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { demoStages } from "@/lib/demo";
import type { Stage } from "@/lib/types";
import { SettingsClient } from "./settings-client";

export const metadata: Metadata = { title: "إعدادات الحساب" };

export default async function UserSettingsPage() {
  const { supabase, user, profile, isDemo } = await requireUser();

  const { data: stages } = isDemo
    ? { data: demoStages }
    : await supabase.from("stages").select("id, name").order("id");

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="إعدادات الحساب"
        subtitle="تعديل الاسم ورقم الهاتف، المظهر الليلي، وتحديث رمز المرور وإعدادات الأمان"
      />

      <SettingsClient
        profile={profile}
        authEmail={user.email ?? null}
        stages={(stages ?? []) as Stage[]}
        isDemo={isDemo}
      />
    </AppShell>
  );
}
