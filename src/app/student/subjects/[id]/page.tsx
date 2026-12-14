import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { ensureStudentStageEnrollments } from "@/lib/supabase/admin";
import { getAbsenceThresholds } from "@/lib/absence";
import { AppShell } from "@/components/app-shell";
import { FavoriteButton } from "@/components/favorite-button";
import { Badge } from "@/components/ui/card";
import type {
  Announcement,
  AttendanceRecord,
  AttendanceSession,
  CourseType,
  DoctorTask,
  DoctorTaskStatus,
  Grade,
  GradeItem,
  SubjectMessage,
  TeacherStudentNote,
} from "@/lib/types";
import {
  demoAnnouncements,
  demoAttendanceRecords,
  demoGradeItems,
  demoGrades,
  demoLectures,
  demoSessions,
  demoSubjects,
  demoThresholds,
} from "@/lib/demo";
import { StudentSubjectClient, type StudentLectureItem } from "./subject-client";

export const metadata: Metadata = { title: "تفاصيل المادة" };

export default async function StudentSubjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, profile, isDemo } = await requireUser("student");

  if (isDemo) {
    const sub = demoSubjects.find((s) => s.id === id) ?? demoSubjects[0];
    const subLectures = demoLectures.filter((l) => l.subject_id === sub.id);
    const subSessions = demoSessions.filter((s) => s.subject_id === sub.id);
    const subSessionIds = new Set(subSessions.map((s) => s.id));
    const subRecords = demoAttendanceRecords.filter((r) => subSessionIds.has(r.session_id));
    const subGradeItems = demoGradeItems.filter((g) => g.subject_id === sub.id);
    const subItemIds = new Set(subGradeItems.map((g) => g.id));
    const subGrades = demoGrades.filter((g) => subItemIds.has(g.grade_item_id));
    const subAnns = demoAnnouncements.filter((a) => a.subject_id === sub.id);

    return (
      <AppShell profile={profile}>
        <div className="mb-6">
          <Link href="/student" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-600">
            <ArrowRight className="size-4" />
            العودة إلى موادي
          </Link>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{sub.name}</h1>
                {sub.name_en && <p dir="ltr" className="text-sm font-medium text-brand-600">{sub.name_en}</p>}
              </div>
              <Badge tone="brand">المرحلة الرابعة</Badge>
              <Badge tone={sub.course_type === "practical" ? "green" : "brand"}>
                {sub.course_type === "practical" ? "عملي / عيادة" : "نظري"}
              </Badge>
            </div>
            <FavoriteButton itemType="subject" itemId={sub.id} initialFavorited={false} label="إضافة للمفضلة" />
          </div>
          <p className="mt-1.5 text-sm text-slate-500">تدريس: {sub.teacherName}</p>
        </div>

        <StudentSubjectClient
          subjectId={sub.id}
          subjectName={sub.name}
          studentId={profile.id}
          teachers={[{ full_name: sub.teacherName, academic_title: null, phone: null, email: null }]}
          lectures={subLectures as unknown as StudentLectureItem[]}
          sessions={subSessions}
          records={subRecords}
          thresholds={demoThresholds}
          gradeItems={subGradeItems}
          grades={subGrades}
          announcements={subAnns}
          messages={[]}
          favoriteLectureIds={[]}
          doctorNotes={[]}
          doctorTasks={[]}
          doctorTaskStatuses={[]}
        />
      </AppShell>
    );
  }

  const [{ data: directSubject }, { data: enrollment }] = await Promise.all([
    supabase
      .from("subjects")
      .select(
        "id, stage_id, name, name_en, has_practical, course_type, stages(name), teacher_subjects(profiles(full_name, academic_title, phone, email, teacher_status))",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("enrollments")
      .select("subject_id")
      .eq("student_id", profile.id)
      .eq("subject_id", id)
      .maybeSingle(),
  ]);

  type SubjectData = {
    id: string;
    stage_id: number;
    name: string;
    name_en?: string | null;
    has_practical: boolean;
    course_type?: CourseType;
    stages: { name: string } | null;
    teacher_subjects: {
      profiles: {
        full_name: string | null;
        academic_title: string | null;
        phone: string | null;
        email: string | null;
        teacher_status: string | null;
      } | null;
    }[];
  };

  const candidate = directSubject as unknown as SubjectData | null;
  const subject =
    candidate && (candidate.stage_id === profile.stage_id || Boolean(enrollment))
      ? candidate
      : null;
  if (!subject) notFound();

  if (!enrollment && candidate?.stage_id === profile.stage_id) {
    await ensureStudentStageEnrollments(profile.id, [{ id: subject.id }], new Set());
  }

  const teachers = subject.teacher_subjects
    .map((t) => t.profiles)
    .filter((t) => t?.teacher_status === "approved");

  // ملاحظة مهمة: لا نستخدم select("*") على attendance_sessions لأن عمود qr_secret محمي
  const [
    { data: lectures },
    { data: sessions },
    thresholds,
    { data: gradeItems },
    { data: announcements },
  ] = await Promise.all([
    supabase
      .from("lectures")
      .select(
        "id, title, description, week, is_practical, visibility, created_at, lecture_files(id, lecture_id, storage_path, external_url, file_name, mime_type, size_bytes, created_at)",
      )
      .eq("subject_id", id)
      .eq("published", true)
      .order("week", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("attendance_sessions")
      .select("id, subject_id, teacher_id, title, is_practical, section, session_date, is_open, opened_at, closed_at")
      .eq("subject_id", id)
      .order("session_date", { ascending: false }),
    getAbsenceThresholds(supabase),
    supabase
      .from("grade_items")
      .select("id, subject_id, title, category, max_score, published, created_by, created_at")
      .eq("subject_id", id)
      .eq("published", true)
      .order("created_at", { ascending: true }),
    supabase
      .from("announcements")
      .select("id, author_id, subject_id, stage_id, title, body, created_at")
      .eq("subject_id", id)
      .order("created_at", { ascending: false }),
  ]);

  const sessionIds = (sessions ?? []).map((s) => s.id);
  const itemIds = (gradeItems ?? []).map((g) => g.id);

  const [{ data: records }, { data: grades }, { data: messages }, { data: favorites }, { data: doctorNotes }, { data: doctorTasks }, { data: doctorTaskStatuses }] = await Promise.all([
    sessionIds.length > 0
      ? supabase
          .from("attendance_records")
          .select("session_id, student_id, status, method, recorded_by, recorded_at")
          .eq("student_id", profile.id)
          .in("session_id", sessionIds)
      : Promise.resolve({ data: [] as AttendanceRecord[] }),
    itemIds.length > 0
      ? supabase
          .from("grades")
          .select("grade_item_id, student_id, score, note, updated_by, updated_at")
          .eq("student_id", profile.id)
          .in("grade_item_id", itemIds)
      : Promise.resolve({ data: [] as Grade[] }),
    supabase
      .from("subject_messages")
      .select("id, subject_id, student_id, sender_id, body, created_at")
      .eq("subject_id", id)
      .eq("student_id", profile.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("favorites")
      .select("item_type, subject_id, lecture_id")
      .eq("user_id", profile.id),
    supabase
      .from("teacher_student_notes")
      .select("id, subject_id, teacher_id, student_id, badge, bonus_points, note, visible_to_student, updated_at")
      .eq("subject_id", id)
      .eq("student_id", profile.id)
      .eq("visible_to_student", true),
    supabase
      .from("doctor_tasks")
      .select("id, subject_id, teacher_id, target_section, target_student_id, title, description, due_date, max_points, created_at")
      .eq("subject_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("doctor_task_statuses")
      .select("task_id, student_id, status, feedback, updated_at")
      .eq("student_id", profile.id),
  ]);

  const favList = favorites ?? [];
  const isSubjectFavorited = favList.some((f) => f.item_type === "subject" && f.subject_id === id);
  const favoriteLectureIds = favList
    .filter((f) => f.item_type === "lecture" && f.lecture_id)
    .map((f) => f.lecture_id as string);
  const isPracticalSubject = subject.course_type === "practical";

  return (
    <AppShell profile={profile}>
      <div className="mb-6 overflow-hidden rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#0d1935] sm:p-6">
        <div className="grid items-center gap-5 md:grid-cols-[1fr_210px]">
          <div>
            <Link href="/student" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-brand-600 dark:text-slate-300">
              <ArrowRight className="size-4" />
              العودة إلى موادي
            </Link>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900 dark:text-white md:text-3xl">{subject.name}</h1>
                  {subject.name_en && <p dir="ltr" className="text-sm font-semibold text-brand-600 dark:text-brand-300">{subject.name_en}</p>}
                </div>
                {subject.stages?.name && <Badge tone="brand">{subject.stages.name}</Badge>}
                <Badge tone={isPracticalSubject ? "green" : "brand"}>
                  {isPracticalSubject ? "عملي / عيادة مستقلة" : "مادة نظري"}
                </Badge>
              </div>
              <FavoriteButton itemType="subject" itemId={subject.id} initialFavorited={isSubjectFavorited} label="إضافة للمفضلة" />
            </div>
            {teachers.length > 0 && (
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-300">
                تدريس: {teachers.map((t) => `${t!.academic_title ?? ""} ${t!.full_name}`.trim()).join("، ")}
              </p>
            )}
          </div>
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200/70 shadow-sm dark:border-slate-700 md:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={isPracticalSubject ? "/images/dental-labs-banner.jpg" : "/images/dental-theory-cover.jpg"}
              alt={subject.name}
              className="h-28 w-full object-cover object-center"
            />
          </div>
        </div>
      </div>

      <StudentSubjectClient
        subjectId={subject.id}
        subjectName={subject.name}
        studentId={profile.id}
        teachers={teachers.map((t) => ({
          full_name: t!.full_name,
          academic_title: t!.academic_title,
          phone: t!.phone ?? null,
          email: t!.email ?? null,
        }))}
        lectures={(lectures ?? []) as unknown as StudentLectureItem[]}
        sessions={(sessions ?? []) as AttendanceSession[]}
        records={(records ?? []) as AttendanceRecord[]}
        thresholds={thresholds}
        gradeItems={(gradeItems ?? []) as GradeItem[]}
        grades={(grades ?? []) as Grade[]}
        announcements={(announcements ?? []) as Announcement[]}
        messages={(messages ?? []) as SubjectMessage[]}
        favoriteLectureIds={favoriteLectureIds}
        doctorNotes={(doctorNotes ?? []) as TeacherStudentNote[]}
        doctorTasks={(doctorTasks ?? []) as DoctorTask[]}
        doctorTaskStatuses={(doctorTaskStatuses ?? []) as DoctorTaskStatus[]}
      />
    </AppShell>
  );
}
