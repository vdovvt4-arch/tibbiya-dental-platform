import Link from "next/link";
import type { Metadata } from "next";
import { AlertTriangle, CalendarCheck, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getAbsenceThresholds, getAbsenceWarning } from "@/lib/absence";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card, StatCard } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  demoAttendanceRecords,
  demoSessions,
  demoSubjects,
  demoThresholds,
} from "@/lib/demo";
import type { AttendanceRecord, AttendanceSession } from "@/lib/types";

export const metadata: Metadata = { title: "غياباتي" };

const statusLabel = {
  present: { text: "حاضر", tone: "green" as const },
  absent: { text: "غائب", tone: "red" as const },
  excused: { text: "مجاز", tone: "amber" as const },
  late: { text: "متأخر", tone: "amber" as const },
};

export default async function StudentAbsencesPage() {
  const { supabase, profile, isDemo } = await requireUser("student");

  const [{ data: enrollments }, { data: records }, thresholds] = isDemo
    ? [
        { data: demoSubjects.map((s) => ({ subject: { id: s.id, name: s.name, has_practical: s.has_practical, course_type: s.course_type ?? "theory" } })) },
        { data: demoAttendanceRecords },
        demoThresholds,
      ]
    : await Promise.all([
        supabase
          .from("enrollments")
          .select("subject:subjects(id, name, has_practical, course_type)")
          .eq("student_id", profile.id),
        supabase
          .from("attendance_records")
          .select("session_id, student_id, status, method, recorded_by, recorded_at")
          .eq("student_id", profile.id)
          .limit(500),
        getAbsenceThresholds(supabase),
      ]);

  type SubjectRow = { subject: { id: string; name: string; has_practical: boolean; course_type?: "theory" | "practical" } | null };
  const subjects = ((enrollments ?? []) as unknown as SubjectRow[])
    .map((e) => e.subject)
    .filter((s): s is { id: string; name: string; has_practical: boolean; course_type?: "theory" | "practical" } => s !== null);

  const subjectIds = subjects.map((s) => s.id);
  const { data: sessions } = isDemo
    ? { data: demoSessions }
    : subjectIds.length > 0
      ? await supabase
          .from("attendance_sessions")
          .select("id, subject_id, teacher_id, title, is_practical, section, session_date, is_open, opened_at, closed_at")
          .in("subject_id", subjectIds)
          .order("session_date", { ascending: false })
          .limit(200)
      : { data: [] as AttendanceSession[] };

  const allSessions = (sessions ?? []) as AttendanceSession[];
  const allRecords = (records ?? []) as AttendanceRecord[];
  const recordBySession = new Map(allRecords.map((r) => [r.session_id, r]));

  const subjectCards = subjects.map((sub) => {
    const subSessions = allSessions.filter((s) => s.subject_id === sub.id);
    let absent = 0;
    let present = 0;
    let excused = 0;
    for (const s of subSessions) {
      const r = recordBySession.get(s.id);
      if (!r) continue;
      if (r.status === "absent") absent++;
      else if (r.status === "excused") excused++;
      else present++;
    }
    return {
      ...sub,
      sessions: subSessions,
      absent,
      present,
      excused,
      warning: getAbsenceWarning(absent, thresholds),
    };
  });

  const totalAbsences = subjectCards.reduce((sum, s) => sum + s.absent, 0);
  const warningsCount = subjectCards.filter((s) => s.warning.level !== "none").length;

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="سجل الحضور والغيابات"
        subtitle={`الإنذار الأولي عند ${thresholds.first_warning} غيابات · الإنذار النهائي عند ${thresholds.final_warning} غيابات في المادة الواحدة`}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="إجمالي الغيابات" value={totalAbsences} icon={<CalendarCheck className="size-6" />} />
        <StatCard
          label="مواد عليها إنذار"
          value={warningsCount}
          icon={<AlertTriangle className="size-6" />}
          hint={warningsCount === 0 ? "وضعك سليم في جميع المواد" : "يرجى الانتباه للمواد الموضحة أدناه"}
        />
        <StatCard
          label="الحد النهائي لكل مادة"
          value={`${thresholds.final_warning} غيابات`}
          icon={<ShieldCheck className="size-6" />}
          hint={`إنذار أولي عند ${thresholds.first_warning}`}
        />
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {subjectCards.map((sub) => {
          const pct = Math.min(100, Math.round((sub.absent / thresholds.final_warning) * 100));
          return (
            <Card
              key={sub.id}
              className={cn(
                "space-y-4",
                sub.warning.level === "final" && "border-red-300 ring-2 ring-red-100",
                sub.warning.level === "first" && "border-amber-300 ring-2 ring-amber-100",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/student/subjects/${sub.id}`}
                      className="text-lg font-bold text-slate-900 hover:text-brand-600"
                    >
                      {sub.name}
                    </Link>
                    <Badge tone={sub.course_type === "practical" ? "green" : "brand"}>
                      {sub.course_type === "practical" ? "عملي" : "نظري"}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    حضور: {sub.present} · غياب: {sub.absent} · إجازات: {sub.excused}
                  </p>
                </div>
                {sub.warning.label ? (
                  <Badge tone={sub.warning.tone}>{sub.warning.label}</Badge>
                ) : (
                  <Badge tone="green">سليم</Badge>
                )}
              </div>

              {/* شريط تقدم الغياب نحو الإنذار النهائي */}
              <div>
                <div className="mb-1 flex justify-between text-xs text-slate-500">
                  <span>عدد الغيابات: {sub.absent}</span>
                  <span>الحد النهائي: {thresholds.final_warning}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      sub.warning.level === "final"
                        ? "bg-red-600"
                        : sub.warning.level === "first"
                          ? "bg-amber-500"
                          : "bg-brand-600",
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              {sub.sessions.length > 0 && (
                <details className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-sm">
                  <summary className="cursor-pointer font-medium text-slate-700">
                    عرض تفاصيل الجلسات ({sub.sessions.length})
                  </summary>
                  <div className="mt-3 divide-y divide-slate-200/60">
                    {sub.sessions.map((ses) => {
                      const rec = recordBySession.get(ses.id);
                      return (
                        <div key={ses.id} className="flex items-center justify-between py-2 text-xs">
                          <span>
                            {ses.title} ({ses.session_date})
                          </span>
                          {rec ? (
                            <Badge tone={statusLabel[rec.status].tone}>{statusLabel[rec.status].text}</Badge>
                          ) : (
                            <Badge tone="slate">غير مسجّل</Badge>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </details>
              )}
            </Card>
          );
        })}
      </div>
    </AppShell>
  );
}
