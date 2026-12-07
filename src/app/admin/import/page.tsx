import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { demoStages, demoSubjects } from "@/lib/demo";
import type { Stage, Subject } from "@/lib/types";
import { ImportClient } from "./import-client";

export const metadata: Metadata = { title: "استيراد الملازم والمحاضرات" };

export default async function AdminImportPage() {
  const { supabase, profile, isDemo } = await requireUser("admin");

  const [{ data: stages }, { data: subjects }] = isDemo
    ? [{ data: demoStages }, { data: demoSubjects }]
    : await Promise.all([
        supabase.from("stages").select("id, name").order("id"),
        supabase.from("subjects").select("id, stage_id, name, name_en, has_practical, course_type").order("course_type", { ascending: false }).order("name"),
      ]);

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="استيراد الملازم من تيليغرام والملفات المتعددة"
        subtitle="ارفع عشرات الملازم دفعة واحدة، أو استورد مجلد تصدير قناة تيليغرام، أو أضف روابط مباشرة"
      />

      <ImportClient
        stages={(stages ?? []) as Stage[]}
        subjects={(subjects ?? []) as Subject[]}
        isDemo={isDemo}
      />
    </AppShell>
  );
}
