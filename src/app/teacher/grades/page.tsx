import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, ChartColumn } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { demoGradeItems, demoSubjects } from "@/lib/demo";

export const metadata: Metadata = { title: "إدارة الدرجات" };

export default async function TeacherGradesOverview() {
  const { supabase, profile, isDemo } = await requireUser("teacher");

  const { data: links } = isDemo
    ? {
        data: demoSubjects.slice(0, 3).map((s) => ({
          subject: {
            id: s.id,
            name: s.name,
            stage_id: s.stage_id,
            stages: { name: "المرحلة الرابعة" },
            enrollments: [{ count: s.enrolledCount }],
            grade_items: [{ count: demoGradeItems.filter((g) => g.subject_id === s.id).length }],
          },
        })),
      }
    : await supabase
        .from("teacher_subjects")
        .select("subject:subjects(id, name, stage_id, stages(name), enrollments(count), grade_items(count))")
        .eq("teacher_id", profile.id);

  type SubjectRow = {
    subject: {
      id: string;
      name: string;
      stage_id: number;
      stages: { name: string } | null;
      enrollments: { count: number }[];
      grade_items: { count: number }[];
    } | null;
  };

  const subjects = ((links ?? []) as unknown as SubjectRow[])
    .map((l) => l.subject)
    .filter((s) => s !== null)
    .sort((a, b) => a.stage_id - b.stage_id);

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="رصد وإدارة الدرجات"
        subtitle="جدول سريع شبيه بـ Excel لإدخال الدرجات واستيرادها وتصديرها والتحكم بنشرها للطلاب"
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {subjects.map((s) => (
          <Card key={s.id} className="flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-lg font-bold text-slate-900">{s.name}</h3>
                <Badge>{s.stages?.name}</Badge>
              </div>
              <p className="mt-2 text-sm text-slate-500">
                {s.enrollments[0]?.count ?? 0} طالب · {s.grade_items[0]?.count ?? 0} بند تقييم
              </p>
            </div>
            <Link
              href={`/teacher/subjects/${s.id}/grades`}
              className={buttonClass("primary", "sm", "mt-5 w-full")}
            >
              <ChartColumn className="size-4" />
              فتح سجل درجات المادة
              <ArrowLeft className="size-4" />
            </Link>
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
