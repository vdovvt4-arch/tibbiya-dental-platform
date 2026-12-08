import Link from "next/link";
import type { Metadata } from "next";
import { Award } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { buttonClass } from "@/components/ui/button";
import { createAdminClient } from "@/lib/supabase/admin";
import { StudentRepClient } from "./student-rep-client";

export const metadata: Metadata = { title: "مراسلة ممثل المرحلة" };

export default async function StudentRepPage() {
  const { supabase, profile, isDemo } = await requireUser("student");
  const stageId = profile.stage_id ?? 2;

  const admin = createAdminClient();
  const db = admin ?? supabase;

  const [{ data: stageRow }, { data: reps }, { data: msgs }] = isDemo
    ? [
        { data: { name: `المرحلة ${stageId}` } },
        { data: [] },
        { data: [] },
      ]
    : await Promise.all([
        db.from("stages").select("name").eq("id", stageId).single(),
        db
          .from("profiles")
          .select("id, full_name, section")
          .eq("role", "student")
          .eq("stage_id", stageId)
          .eq("is_stage_rep", true),
        db
          .from("rep_messages")
          .select("id, sender_id, student_id, body, created_at")
          .eq("stage_id", stageId)
          .eq("student_id", profile.id)
          .order("created_at", { ascending: true }),
      ]);

  const stageName = stageRow?.name ?? `المرحلة ${stageId}`;

  return (
    <AppShell profile={profile}>
      <PageTitle
        title={`مراسلة ممثل ${stageName}`}
        subtitle="تواصل مباشرة مع ممثل مرحلتك المعتمد من العمادة للاستفسارات والطلبات الطلابية"
      >
        {profile.is_stage_rep && (
          <Link href="/rep" className={buttonClass("primary", "md", "rounded-2xl")}>
            <Award className="size-4" /> فتح لوحة ممثل المرحلة
          </Link>
        )}
      </PageTitle>

      <StudentRepClient
        stageName={stageName}
        reps={reps ?? []}
        messages={msgs ?? []}
        currentUserId={profile.id}
      />
    </AppShell>
  );
}
