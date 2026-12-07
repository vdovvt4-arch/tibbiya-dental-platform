import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { TeacherSubjectNav } from "@/components/teacher-subject-nav";
import { demoEnrolledStudents, demoSubjects } from "@/lib/demo";
import type { SubjectMessage } from "@/lib/types";
import { TeacherMessagesClient, type ThreadStudent } from "./messages-client";

export const metadata: Metadata = { title: "رسائل الطلاب" };

export default async function TeacherSubjectMessagesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, profile, isDemo } = await requireUser("teacher");

  if (isDemo) {
    const sub = demoSubjects.find((s) => s.id === id) ?? demoSubjects[0];
    return (
      <AppShell profile={profile}>
        <TeacherSubjectNav
          subjectId={sub.id}
          subjectName={sub.name}
          stageName="المرحلة الرابعة"
          enrolledCount={demoEnrolledStudents.length}
          active="messages"
        />
        <TeacherMessagesClient
          subjectId={sub.id}
          teacherId={profile.id}
          students={demoEnrolledStudents}
          messages={[]}
        />
      </AppShell>
    );
  }

  const { data: link } = await supabase
    .from("teacher_subjects")
    .select("subject:subjects(id, name, stages(name))")
    .eq("teacher_id", profile.id)
    .eq("subject_id", id)
    .maybeSingle();

  type SubjectInfo = { id: string; name: string; stages: { name: string } | null };
  const subject = (link as unknown as { subject: SubjectInfo | null } | null)?.subject;
  if (!subject) notFound();

  const [{ data: enrollments }, { data: messages }] = await Promise.all([
    supabase
      .from("enrollments")
      .select("student:profiles(id, full_name, email, section)")
      .eq("subject_id", id),
    supabase
      .from("subject_messages")
      .select("id, subject_id, student_id, sender_id, body, created_at")
      .eq("subject_id", id)
      .order("created_at", { ascending: true }),
  ]);

  const students = ((enrollments ?? []) as unknown as { student: ThreadStudent | null }[])
    .map((e) => e.student)
    .filter((s): s is ThreadStudent => s !== null);

  return (
    <AppShell profile={profile}>
      <TeacherSubjectNav
        subjectId={subject.id}
        subjectName={subject.name}
        stageName={subject.stages?.name}
        enrolledCount={students.length}
        active="messages"
      />

      <TeacherMessagesClient
        subjectId={subject.id}
        teacherId={profile.id}
        students={students}
        messages={(messages ?? []) as SubjectMessage[]}
      />
    </AppShell>
  );
}
