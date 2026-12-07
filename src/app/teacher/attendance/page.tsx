import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, CalendarCheck, QrCode } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { demoSessions, demoSubjects } from "@/lib/demo";

export const metadata: Metadata = { title: "الحضور والغياب" };

export default async function TeacherAttendanceOverview() {
  const { supabase, profile, isDemo } = await requireUser("teacher");

  const [{ data: links }, { data: openSessions }] = isDemo
    ? [
        {
          data: demoSubjects.slice(0, 3).map((s) => ({
            subject: {
              id: s.id,
              name: s.name,
              stage_id: s.stage_id,
              stages: { name: "المرحلة الرابعة" },
              enrollments: [{ count: s.enrolledCount }],
            },
          })),
        },
        {
          data: demoSessions
            .filter((x) => x.is_open)
            .map((x) => ({
              ...x,
              subjects: { name: demoSubjects.find((s) => s.id === x.subject_id)?.name ?? "" },
            })),
        },
      ]
    : await Promise.all([
        supabase
          .from("teacher_subjects")
          .select("subject:subjects(id, name, stage_id, stages(name), enrollments(count))")
          .eq("teacher_id", profile.id),
        supabase
          .from("attendance_sessions")
          .select("id, subject_id, title, session_date, is_practical, section, is_open, subjects(name)")
          .eq("teacher_id", profile.id)
          .eq("is_open", true)
          .order("opened_at", { ascending: false }),
      ]);

  type SubjectRow = {
    subject: {
      id: string;
      name: string;
      stage_id: number;
      stages: { name: string } | null;
      enrollments: { count: number }[];
    } | null;
  };

  const subjects = ((links ?? []) as unknown as SubjectRow[])
    .map((l) => l.subject)
    .filter((s) => s !== null)
    .sort((a, b) => a.stage_id - b.stage_id);

  type OpenRow = {
    id: string;
    subject_id: string;
    title: string;
    session_date: string;
    is_practical: boolean;
    section: string | null;
    subjects: { name: string } | null;
  };
  const active = (openSessions ?? []) as unknown as OpenRow[];

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="الحضور والغياب"
        subtitle="افتح جلسات حضور برمز QR متغيّر كل 15 ثانية أو رصد الغياب يدوياً مع تصدير Excel"
      />

      {active.length > 0 && (
        <Card className="mb-8 border-emerald-200 bg-emerald-50/40">
          <h2 className="flex items-center gap-2 font-bold text-emerald-900">
            <QrCode className="size-5 text-emerald-600" />
            جلسات مفتوحة حالياً ({active.length})
          </h2>
          <div className="mt-3 divide-y divide-emerald-100">
            {active.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <div>
                  <span className="font-semibold text-slate-900">{s.title}</span>
                  <span className="mr-2 text-xs text-slate-500">
                    ({s.subjects?.name}{s.section ? ` · شعبة ${s.section}` : ""})
                  </span>
                </div>
                <Link
                  href={`/teacher/subjects/${s.subject_id}/attendance`}
                  className={buttonClass("primary", "sm")}
                >
                  عرض رمز QR ←
                </Link>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {subjects.map((s) => (
          <Card key={s.id} className="flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-lg font-bold text-slate-900">{s.name}</h3>
                <Badge>{s.stages?.name}</Badge>
              </div>
              <p className="mt-2 text-sm text-slate-500">
                {s.enrollments[0]?.count ?? 0} طالب مسجّل
              </p>
            </div>
            <Link
              href={`/teacher/subjects/${s.id}/attendance`}
              className={buttonClass("primary", "sm", "mt-5 w-full")}
            >
              <CalendarCheck className="size-4" />
              إدارة حضور المادة
              <ArrowLeft className="size-4" />
            </Link>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
