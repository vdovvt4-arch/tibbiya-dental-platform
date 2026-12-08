import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getAbsenceThresholds } from "@/lib/absence";
import { AppShell } from "@/components/app-shell";
import { TeacherSubjectNav } from "@/components/teacher-subject-nav";
import {
  demoAttendanceRecords,
  demoEnrolledStudents,
  demoSessions,
  demoSubjects,
  demoThresholds,
} from "@/lib/demo";
import type { AttendanceRecord, AttendanceSession } from "@/lib/types";
import { AttendanceManager, type AttendanceStudent } from "./attendance-manager";

export const metadata: Metadata = { title: "حضور وغياب المادة" };

export default async function TeacherSubjectAttendancePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, profile, isDemo } = await requireUser("teacher");

  if (isDemo) {
    const sub = demoSubjects.find((s) => s.id === id) ?? demoSubjects[0];
    const subSessions = demoSessions.filter((s) => s.subject_id === sub.id);
    const sesIds = new Set(subSessions.map((s) => s.id));
    const subRecords = demoAttendanceRecords.filter((r) => sesIds.has(r.session_id));

    return (
      <AppShell profile={profile}>
        <TeacherSubjectNav
          subjectId={sub.id}
          subjectName={sub.name}
          stageName="المرحلة الرابعة"
          courseType={sub.course_type}
          enrolledCount={demoEnrolledStudents.length}
          active="attendance"
        />
        <AttendanceManager
          subjectId={sub.id}
          subjectName={sub.name}
          hasPractical={sub.course_type === "practical" || sub.has_practical}
          courseType={sub.course_type ?? "theory"}
          students={demoEnrolledStudents}
          sessions={subSessions}
          records={subRecords}
          thresholds={demoThresholds}
        />
      </AppShell>
    );
  }

  const { data: link } = await supabase
    .from("teacher_subjects")
    .select("subject:subjects(id, name, has_practical, course_type, stages(name))")
    .eq("teacher_id", profile.id)
    .eq("subject_id", id)
    .maybeSingle();

  type SubjectInfo = {
    id: string;
    name: string;
    has_practical: boolean;
    course_type?: "theory" | "practical";
    stages: { name: string } | null;
  };
  const subject = (link as unknown as { subject: SubjectInfo | null } | null)?.subject;
  if (!subject) notFound();

  // ملاحظة: تحديد أعمدة attendance_sessions صراحة (بدون qr_secret)
  const [{ data: enrollments }, { data: sessions }, thresholds] = await Promise.all([
    supabase
      .from("enrollments")
      .select("student:profiles(id, full_name, email, section, university_id, study_type)")
      .eq("subject_id", id),
    supabase
      .from("attendance_sessions")
      .select("id, subject_id, teacher_id, title, is_practical, section, session_date, is_open, opened_at, closed_at")
      .eq("subject_id", id)
      .order("session_date", { ascending: false })
      .order("opened_at", { ascending: false }),
    getAbsenceThresholds(supabase),
  ]);

  const students = ((enrollments ?? []) as unknown as { student: AttendanceStudent | null }[])
    .map((e) => e.student)
    .filter((s): s is AttendanceStudent => s !== null)
    .sort((a, b) => (a.full_name ?? "").localeCompare(b.full_name ?? "", "ar"));

  const sessionIds = (sessions ?? []).map((s) => s.id);
  const { data: records } =
    sessionIds.length > 0
      ? await supabase
          .from("attendance_records")
          .select("session_id, student_id, status, method, recorded_by, recorded_at")
          .in("session_id", sessionIds)
      : { data: [] as AttendanceRecord[] };

  return (
    <AppShell profile={profile}>
      <TeacherSubjectNav
        subjectId={subject.id}
        subjectName={subject.name}
        stageName={subject.stages?.name}
        courseType={subject.course_type}
        enrolledCount={students.length}
        active="attendance"
      />

      <AttendanceManager
        subjectId={subject.id}
        subjectName={subject.name}
        hasPractical={subject.course_type === "practical" || subject.has_practical}
        courseType={subject.course_type ?? "theory"}
        students={students}
        sessions={(sessions ?? []) as AttendanceSession[]}
        records={(records ?? []) as AttendanceRecord[]}
        thresholds={thresholds}
      />
    </AppShell>
  );
}
