import Link from "next/link";
import type { Metadata } from "next";
import { BookOpen, Lock, Globe, ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Card, Badge } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { demoLectures, demoSubjects } from "@/lib/demo";

export const metadata: Metadata = { title: "إدارة المحاضرات" };

export default async function TeacherLecturesOverview() {
  const { supabase, profile, isDemo } = await requireUser("teacher");

  const [{ data: links }, { data: recentLectures }] = isDemo
    ? [
        {
          data: demoSubjects.slice(0, 3).map((s) => ({
            subject: {
              id: s.id,
              name: s.name,
              stage_id: s.stage_id,
              stages: { name: "المرحلة الرابعة" },
              lectures: [{ count: s.lectureCount }],
            },
          })),
        },
        {
          data: demoLectures.map((l) => ({
            ...l,
            subjects: { name: demoSubjects.find((s) => s.id === l.subject_id)?.name ?? "" },
            lecture_files: [{ count: l.lecture_files.length }],
          })),
        },
      ]
    : await Promise.all([
        supabase
          .from("teacher_subjects")
          .select("subject:subjects(id, name, stage_id, stages(name), lectures(count))")
          .eq("teacher_id", profile.id),
        supabase
          .from("lectures")
          .select("id, subject_id, title, week, is_practical, visibility, published, created_at, subjects(name), lecture_files(count)")
          .eq("teacher_id", profile.id)
          .order("created_at", { ascending: false })
          .limit(15),
      ]);

  type SubjectRow = {
    subject: {
      id: string;
      name: string;
      stage_id: number;
      stages: { name: string } | null;
      lectures: { count: number }[];
    } | null;
  };

  const subjects = ((links ?? []) as unknown as SubjectRow[])
    .map((l) => l.subject)
    .filter((s) => s !== null)
    .sort((a, b) => a.stage_id - b.stage_id);

  type LectureRow = {
    id: string;
    subject_id: string;
    title: string;
    week: number | null;
    is_practical: boolean;
    visibility: "public" | "private";
    published: boolean;
    created_at: string;
    subjects: { name: string } | null;
    lecture_files: { count: number }[];
  };

  const recent = (recentLectures ?? []) as unknown as LectureRow[];

  return (
    <AppShell profile={profile}>
      <PageTitle title="المحاضرات" subtitle="اختر المادة لرفع المحاضرات العامة أو الخاصة وإدارة الملفات" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {subjects.map((s) => (
          <Card key={s.id} className="flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-lg font-bold text-slate-900">{s.name}</h3>
                <Badge>{s.stages?.name}</Badge>
              </div>
              <p className="mt-2 text-sm text-slate-500">
                {s.lectures[0]?.count ?? 0} محاضرة مرفوعة
              </p>
            </div>
            <Link
              href={`/teacher/subjects/${s.id}/lectures`}
              className={buttonClass("primary", "sm", "mt-5 w-full")}
            >
              <BookOpen className="size-4" />
              إدارة محاضرات المادة
              <ArrowLeft className="size-4" />
            </Link>
          </Card>
        ))}
      </div>

      <Card className="mt-10">
        <h2 className="text-lg font-bold text-slate-900">آخر المحاضرات المنشورة</h2>
        {recent.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">لم ترفع أي محاضرات بعد.</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {recent.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/teacher/subjects/${l.subject_id}/lectures`}
                      className="font-semibold text-slate-900 hover:text-brand-600"
                    >
                      {l.title}
                    </Link>
                    <Badge tone="slate">{l.subjects?.name}</Badge>
                    {l.week && <Badge tone="brand">الأسبوع {l.week}</Badge>}
                    <Badge tone={l.is_practical ? "green" : "slate"}>
                      {l.is_practical ? "عملي" : "نظري"}
                    </Badge>
                    {l.visibility === "private" ? (
                      <Badge tone="amber"><Lock className="size-3" /> خاصة</Badge>
                    ) : (
                      <Badge tone="brand"><Globe className="size-3" /> عامة</Badge>
                    )}
                    {!l.published && <Badge tone="red">مسودة</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {l.lecture_files[0]?.count ?? 0} ملف · {new Date(l.created_at).toLocaleDateString("ar-IQ")}
                  </p>
                </div>
                <Link
                  href={`/teacher/subjects/${l.subject_id}/lectures`}
                  className="text-sm font-medium text-brand-600 hover:underline"
                >
                  فتح المادة ←
                </Link>
              </div>
            ))}
          </div>
        )}
      </Card>
    </AppShell>
  );
}
