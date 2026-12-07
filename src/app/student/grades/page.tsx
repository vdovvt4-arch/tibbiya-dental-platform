import Link from "next/link";
import type { Metadata } from "next";
import { Award, BookOpen, ChartColumn } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card, StatCard } from "@/components/ui/card";
import { demoGradeItems, demoGrades, demoSubjects } from "@/lib/demo";
import type { Grade, GradeCategory, GradeItem } from "@/lib/types";

export const metadata: Metadata = { title: "درجاتي" };

const categoryLabels: Record<GradeCategory, string> = {
  daily: "يومي",
  monthly: "شهري",
  practical: "عملي / سريري",
  midterm: "نصف السنة",
  final: "نهائي",
};

export default async function StudentGradesPage() {
  const { supabase, profile, isDemo } = await requireUser("student");

  const [{ data: enrollments }, { data: gradeItems }, { data: grades }] = isDemo
    ? [
        { data: demoSubjects.map((s) => ({ subject: { id: s.id, name: s.name, course_type: s.course_type ?? "theory" } })) },
        { data: demoGradeItems },
        { data: demoGrades },
      ]
    : await Promise.all([
        supabase
          .from("enrollments")
          .select("subject:subjects(id, name, course_type)")
          .eq("student_id", profile.id),
        supabase
          .from("grade_items")
          .select("id, subject_id, title, category, max_score, published, created_by, created_at")
          .eq("published", true)
          .order("created_at", { ascending: true }),
        supabase
          .from("grades")
          .select("grade_item_id, student_id, score, note, updated_by, updated_at")
          .eq("student_id", profile.id),
      ]);

  type SubjectRow = { subject: { id: string; name: string; course_type?: "theory" | "practical" } | null };
  const subjects = ((enrollments ?? []) as unknown as SubjectRow[])
    .map((e) => e.subject)
    .filter((s): s is { id: string; name: string; course_type?: "theory" | "practical" } => s !== null);

  const items = (gradeItems ?? []) as GradeItem[];
  const myGrades = (grades ?? []) as Grade[];
  const gradeMap = new Map(myGrades.map((g) => [g.grade_item_id, g]));

  const subjectCards = subjects.map((sub) => {
    const subItems = items.filter((it) => it.subject_id === sub.id);
    let earned = 0;
    let max = 0;
    for (const it of subItems) {
      const g = gradeMap.get(it.id);
      if (g && g.score !== null) {
        earned += Number(g.score);
        max += Number(it.max_score);
      }
    }
    const pct = max > 0 ? Math.round((earned / max) * 100) : null;
    return { ...sub, items: subItems, earned, max, pct };
  });

  const gradedSubjects = subjectCards.filter((s) => s.pct !== null);
  const overallAvg =
    gradedSubjects.length > 0
      ? Math.round(gradedSubjects.reduce((sum, s) => sum + (s.pct ?? 0), 0) / gradedSubjects.length)
      : null;

  return (
    <AppShell profile={profile}>
      <PageTitle title="سجل درجاتي" subtitle="جميع درجات التقييمات المنشورة من قِبل أساتذة موادك" />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="عدد المواد" value={subjects.length} icon={<BookOpen className="size-6" />} />
        <StatCard
          label="التقييمات المنشورة"
          value={items.length}
          icon={<ChartColumn className="size-6" />}
        />
        <StatCard
          label="المعدل التقديري الحالي"
          value={overallAvg !== null ? `${overallAvg}%` : "—"}
          icon={<Award className="size-6" />}
          hint="حسب التقييمات المرصودة حتى الآن"
        />
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {subjectCards.map((sub) => (
          <Card key={sub.id} className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/student/subjects/${sub.id}`}
                  className="text-lg font-bold text-slate-900 hover:text-brand-600"
                >
                  {sub.name}
                </Link>
                <Badge tone={sub.course_type === "practical" ? "green" : "brand"}>
                  {sub.course_type === "practical" ? "عملي" : "نظري"}
                </Badge>
              </div>
              {sub.pct !== null ? (
                <Badge tone={sub.pct >= 50 ? "green" : "red"}>
                  {sub.earned} / {sub.max} ({sub.pct}%)
                </Badge>
              ) : (
                <Badge tone="slate">لا توجد درجات بعد</Badge>
              )}
            </div>

            {sub.items.length === 0 ? (
              <p className="py-4 text-sm text-slate-400">لم تُنشر بنود تقييم لهذه المادة حتى الآن.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {sub.items.map((it) => {
                  const g = gradeMap.get(it.id);
                  return (
                    <div key={it.id} className="flex items-center justify-between py-2.5 text-sm">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-800">{it.title}</span>
                        <Badge tone="brand">{categoryLabels[it.category]}</Badge>
                      </div>
                      {g && g.score !== null ? (
                        <span className="font-bold text-brand-700">
                          {g.score} <span className="text-xs font-normal text-slate-400">/ {it.max_score}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">قيد الرصد</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        ))}
      </div>
    </AppShell>
  );
}
