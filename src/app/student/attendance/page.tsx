import type { Metadata } from "next";
import { Radio } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card } from "@/components/ui/card";
import { demoSessions, demoSubjects } from "@/lib/demo";
import { QrCheckin } from "./qr-checkin";

export const metadata: Metadata = { title: "تسجيل الحضور" };

export default async function StudentAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ s?: string; t?: string }>;
}) {
  const { s, t } = await searchParams;
  const { supabase, profile, isDemo } = await requireUser("student");

  if (isDemo) {
    const openDemo = demoSessions
      .filter((x) => x.is_open)
      .map((x) => ({
        ...x,
        subjects: { name: demoSubjects.find((sub) => sub.id === x.subject_id)?.name ?? "" },
      }));

    return (
      <AppShell profile={profile}>
        <PageTitle
          title="تسجيل الحضور"
          subtitle="امسح رمز QR المعروض في القاعة أو أدخل الرمز المتغيّر لتوثيق حضورك"
        />
        <QrCheckin initialSession={s} initialToken={t} />
        <Card className="mt-8">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Radio className="size-5 text-emerald-600" />
            جلسات الحضور المفتوحة الآن لموادك ({openDemo.length})
          </h2>
          <div className="mt-4 divide-y divide-slate-100">
            {openDemo.map((ses) => (
              <div key={ses.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-semibold text-slate-900">
                    {ses.subjects?.name} — {ses.title}
                  </p>
                  <p className="text-xs text-slate-400">
                    {ses.session_date} · {ses.is_practical ? "عملي" : "نظري"}
                  </p>
                </div>
                <Badge tone="brand">بانتظار المسح</Badge>
              </div>
            ))}
          </div>
        </Card>
      </AppShell>
    );
  }

  // جلب الجلسات المفتوحة حالياً لمواد الطالب (أعمدة صريحة بدون qr_secret)
  const { data: openSessions } = await supabase
    .from("attendance_sessions")
    .select("id, subject_id, title, session_date, is_practical, section, is_open, subjects(name)")
    .eq("is_open", true)
    .order("opened_at", { ascending: false });

  type OpenSessionRow = {
    id: string;
    subject_id: string;
    title: string;
    session_date: string;
    is_practical: boolean;
    section: string | null;
    subjects: { name: string } | null;
  };

  const active = ((openSessions ?? []) as unknown as OpenSessionRow[]).filter(
    (ses) => !ses.section || ses.section === profile.section,
  );

  const openIds = active.map((x) => x.id);
  const { data: myOpenRecords } =
    openIds.length > 0
      ? await supabase
          .from("attendance_records")
          .select("session_id, status")
          .eq("student_id", profile.id)
          .in("session_id", openIds)
      : { data: [] as { session_id: string; status: string }[] };

  const attendedSet = new Set(
    (myOpenRecords ?? []).filter((r) => r.status === "present").map((r) => r.session_id),
  );

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="تسجيل الحضور"
        subtitle="امسح رمز QR المعروض في القاعة أو أدخل الرمز المتغيّر لتوثيق حضورك"
      />

      <QrCheckin initialSession={s} initialToken={t} />

      <Card className="mt-8">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Radio className="size-5 text-emerald-600" />
          جلسات الحضور المفتوحة الآن لموادك ({active.length})
        </h2>
        {active.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">
            لا توجد جلسات حضور مفتوحة في هذه اللحظة.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {active.map((ses) => (
              <div key={ses.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-semibold text-slate-900">
                    {ses.subjects?.name} — {ses.title}
                  </p>
                  <p className="text-xs text-slate-400">
                    {ses.session_date} · {ses.is_practical ? "عملي" : "نظري"}
                    {ses.section ? ` · شعبة ${ses.section}` : ""}
                  </p>
                </div>
                {attendedSet.has(ses.id) ? (
                  <Badge tone="green">تم تسجيل حضورك ✓</Badge>
                ) : (
                  <Badge tone="brand">بانتظار المسح</Badge>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </AppShell>
  );
}
