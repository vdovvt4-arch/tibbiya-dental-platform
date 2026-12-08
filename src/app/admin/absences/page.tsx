import type { Metadata } from "next";
import { CalendarCheck } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card } from "@/components/ui/card";
import { SmartAbsenceUploader } from "@/components/smart-absence-uploader";
import { adminUploadAbsenceListAction } from "./actions";

export const metadata: Metadata = { title: "قوائم الغيابات الذكية — العمادة" };

export default async function AdminAbsencesPage() {
  const { supabase, profile, isDemo } = await requireUser("admin");

  const [{ data: subjects }, { data: recentSessions }] = isDemo
    ? [{ data: [] }, { data: [] }]
    : await Promise.all([
        supabase
          .from("subjects")
          .select("id, name, stage_id, stages(name)")
          .order("stage_id")
          .order("name"),
        supabase
          .from("attendance_sessions")
          .select("id, title, session_date, subjects(name, stage_id)")
          .order("created_at", { ascending: false })
          .limit(12),
      ]);

  const subjectOpts = (subjects ?? []).map((s) => {
    const stObj = Array.isArray(s.stages) ? s.stages[0] : s.stages;
    return {
      id: s.id,
      name: s.name,
      stageLabel: (stObj as { name?: string } | null)?.name ?? `المرحلة ${s.stage_id}`,
    };
  });

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="رفع وتوزيع قوائم الغيابات — العمادة"
        subtitle="ارفع قوائم الغياب الرسمية لأي مرحلة ومادة وسيقوم النظام بمطابقة الطلبة وإرسال الإشعارات والإنذارات تلقائياً"
      />

      <SmartAbsenceUploader
        subjects={subjectOpts}
        onUploadAction={adminUploadAbsenceListAction}
      />

      <Card className="mt-6 space-y-3">
        <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
          <CalendarCheck className="size-5 text-brand-600" />
          أحدث جلسات وقوائم الغياب المسجلة
        </h2>
        {(recentSessions ?? []).length === 0 ? (
          <p className="text-sm text-slate-500">لا توجد جلسات مسجلة بعد.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(recentSessions ?? []).map((sess) => {
              const subObj = Array.isArray(sess.subjects) ? sess.subjects[0] : sess.subjects;
              const subName = (subObj as { name?: string } | null)?.name ?? "مادة";
              return (
                <div key={sess.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white">{sess.title}</span>
                    <span className="mr-2 text-xs text-slate-500">({subName})</span>
                  </div>
                  <Badge tone="slate">{sess.session_date}</Badge>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </AppShell>
  );
}
