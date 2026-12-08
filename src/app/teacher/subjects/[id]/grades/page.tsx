import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { TeacherSubjectNav } from "@/components/teacher-subject-nav";
import {
  demoEnrolledStudents,
  demoGradeItems,
  demoGrades,
  demoSubjects,
} from "@/lib/demo";
import type { Grade, GradeItem } from "@/lib/types";
import { GradesManager, type GradeStudent } from "./grades-manager";

export const metadata: Metadata = { title: "درجات المادة" };

export default async function TeacherSubjectGradesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, profile, isDemo } = await requireUser("teacher");

  if (isDemo) {
    const sub = demoSubjects.find((s) => s.id === id) ?? demoSubjects[0];
    const subItems = demoGradeItems.filter((g) => g.subject_id === sub.id);
    const itemIds = new Set(subItems.map((g) => g.id));
    const subGrades = demoGrades.filter((g) => itemIds.has(g.grade_item_id));

    return (
      <AppShell profile={profile}>
        <TeacherSubjectNav
          subjectId={sub.id}
          subjectName={sub.name}
          stageName="المرحلة الرابعة"
          enrolledCount={demoEnrolledStudents.length}
          active="grades"
        />
        <GradesManager
          subjectId={sub.id}
          subjectName={sub.name}
          students={demoEnrolledStudents}
          gradeItems={subItems}
          grades={subGrades}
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

  type SubjectInfo = {
    id: string;
    name: string;
    stages: { name: string } | null;
  };
  const subject = (link as unknown as { subject: SubjectInfo | null } | null)?.subject;
  if (!subject) notFound();

  const [{ data: enrollments }, { data: gradeItems }] = await Promise.all([
    supabase
      .from("enrollments")
      .select("student:profiles(id, full_name, email, section, university_id, study_type)")
      .eq("subject_id", id),
    supabase
      .from("grade_items")
      .select("id, subject_id, title, category, max_score, published, created_by, created_at")
      .eq("subject_id", id)
      .order("created_at", { ascending: true }),
  ]);

  const students = ((enrollments ?? []) as unknown as { student: GradeStudent | null }[])
    .map((e) => e.student)
    .filter((s): s is GradeStudent => s !== null)
    .sort((a, b) => (a.full_name ?? "").localeCompare(b.full_name ?? "", "ar"));

  const itemIds = (gradeItems ?? []).map((g) => g.id);
  const { data: grades } =
    itemIds.length > 0
      ? await supabase
          .from("grades")
          .select("grade_item_id, student_id, score, note, updated_by, updated_at")
          .in("grade_item_id", itemIds)
      : { data: [] as Grade[] };

  return (
    <AppShell profile={profile}>
      <TeacherSubjectNav
        subjectId={subject.id}
        subjectName={subject.name}
        stageName={subject.stages?.name}
        enrolledCount={students.length}
        active="grades"
      />

      <GradesManager
        subjectId={subject.id}
        subjectName={subject.name}
        students={students}
        gradeItems={(gradeItems ?? []) as GradeItem[]}
        grades={(grades ?? []) as Grade[]}
      />
    </AppShell>
  );
}
