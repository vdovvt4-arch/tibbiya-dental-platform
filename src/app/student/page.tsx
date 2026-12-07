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
import { getAbsenceThresholds, getAbsenceWarning } from "@/lib/absence";
import { accountStatusMeta, doctorBadgeMeta } from "@/lib/college";
import { AppShell } from "@/components/app-shell";
import { StudentSubjectsGrid, type StudentSubjectCardItem } from "@/components/student-subjects-grid";
import { Card, StatCard, Badge } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import {
  demoAnnouncements,
  demoAttendanceRecords,
  demoGradeItems,
  demoLectures,
  demoSessions,
  demoSubjects,
  demoThresholds,
} from "@/lib/demo";
import type { DoctorBadgeType } from "@/lib/types";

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

    return (
      <AppShell profile={profile}>
        <div className="mb-8 overflow-hidden rounded-3xl bg-gradient-to-l from-brand-700 via-brand-600 to-cyan-600 p-6 text-white shadow-xl md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                <Sparkles className="size-3.5" /> المرحلة الرابعة · شعبة A
              </span>
              <h1 className="mt-3 text-2xl font-black sm:text-3xl">
                أهلاً {profile.full_name?.split(" ")[0] ?? ""}، جاهز للمذاكرة اليوم؟ 👋
              </h1>
              <p className="mt-1.5 text-sm text-brand-100">
                لديك {demoSubjects.length} مادة مستقلة (نظري وعملي) و{demoLectures.length} محاضرات جاهزة للمراجعة.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link href="/student/attendance" className={buttonClass("white", "md", "rounded-2xl font-bold")}>
                <QrCode className="size-4" /> تسجيل حضور (QR)
              </Link>
              <Link href="/favorites" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
                <Star className="size-4" /> المفضلة
              </Link>
              <Link href="/student/quizzes" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
                <ClipboardCheck className="size-4" /> بنك الأسئلة
              </Link>
              <Link href="/student/schedule" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
                <CalendarDays className="size-4" /> الجدول
              </Link>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="موادي (نظري + عملي)" value={demoSubjects.length} icon={<BookOpen className="size-6" />} />
          <StatCard label="المحاضرات المتاحة" value={demoLectures.length} icon={<FlaskConical className="size-6" />} />
          <StatCard
            label="غياباتي"
            value={totalAbs}
            icon={<CalendarCheck className="size-6" />}
            hint={`أولي عند ${demoThresholds.first_warning} · نهائي عند ${demoThresholds.final_warning}`}
          />
          <StatCard label="تقييمات الدرجات" value={demoGradeItems.length} icon={<ChartColumn className="size-6" />} />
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
      </AppShell>
    );
  }

  const [
    { data: stage },
    { data: enrollments },
    { data: lectures },
    { data: sessions },
    { data: myRecords },
    { count: publishedGradesCount },
    { data: announcements },
    thresholds,
    { data: favorites },
    { data: doctorNotes },
    { data: doctorTasks },
  ] = await Promise.all([
    supabase.from("stages").select("name").eq("id", profile.stage_id!).single(),
    supabase
      .from("enrollments")
      .select("subject:subjects(id, name, name_en, has_practical, course_type, teacher_subjects(profiles(full_name, academic_title, teacher_status)))")
      .eq("student_id", profile.id),
    supabase.from("lectures").select("id, subject_id").eq("published", true),
    supabase.from("attendance_sessions").select("id, subject_id"),
    supabase.from("attendance_records").select("session_id, status").eq("student_id", profile.id),
    supabase.from("grade_items").select("id", { count: "exact", head: true }).eq("published", true),
    supabase
      .from("announcements")
      .select("id, title, body, stage_id, subject_id, created_at, subjects(name)")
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
  ]);

  type Row = {
    subject: {
      id: string;
      name: string;
      name_en?: string | null;
      has_practical: boolean;
      course_type?: "theory" | "practical";
      teacher_subjects: { profiles: { full_name: string | null; academic_title: string | null; teacher_status: string | null } | null }[];
    } | null;
  };
  const subjects = ((enrollments ?? []) as unknown as Row[])
    .map((e) => e.subject)
    .filter((s) => s !== null);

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
    stage_id: number | null;
    subject_id: string | null;
    created_at: string;
    subjects: { name: string } | null;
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
      <div className="mb-8 overflow-hidden rounded-3xl bg-gradient-to-l from-brand-700 via-brand-600 to-cyan-600 p-6 text-white shadow-xl md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
              <Sparkles className="size-3.5" /> {stage?.name ?? ""}{profile.section ? ` · شعبة ${profile.section}` : ""}
            </span>
            <h1 className="mt-3 text-2xl font-black sm:text-3xl">
              أهلاً {profile.full_name?.split(" ")[0] ?? ""}، جاهز للمذاكرة اليوم؟ 👋
            </h1>
            <p className="mt-1.5 text-sm text-brand-100">
              لديك {subjects.length} مادة مستقلة (نظري وعملي مفصولان) و{(lectures ?? []).length} محاضرات متاحة مجاناً.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/student/attendance" className={buttonClass("white", "md", "rounded-2xl font-bold")}>
              <QrCode className="size-4" /> تسجيل حضور (QR)
            </Link>
            <Link href="/favorites" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
              <Star className="size-4" /> المفضلة ({favSubIds.size})
            </Link>
            <Link href="/student/quizzes" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
              <ClipboardCheck className="size-4" /> بنك الأسئلة
            </Link>
            <Link href="/student/schedule" className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white/15 px-4 text-sm font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25">
              <CalendarDays className="size-4" /> الجدول
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="موادي (نظري + عملي)" value={subjects.length} icon={<BookOpen className="size-6" />} />
        <StatCard label="المحاضرات المتاحة" value={(lectures ?? []).length} icon={<FlaskConical className="size-6" />} />
        <StatCard
          label="غياباتي"
          value={totalAbsences}
          icon={<CalendarCheck className="size-6" />}
          hint={`أولي عند ${thresholds.first_warning} · نهائي عند ${thresholds.final_warning}`}
        />
        <StatCard label="تقييمات الدرجات" value={publishedGradesCount ?? 0} icon={<ChartColumn className="size-6" />} />
      </div>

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
                  <h3 className="font-bold text-slate-900">{a.title}</h3>
                  <Badge tone={a.subjects ? "brand" : "green"}>
                    {a.subjects ? a.subjects.name : "العمادة"}
                  </Badge>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-slate-600">{a.body}</p>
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
    </AppShell>
  );
}
