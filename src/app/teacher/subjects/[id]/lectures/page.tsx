import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { TeacherSubjectNav } from "@/components/teacher-subject-nav";
import { demoEnrolledStudents, demoLectures, demoSubjects } from "@/lib/demo";
import { LectureManager, type EnrolledStudent, type LectureWithDetails } from "./lecture-manager";

export const metadata: Metadata = { title: "محاضرات المادة" };

export default async function TeacherSubjectLecturesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, profile, isDemo } = await requireUser("teacher");

  if (isDemo) {
    const sub = demoSubjects.find((s) => s.id === id) ?? demoSubjects[0];
    const subLectures = demoLectures.filter((l) => l.subject_id === sub.id);
    return (
      <AppShell profile={profile}>
        <TeacherSubjectNav
          subjectId={sub.id}
          subjectName={sub.name}
          stageName="المرحلة الرابعة"
          courseType={sub.course_type}
          enrolledCount={demoEnrolledStudents.length}
          active="lectures"
        />
        <LectureManager
          subjectId={sub.id}
          hasPractical={sub.course_type === "practical" || sub.has_practical}
          courseType={sub.course_type ?? "theory"}
          students={demoEnrolledStudents}
          lectures={subLectures as unknown as LectureWithDetails[]}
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

  const [{ data: enrollments }, { data: lectures }] = await Promise.all([
    supabase
      .from("enrollments")
      .select("student:profiles(id, full_name, email, section)")
      .eq("subject_id", id),
    supabase
      .from("lectures")
      .select(
        "id, title, description, week, is_practical, visibility, published, created_at, lecture_files(id, lecture_id, storage_path, external_url, file_name, mime_type, size_bytes, created_at), lecture_access(id, lecture_id, student_id, section)",
      )
      .eq("subject_id", id)
      .order("week", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
  ]);

  const students = ((enrollments ?? []) as unknown as { student: EnrolledStudent | null }[])
    .map((e) => e.student)
    .filter((s): s is EnrolledStudent => s !== null)
    .sort((a, b) => (a.full_name ?? "").localeCompare(b.full_name ?? "", "ar"));

  return (
    <AppShell profile={profile}>
      <TeacherSubjectNav
        subjectId={subject.id}
        subjectName={subject.name}
        stageName={subject.stages?.name}
        courseType={subject.course_type}
        enrolledCount={students.length}
        active="lectures"
      />

      <LectureManager
        subjectId={subject.id}
        hasPractical={subject.course_type === "practical" || subject.has_practical}
        courseType={subject.course_type ?? "theory"}
        students={students}
        lectures={(lectures ?? []) as unknown as LectureWithDetails[]}
      />
    </AppShell>
  );
}
