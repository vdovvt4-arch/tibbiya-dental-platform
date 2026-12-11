import Link from "next/link";
import type { Metadata } from "next";
import { Award, ShieldAlert } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { createAdminClient } from "@/lib/supabase/admin";
import { RepPortalClient } from "./rep-client";

export const metadata: Metadata = { title: "بوابة ممثل المرحلة" };

export default async function StageRepPage() {
  const { supabase, profile, isDemo } = await requireUser("student");

  if (!profile.is_stage_rep || !profile.stage_id) {
    return (
      <AppShell profile={profile}>
        <Card className="mx-auto max-w-lg space-y-4 py-12 text-center">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-500/15">
            <ShieldAlert className="size-7" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            هذه البوابة مخصصة لممثل المرحلة
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            يتم اختيار وتعيين ممثل كل مرحلة مباشرة من قِبل العمادة لنشر التبليغات والمحاضرات الخاصة بالمرحلة ومراسلة الطلبة.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href="/student/rep" className={buttonClass("primary", "md")}>
              مراسلة ممثل مرحلتك
            </Link>
            <Link href="/student" className={buttonClass("white", "md")}>
              العودة لبوابة الطالب
            </Link>
          </div>
        </Card>
      </AppShell>
    );
  }

  const admin = createAdminClient();
  const db = admin ?? supabase;

  const [{ data: stageRow }, { data: subjectRows }, { data: annRows }, { data: lecRows }, { data: msgRows }, { data: examRows }] = isDemo
    ? [
        { data: { name: `المرحلة ${profile.stage_id}` } },
        { data: [] },
        { data: [] },
        { data: [] },
        { data: [] },
        { data: [] },
      ]
    : await Promise.all([
        db.from("stages").select("name").eq("id", profile.stage_id).single(),
        db
          .from("subjects")
          .select("id, name, course_type")
          .eq("stage_id", profile.stage_id)
          .order("course_type", { ascending: false })
          .order("name"),
        db
          .from("announcements")
          .select("id, title, body, image_url, created_at")
          .eq("author_id", profile.id)
          .eq("stage_id", profile.stage_id)
          .is("subject_id", null)
          .order("created_at", { ascending: false })
          .limit(50),
        db
          .from("lectures")
          .select("id, title, week, created_at, subject:subjects(name)")
          .eq("teacher_id", profile.id)
          .order("created_at", { ascending: false })
          .limit(50),
        db
          .from("rep_messages")
          .select("id, student_id, sender_id, body, created_at")
          .eq("stage_id", profile.stage_id)
          .order("created_at", { ascending: true })
          .limit(200),
        db
          .from("stage_exams")
          .select("id, stage_id, subject_name, title, exam_type, exam_at, location")
          .eq("stage_id", profile.stage_id)
          .order("exam_at", { ascending: true }),
      ]);

  const studentIds = Array.from(new Set((msgRows ?? []).map((m) => m.student_id)));
  const { data: studentProfiles } =
    studentIds.length > 0
      ? await db.from("profiles").select("id, full_name, section").in("id", studentIds)
      : { data: [] };
  const sMap = new Map((studentProfiles ?? []).map((s) => [s.id, s]));

  const formattedLectures = (lecRows ?? []).map((l) => {
    const subObj = Array.isArray(l.subject) ? l.subject[0] : l.subject;
    return {
      id: l.id,
      title: l.title,
      week: l.week,
      subject_name: (subObj as { name?: string } | null)?.name ?? "مادة",
      created_at: l.created_at,
    };
  });

  const formattedMessages = (msgRows ?? []).map((m) => {
    const sp = sMap.get(m.student_id);
    return {
      id: m.id,
      student_id: m.student_id,
      sender_id: m.sender_id,
      body: m.body,
      created_at: m.created_at,
      student_name: sp?.full_name ?? "طالب",
      student_section: sp?.section ?? null,
    };
  });

  const stageName = stageRow?.name ?? `المرحلة ${profile.stage_id}`;

  return (
    <AppShell profile={profile}>
      <PageTitle
        title={`لوحة ممثل ${stageName} 🎖️`}
        subtitle="صلاحية معتمدة من العمادة: نشر تبليغات ومحاضرات مرحلتك فقط، واستقبال رسائل الطلبة"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1.5 text-xs font-extrabold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
          <Award className="size-4" /> ممثل {stageName}
        </span>
      </PageTitle>

      <RepPortalClient
        stageId={profile.stage_id}
        stageName={stageName}
        subjects={(subjectRows ?? []) as { id: string; name: string; course_type?: "theory" | "practical" }[]}
        announcements={annRows ?? []}
        lectures={formattedLectures}
        messages={formattedMessages}
        exams={(examRows ?? []) as { id: string; subject_name: string; title: string; exam_type: string; exam_at: string; location: string }[]}
      />
    </AppShell>
  );
}
