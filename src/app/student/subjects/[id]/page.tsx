import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getAbsenceThresholds } from "@/lib/absence";
import { AppShell } from "@/components/app-shell";
import { Badge } from "@/components/ui/card";
import type {
  Announcement,
  AttendanceRecord,
  AttendanceSession,
  Grade,
  GradeItem,
  SubjectMessage,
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
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{sub.name}</h1>
            <Badge tone="brand">المرحلة الرابعة</Badge>
            {sub.has_practical && <Badge tone="green">نظري + عملي</Badge>}
          </div>
          <p className="mt-1.5 text-sm text-slate-500">تدريس: {sub.teacherName}</p>
        </div>

        <StudentSubjectClient
          subjectId={sub.id}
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
        />
      </AppShell>
    );
  }

  const { data: enrollment } = await supabase
    .from("enrollments")
    .select(
      "subject:subjects(id, name, name_en, has_practical, stages(name), teacher_subjects(profiles(full_name, academic_title, phone, email, teacher_status)))",
    )
    .eq("student_id", profile.id)
    .eq("subject_id", id)
    .maybeSingle();

  type SubjectData = {
    id: string;
    name: string;
    name_en?: string | null;
    has_practical: boolean;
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

  const subject = (enrollment as unknown as { subject: SubjectData | null } | null)?.subject;
  if (!subject) notFound();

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

  const [{ data: records }, { data: grades }, { data: messages }] = await Promise.all([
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
  ]);

  return (
    <AppShell profile={profile}>
      <div className="mb-6">
        <Link href="/student" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-600">
          <ArrowRight className="size-4" />
          العودة إلى موادي
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 md:text-3xl">{subject.name}</h1>
            {subject.name_en && <p dir="ltr" className="text-sm font-medium text-brand-600">{subject.name_en}</p>}
          </div>
          {subject.stages?.name && <Badge tone="brand">{subject.stages.name}</Badge>}
          {subject.has_practical && <Badge tone="green">نظري + عملي</Badge>}
        </div>
        {teachers.length > 0 && (
          <p className="mt-1.5 text-sm text-slate-500">
            تدريس: {teachers.map((t) => `${t!.academic_title ?? ""} ${t!.full_name}`.trim()).join("، ")}
          </p>
        )}
      </div>

      <StudentSubjectClient
        subjectId={subject.id}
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
      />
    </AppShell>
  );
}
