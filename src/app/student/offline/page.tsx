import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { OfflineLibraryClient } from "./offline-client";

export const metadata: Metadata = { title: "الملازم المحفوظة بدون إنترنت" };

export default async function StudentOfflineLibraryPage() {
  const { profile } = await requireUser("student");

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="الملازم المحفوظة بدون إنترنت"
        subtitle="اقرأ محاضراتك وملازمك المحفوظة في أي وقت حتى عند انقطاع شبكة الإنترنت تماماً"
      />
      <OfflineLibraryClient studentId={profile.id} />
    </AppShell>
  );
}
