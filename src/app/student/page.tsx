import Link from "next/link";
import type { Metadata } from "next";
import {
  AlertTriangle,
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  ClipboardCheck,
  ClipboardList,
  FlaskConical,
  QrCode,
  Sparkles,
  Star,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { ensureStudentStageEnrollments, touchStudyPresence } from "@/lib/supabase/admin";
import { getAbsenceThresholds, getAbsenceWarning } from "@/lib/absence";
import { accountStatusMeta, doctorBadgeMeta } from "@/lib/college";
import { AppShell } from "@/components/app-shell";
import { LiveAiSearch } from "@/components/live-ai-search";
import { StudentSubjectsGrid, type StudentSubjectCardItem } from "@/components/student-subjects-grid";
import { TimetableBoard } from "@/components/timetable-board";
import { ExamCountdown, type StageExamItem } from "@/components/exam-countdown";
import { Card, StatCard, Badge } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import {
  demoAnnouncements,
  demoAttendanceRecords,
  demoGradeItems,
  demoLectures,
  demoSchedule,
  demoSessions,
  demoSubjects,
  demoThresholds,
} from "@/lib/demo";
import type { CollegeScheduleItem, DoctorBadgeType } from "@/lib/types";

export const metadata: Metadata = { title: "لوحة الطالب" };

export default async function StudentHome() {
  const { supabase, profile, isDemo } = await requireUser("student");

  if (isDemo) {
    const absBySub = new Map<string, number>();
    const sesSub = new Map(demoSessions.map((s) => [s.id, s.subject_id]));
    let totalAbs = 0;
    for (const r of demoAttendanceRecords) {
      if (r.status === "absent") {
        totalAbs++;
        const subId = sesSub.get(r.session_id);
        if (subId) absBySub.set(subId, (absBySub.get(subId) ?? 0) + 1);
      }
    }

    const demoCards: StudentSubjectCardItem[] = demoSubjects.map((s, idx) => {
      const absCount = absBySub.get(s.id) ?? 0;
      const warn = getAbsenceWarning(absCount, demoThresholds);
      return {
        id: s.id,
        name: s.name,
        name_en: s.name_en,
        course_type: s.course_type ?? "theory",
        teachersText: s.teacherName,
        lectureCount: s.lectureCount,
        absentCount: absCount,
        warningLabel: warn.label,
        warningTone: warn.tone,
        isFavorited: idx === 0,
      };
    });

    const demoScheduleRows: CollegeScheduleItem[] = demoSchedule.map((s, i) => ({
      id: `demo-sch-${i}`,
      stage_id: 2,
      subject_id: null,
      subject_name: s.subject,
      course_type: s.type === "عملي" ? "practical" : s.type === "نظري + عملي" ? "both" : "theory",
      section: s.section ?? null,
      day_of_week: s.day,
      time_slot: s.time,
      room: s.room,
      instructor_name: s.teacher || null,
      created_at: new Date().toISOString(),
    }));

    return (
      <AppShell profile={profile}>
        <div className="relative mb-8 overflow-hidden rounded-3xl bg-gradient-to-l from-indigo-700 via-brand-600 to-teal-500 p-6 text-white shadow-xl md:p-8">
          <div className="pointer-events-none absolute -top-20 -left-20 size-72 rounded-full bg-cyan-300/20 blur-3xl" />
          <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_220px]">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur-xs">
                <Sparkles className="size-3.5 text-amber-300" /> المرحلة الرابعة · شعبة A
              </span>
              <h1 className="mt-3 text-2xl font-black sm:text-3xl">
                أهلاً {profile.full_name?.split(" ")[0] ?? ""}، جاهز للمذاكرة اليوم؟ 👋
              </h1>
              <p className="mt-1.5 text-sm text-brand-50">
                لديك {demoSubjects.length} مادة مستقلة (نظري وعملي) و{demoLectures.length} محاضرات جاهزة للمراجعة.
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Link href="/student/attendance" className={buttonClass("white", "md", "rounded-2xl font-bold shadow-md")}>
                  <QrCode className="size-4" /> تسجيل حضور (QR)
                </Link>
                <a href="#my-schedule" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
                  <CalendarDays className="size-4" /> الجدول الأسبوعي
                </a>
                <Link href="/favorites" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
                  <Star className="size-4 text-amber-300" /> المفضلة
                </Link>
                <Link href="/student/quizzes" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
                  <ClipboardCheck className="size-4" /> بنك الأسئلة
                </Link>
              </div>
            </div>
            <div className="hidden overflow-hidden rounded-2xl border border-white/25 bg-white/15 p-1.5 shadow-lg backdrop-blur lg:block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/dental-hero.jpg" alt="" className="h-36 w-full rounded-xl object-cover" />
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard tone="brand" label="موادي (نظري + عملي)" value={demoSubjects.length} icon={<BookOpen className="size-6" />} />
          <StatCard tone="green" label="المحاضرات المتاحة" value={demoLectures.length} icon={<FlaskConical className="size-6" />} />
          <StatCard
            tone="amber"
            label="غياباتي"
            value={totalAbs}
            icon={<CalendarCheck className="size-6" />}
            hint={`أولي عند ${demoThresholds.first_warning} · نهائي عند ${demoThresholds.final_warning}`}
          />
          <StatCard tone="violet" label="تقييمات الدرجات" value={demoGradeItems.length} icon={<ChartColumn className="size-6" />} />
        </div>

        <div className="mt-10">
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-slate-900">
            <Bell className="size-5 text-brand-600" />
            آخر التبليغات والإعلانات
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {demoAnnouncements.map((a) => (
              <Card key={a.id} className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900">{a.title}</h3>
                  <Badge tone={a.subject_name ? "brand" : "green"}>{a.subject_name ?? "العمادة"}</Badge>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-slate-600">{a.body}</p>
              </Card>
            ))}
          </div>
        </div>

        <h2 id="subjects" className="mt-10 mb-4 text-xl font-bold text-slate-900">موادي الدراسية (نظري وعملي مفصولان)</h2>
        <StudentSubjectsGrid items={demoCards} />

        <div id="my-schedule" className="mt-10">
          <TimetableBoard
            items={demoScheduleRows}
            defaultSection={profile.section}
            signedIn
            title="الجدول الأسبوعي الرسمي (2026 - 2027)"
          />
        </div>
      </AppShell>
    );
  }

  type SubjectRow = {
    id: string;
    name: string;
    name_en?: string | null;
    has_practical: boolean;
    course_type?: "theory" | "practical";
    teacher_subjects: { profiles: { full_name: string | null; academic_title: string | null; teacher_status: string | null } | null }[];
  };

  const [{ data: stageSubjects }, { data: myEnrollments }] = await Promise.all([
    supabase
      .from("subjects")
      .select("id, name, name_en, has_practical, course_type, teacher_subjects(profiles(full_name, academic_title, teacher_status))")
      .eq("stage_id", profile.stage_id!)
      .order("course_type", { ascending: false })
      .order("name"),
    supabase.from("enrollments").select("subject_id").eq("student_id", profile.id),
  ]);

  const subjects = ((stageSubjects ?? []) as unknown as SubjectRow[]);
  const enrolledSet = new Set((myEnrollments ?? []).map((e) => e.subject_id));
  await ensureStudentStageEnrollments(profile.id, subjects, enrolledSet);

  const [
    _presence,
    { data: stage },
    { data: stageScheduleRows },
    { data: lectures },
    { data: sessions },
    { data: myRecords },
    { count: publishedGradesCount },
    { data: announcements },
    thresholds,
    { data: favorites },
    { data: doctorNotes },
    { data: doctorTasks },
    { data: stageExamRows },
  ] = await Promise.all([
    touchStudyPresence(profile.id),
    supabase.from("stages").select("name").eq("id", profile.stage_id!).single(),
    supabase
      .from("college_schedules")
      .select(
        "id, stage_id, subject_id, subject_name, course_type, section, day_of_week, time_slot, room, instructor_name, created_at",
      )
      .eq("stage_id", profile.stage_id ?? 2)
      .order("time_slot", { ascending: true }),
    supabase.from("lectures").select("id, subject_id").eq("published", true),
    supabase.from("attendance_sessions").select("id, subject_id"),
    supabase.from("attendance_records").select("session_id, status").eq("student_id", profile.id),
    supabase.from("grade_items").select("id", { count: "exact", head: true }).eq("published", true),
    supabase
      .from("announcements")
      .select("id, title, body, image_url, stage_id, subject_id, created_at, subjects(name), profiles:author_id(role, is_stage_rep)")
      .order("created_at", { ascending: false })
      .limit(10),
    getAbsenceThresholds(supabase),
    supabase
      .from("favorites")
      .select("subject_id")
      .eq("user_id", profile.id)
      .eq("item_type", "subject"),
    supabase
      .from("teacher_student_notes")
      .select("id, subject_id, badge, bonus_points, note, updated_at, subjects(name)")
      .eq("student_id", profile.id)
      .eq("visible_to_student", true)
      .order("updated_at", { ascending: false })
      .limit(6),
    supabase
      .from("doctor_tasks")
      .select("id, subject_id, title, due_date, subjects(name)")
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("stage_exams")
      .select("id, stage_id, subject_name, title, exam_type, exam_at, location, notes")
      .eq("stage_id", profile.stage_id ?? 2)
      .gte("exam_at", new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString())
      .order("exam_at", { ascending: true })
      .limit(6),
  ]);

  const stageSchedule = (stageScheduleRows ?? []) as CollegeScheduleItem[];
  const upcomingExams = (stageExamRows ?? []) as StageExamItem[];

  const favSubIds = new Set((favorites ?? []).map((f) => f.subject_id).filter(Boolean));
  const lectureCountBySubject = new Map<string, number>();
  for (const l of lectures ?? []) {
    lectureCountBySubject.set(l.subject_id, (lectureCountBySubject.get(l.subject_id) ?? 0) + 1);
  }

  const sessionSubject = new Map((sessions ?? []).map((s) => [s.id, s.subject_id]));
  const absentBySubject = new Map<string, number>();
  let totalAbsences = 0;
  for (const r of myRecords ?? []) {
    if (r.status === "absent") {
      totalAbsences++;
      const subId = sessionSubject.get(r.session_id);
      if (subId) absentBySubject.set(subId, (absentBySubject.get(subId) ?? 0) + 1);
    }
  }

  const subjectCards: StudentSubjectCardItem[] = subjects.map((s) => {
    const teachers = s.teacher_subjects
      .map((t) => t.profiles)
      .filter((t) => t?.teacher_status === "approved");
    const absCount = absentBySubject.get(s.id) ?? 0;
    const warn = getAbsenceWarning(absCount, thresholds);
    return {
      id: s.id,
      name: s.name,
      name_en: s.name_en,
      course_type: s.course_type ?? "theory",
      teachersText: teachers.length
        ? teachers.map((t) => `${t!.academic_title ?? ""} ${t!.full_name}`.trim()).join("، ")
        : "لم يُعيَّن دكتور بعد",
      lectureCount: lectureCountBySubject.get(s.id) ?? 0,
      absentCount: absCount,
      warningLabel: warn.label,
      warningTone: warn.tone,
      isFavorited: favSubIds.has(s.id),
    };
  });

  type AnnRow = {
    id: string;
    title: string;
    body: string;
    image_url?: string | null;
    stage_id: number | null;
    subject_id: string | null;
    created_at: string;
    subjects: { name: string } | null;
    profiles?: { role: string | null; is_stage_rep?: boolean | null } | null;
  };
  const visibleAnnouncements = ((announcements ?? []) as unknown as AnnRow[])
    .filter((a) => !a.stage_id || a.stage_id === profile.stage_id)
    .slice(0, 4);

  type NoteRow = {
    id: string;
    subject_id: string;
    badge: DoctorBadgeType | null;
    bonus_points: number;
    note: string | null;
    subjects: { name: string } | null;
  };
  const notesList = (doctorNotes ?? []) as unknown as NoteRow[];

  type TaskRow = {
    id: string;
    subject_id: string;
    title: string;
    due_date: string | null;
    subjects: { name: string } | null;
  };
  const tasksList = (doctorTasks ?? []) as unknown as TaskRow[];

  const accStatus = profile.account_status && profile.account_status !== "active"
    ? accountStatusMeta[profile.account_status]
    : null;

  return (
    <AppShell profile={profile}>
      {/* تنبيه شبه إجباري لإضافة رقم هاتف الطالب في الإعدادات */}
      {!profile.phone?.trim() && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 p-4 text-sm text-rose-950 shadow-xs dark:border-rose-500/30 dark:bg-rose-950/30 dark:text-rose-100">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div>
              <p className="font-extrabold">خطوة مطلوبة لتوثيق حسابك: أضف رقم هاتفك في الإعدادات</p>
              <p className="mt-0.5 text-xs text-rose-800/90 dark:text-rose-200/80">
                رقم الهاتف مطلوب للتواصل الأكاديمي وتنبيهات الغياب وحماية حساب الطالب.
              </p>
            </div>
          </div>
          <Link
            href="/settings?require_phone=1#phone"
            className={buttonClass("primary", "sm", "rounded-xl bg-rose-600 hover:bg-rose-700")}
          >
            إضافة رقم الهاتف الآن ←
          </Link>
        </div>
      )}

      {/* تنبيه الحالة الأكاديمية من العمادة إذا وجد */}
      {(accStatus || profile.dean_note) && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
            <div>
              {accStatus && <p className="font-bold">تنبيه من العمادة — الحالة الأكاديمية: {accStatus.label}</p>}
              {profile.dean_note && <p className="mt-0.5 text-xs">{profile.dean_note}</p>}
            </div>
          </div>
          <Link href="/student/absences" className="text-xs font-bold text-amber-800 underline">
            مراجعة سجل الغيابات ←
          </Link>
        </div>
      )}

      {/* بطاقة الترحيب بأسلوب أبواب */}
      <div className="relative mb-8 overflow-hidden rounded-3xl bg-gradient-to-l from-indigo-700 via-brand-600 to-teal-500 p-6 text-white shadow-xl md:p-8">
        <div className="pointer-events-none absolute -top-20 -left-20 size-72 rounded-full bg-cyan-300/20 blur-3xl" />
        <div className="relative grid items-center gap-6 lg:grid-cols-[1fr_230px]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur-xs">
              <Sparkles className="size-3.5 text-amber-300" /> {stage?.name ?? ""}{profile.section ? ` · شعبة ${profile.section}` : ""}
            </span>
            <h1 className="mt-3 text-2xl font-black sm:text-3xl">
              أهلاً {profile.full_name?.split(" ")[0] ?? ""}، جاهز للمذاكرة اليوم؟ 👋
            </h1>
            <p className="mt-1.5 text-sm text-brand-50">
              لديك {subjects.length} مادة مستقلة (نظري وعملي مفصولان) و{(lectures ?? []).length} محاضرة وملف جاهز مجاناً.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href="/student/attendance" className={buttonClass("white", "md", "rounded-2xl font-bold shadow-md")}>
                <QrCode className="size-4" /> تسجيل حضور (QR)
              </Link>
              {stageSchedule.length > 0 ? (
                <a href="#my-schedule" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
                  <CalendarDays className="size-4 text-cyan-200" /> الجدول الأسبوعي ({stageSchedule.length})
                </a>
              ) : (
                <Link href="/student/schedule" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
                  <CalendarDays className="size-4" /> الجدول
                </Link>
              )}
              <Link href="/favorites" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
                <Star className="size-4 text-amber-300" /> المفضلة ({favSubIds.size})
              </Link>
              <Link href="/student/quizzes" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
                <ClipboardCheck className="size-4" /> بنك الأسئلة
              </Link>
            </div>
          </div>
          <div className="hidden overflow-hidden rounded-2xl border border-white/25 bg-white/15 p-1.5 shadow-lg backdrop-blur lg:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/dental-hero.jpg" alt="" className="h-36 w-full rounded-xl object-cover" />
          </div>
        </div>
      </div>

      <div className="mb-6">
        <LiveAiSearch variant="inline" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard tone="brand" label="موادي (نظري + عملي)" value={subjects.length} icon={<BookOpen className="size-6" />} />
        <StatCard tone="green" label="المحاضرات والملفات المتاحة" value={(lectures ?? []).length} icon={<FlaskConical className="size-6" />} />
        <StatCard
          tone="amber"
          label="غياباتي"
          value={totalAbsences}
          icon={<CalendarCheck className="size-6" />}
          hint={`أولي عند ${thresholds.first_warning} · نهائي عند ${thresholds.final_warning}`}
        />
        <StatCard tone="violet" label="تقييمات الدرجات" value={publishedGradesCount ?? 0} icon={<ChartColumn className="size-6" />} />
      </div>

      <ExamCountdown exams={upcomingExams} />

      {/* تخصيصات وتكليفات الأساتذة إن وجدت */}
      {(notesList.length > 0 || tasksList.length > 0) && (
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {notesList.length > 0 && (
            <Card className="space-y-3 border-brand-200 bg-gradient-to-b from-brand-50/40 to-white">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Award className="size-5 text-brand-600" />
                أوسمة وملاحظات الأساتذة لك
              </h2>
              <div className="space-y-2.5">
                {notesList.map((n) => (
                  <Link
                    key={n.id}
                    href={`/student/subjects/${n.subject_id}`}
                    className="block rounded-2xl border border-slate-100 bg-white p-3.5 transition hover:border-brand-300"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{n.subjects?.name}</span>
                      <div className="flex gap-1.5">
                        {n.badge && doctorBadgeMeta[n.badge] && (
                          <Badge tone={doctorBadgeMeta[n.badge].tone}>{doctorBadgeMeta[n.badge].label}</Badge>
                        )}
                        {Number(n.bonus_points) > 0 && (
                          <Badge tone="green">+{n.bonus_points} بونص</Badge>
                        )}
                      </div>
                    </div>
                    {n.note && <p className="mt-1.5 text-xs text-slate-600">{n.note}</p>}
                  </Link>
                ))}
              </div>
            </Card>
          )}

          {tasksList.length > 0 && (
            <Card className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <ClipboardList className="size-5 text-emerald-600" />
                التكليفات والمهام السريرية المطلوبة
              </h2>
              <div className="space-y-2.5">
                {tasksList.map((tk) => (
                  <Link
                    key={tk.id}
                    href={`/student/subjects/${tk.subject_id}`}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 transition hover:border-brand-300"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">{tk.title}</p>
                      <p className="text-xs text-slate-500">{tk.subjects?.name}</p>
                    </div>
                    {tk.due_date && (
                      <Badge tone="amber">الموعد: {new Date(tk.due_date).toLocaleDateString("ar-IQ")}</Badge>
                    )}
                  </Link>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {visibleAnnouncements.length > 0 && (
        <div className="mt-10">
          <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-slate-900">
            <Bell className="size-5 text-brand-600" />
            آخر التبليغات والإعلانات
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {visibleAnnouncements.map((a) => (
              <Card key={a.id} className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-900 dark:text-white">{a.title}</h3>
                  <Badge tone={a.subjects ? "brand" : a.profiles?.is_stage_rep ? "amber" : "green"}>
                    {a.subjects ? a.subjects.name : a.profiles?.is_stage_rep ? "ممثل المرحلة" : "العمادة"}
                  </Badge>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">{a.body}</p>
                {a.image_url && (
                  <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={a.image_url} alt={a.title} className="max-h-56 w-full object-cover" />
                  </div>
                )}
                <p className="mt-2 text-xs text-slate-400">
                  {new Date(a.created_at).toLocaleDateString("ar-IQ")}
                </p>
              </Card>
            ))}
          </div>
        </div>
      )}

      <h2 id="subjects" className="mt-10 mb-4 text-xl font-bold text-slate-900">
        موادي الدراسية (النظري والعملي مفصولان)
      </h2>
      {subjects.length === 0 ? (
        <Card className="text-center text-slate-500">لا توجد مواد لمرحلتك بعد.</Card>
      ) : (
        <StudentSubjectsGrid items={subjectCards} />
      )}

      {stageSchedule.length > 0 && (
        <div id="my-schedule" className="mt-12">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
              <CalendarDays className="size-5 text-brand-600 dark:text-brand-300" />
              الجدول الأسبوعي الرسمي ({stage?.name ?? `المرحلة ${profile.stage_id ?? 2}`})
            </h2>
            <Link href="/student/schedule" className="text-xs font-bold text-brand-600 hover:underline dark:text-brand-300">
              فتح الجدول في صفحة مستقلة ←
            </Link>
          </div>
          <TimetableBoard
            items={stageSchedule}
            defaultSection={profile.section}
            signedIn
            title={`الجدول الأسبوعي الرسمي ${stage?.name ?? ""} (2026 - 2027)`}
          />
        </div>
      )}
    </AppShell>
  );
}
