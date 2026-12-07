import Link from "next/link";
import type { Metadata } from "next";
import { Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card } from "@/components/ui/card";
import { demoEnrolledStudents, demoSubjects } from "@/lib/demo";
import type { DoctorTask, DoctorTaskStatus, TeacherStudentNote } from "@/lib/types";
import { DoctorStudentsClient, type TeacherStudentEntry } from "./doctor-students-client";

export const metadata: Metadata = { title: "تخصيصات الدكتور على الطلاب" };

export default async function TeacherStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>;
}) {
  const { subject: requestedSubjectId } = await searchParams;
  const { supabase, profile, isDemo } = await requireUser("teacher");

  type SubRow = {
    id: string;
    name: string;
    stage_id: number;
    course_type?: "theory" | "practical";
    stages: { name: string } | null;
  };

  let subjects: SubRow[] = [];
  if (isDemo) {
    subjects = demoSubjects.slice(0, 3).map((s) => ({
      id: s.id,
      name: s.name,
      stage_id: s.stage_id,
      course_type: s.course_type ?? "theory",
      stages: { name: "المرحلة الرابعة" },
    }));
  } else {
    const { data: links } = await supabase
      .from("teacher_subjects")
      .select("subject:subjects(id, name, stage_id, course_type, stages(name))")
      .eq("teacher_id", profile.id);
    subjects = ((links ?? []) as unknown as { subject: SubRow | null }[])
      .map((l) => l.subject)
      .filter((s): s is SubRow => s !== null)
      .sort((a, b) => a.stage_id - b.stage_id);
  }

  const activeSubject =
    subjects.find((s) => s.id === requestedSubjectId) ?? subjects[0] ?? null;

  if (!activeSubject) {
    return (
      <AppShell profile={profile}>
        <PageTitle title="تخصيصات الدكتور على الطلاب" />
        <Card className="py-12 text-center text-slate-500">
          <Users className="mx-auto mb-3 size-10 text-slate-300" />
          لا توجد مواد مسندة لك حالياً.
        </Card>
      </AppShell>
    );
  }

  let studentEntries: TeacherStudentEntry[] = [];
  let notes: TeacherStudentNote[] = [];
  let tasks: DoctorTask[] = [];
  let taskStatuses: DoctorTaskStatus[] = [];

  if (isDemo) {
    studentEntries = demoEnrolledStudents.map((s) => ({ ...s, absentSessions: [] }));
  } else {
    const [{ data: enrollments }, { data: sessions }, { data: noteRows }, { data: taskRows }] = await Promise.all([
      supabase
        .from("enrollments")
        .select("student:profiles(id, full_name, email, section)")
        .eq("subject_id", activeSubject.id),
      supabase
        .from("attendance_sessions")
        .select("id, title, session_date")
        .eq("subject_id", activeSubject.id)
        .order("session_date", { ascending: false }),
      supabase
        .from("teacher_student_notes")
        .select("id, subject_id, teacher_id, student_id, badge, bonus_points, note, visible_to_student, updated_at")
        .eq("subject_id", activeSubject.id)
        .eq("teacher_id", profile.id),
      supabase
        .from("doctor_tasks")
        .select("id, subject_id, teacher_id, target_section, target_student_id, title, description, due_date, max_points, created_at")
        .eq("subject_id", activeSubject.id)
        .order("created_at", { ascending: false }),
    ]);

    const sesList = sessions ?? [];
    const sesMap = new Map(sesList.map((s) => [s.id, s]));
    const sesIds = sesList.map((s) => s.id);
    const taskIds = (taskRows ?? []).map((t) => t.id);

    const [{ data: absentRows }, { data: statusRows }] = await Promise.all([
      sesIds.length > 0
        ? supabase
            .from("attendance_records")
            .select("session_id, student_id")
            .eq("status", "absent")
            .in("session_id", sesIds)
        : Promise.resolve({ data: [] as { session_id: string; student_id: string }[] }),
      taskIds.length > 0
        ? supabase
            .from("doctor_task_statuses")
            .select("task_id, student_id, status, feedback, updated_at")
            .in("task_id", taskIds)
        : Promise.resolve({ data: [] as DoctorTaskStatus[] }),
    ]);

    const absByStudent = new Map<string, { id: string; title: string; session_date: string }[]>();
    for (const ar of absentRows ?? []) {
      const ses = sesMap.get(ar.session_id);
      if (ses) {
        (absByStudent.get(ar.student_id) ?? (() => {
          const arr: { id: string; title: string; session_date: string }[] = [];
          absByStudent.set(ar.student_id, arr);
          return arr;
        })()).push(ses);
      }
    }

    type RawStu = { id: string; full_name: string | null; email: string | null; section: string | null };
    studentEntries = ((enrollments ?? []) as unknown as { student: RawStu | null }[])
      .map((e) => e.student)
      .filter((s): s is RawStu => s !== null)
      .map((s) => ({
        ...s,
        absentSessions: absByStudent.get(s.id) ?? [],
      }))
      .sort((a, b) => (a.full_name ?? "").localeCompare(b.full_name ?? "", "ar"));

    notes = (noteRows ?? []) as TeacherStudentNote[];
    tasks = (taskRows ?? []) as DoctorTask[];
    taskStatuses = (statusRows ?? []) as DoctorTaskStatus[];
  }

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="تخصيصات الدكتور على الطلاب"
        subtitle="إدارة الأوسمة، نقاط البونص، الملاحظات الفردية، إعفاء الغيابات، والتكليفات السريرية لطلابك"
      />

      {/* اختيار المادة (نظري أو عملي) */}
      <div className="mb-6 flex flex-wrap gap-2">
        {subjects.map((sub) => {
          const active = sub.id === activeSubject.id;
          const isPrac = sub.course_type === "practical";
          return (
            <Link
              key={sub.id}
              href={`/teacher/students?subject=${sub.id}`}
              className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-xs font-bold transition ${
                active
                  ? "border-brand-600 bg-brand-600 text-white shadow-soft"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <span>{sub.name}</span>
              <Badge tone={isPrac ? "green" : "brand"}>{isPrac ? "عملي" : "نظري"}</Badge>
            </Link>
          );
        })}
      </div>

      <DoctorStudentsClient
        subjectId={activeSubject.id}
        students={studentEntries}
        notes={notes}
        tasks={tasks}
        taskStatuses={taskStatuses}
      />
    </AppShell>
  );
}
