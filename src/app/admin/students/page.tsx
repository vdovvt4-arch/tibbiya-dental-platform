import type { Metadata } from "next";
import { AlertTriangle, GraduationCap, ShieldAlert, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { StatCard } from "@/components/ui/card";
import { demoEnrolledStudents, demoStages } from "@/lib/demo";
import { sections as defaultSections } from "@/lib/site";
import type { AccountStatus, Stage } from "@/lib/types";
import { AdminStudentsManager, type AdminStudentItem } from "./students-manager";

export const metadata: Metadata = { title: "شؤون الطلاب" };

export default async function AdminStudentsPage() {
  const { supabase, profile, isDemo } = await requireUser("admin");

  const [{ data: studentRows }, { data: stagesRows }, { data: secRow }] = isDemo
    ? [
        {
          data: demoEnrolledStudents.map((s) => ({
            id: s.id,
            full_name: s.full_name,
            email: s.email,
            phone: null,
            stage_id: 4,
            section: s.section,
            account_status: "active" as AccountStatus,
            dean_note: null,
            is_stage_rep: false,
            university_id: null,
            study_type: "صباحي" as const,
          })),
        },
        { data: demoStages },
        { data: { value: defaultSections } },
      ]
    : await Promise.all([
        supabase
          .from("profiles")
          .select("id, full_name, email, phone, stage_id, section, account_status, dean_note, is_stage_rep, university_id, study_type")
          .eq("role", "student")
          .order("stage_id", { ascending: true })
          .order("full_name", { ascending: true })
          .limit(500),
        supabase.from("stages").select("id, name").order("id"),
        supabase.from("app_settings").select("value").eq("key", "sections").maybeSingle(),
      ]);

  const studentIds = (studentRows ?? []).map((s) => s.id);
  const { data: absentRows } =
    !isDemo && studentIds.length > 0
      ? await supabase
          .from("attendance_records")
          .select("student_id")
          .eq("status", "absent")
          .in("student_id", studentIds)
          .limit(5000)
      : { data: [] as { student_id: string }[] };

  const absMap = new Map<string, number>();
  for (const r of absentRows ?? []) {
    absMap.set(r.student_id, (absMap.get(r.student_id) ?? 0) + 1);
  }

  const list: AdminStudentItem[] = (studentRows ?? []).map((st) => ({
    id: st.id,
    full_name: st.full_name,
    email: st.email,
    phone: st.phone,
    stage_id: st.stage_id,
    section: st.section,
    account_status: (st.account_status as AccountStatus) ?? "active",
    dean_note: st.dean_note,
    is_stage_rep: Boolean((st as { is_stage_rep?: boolean }).is_stage_rep),
    university_id: (st as { university_id?: string | null }).university_id ?? null,
    study_type: ((st as { study_type?: string | null }).study_type as "صباحي" | "مسائي" | null) ?? "صباحي",
    absent_count: absMap.get(st.id) ?? 0,
  }));

  const warnedCount = list.filter((s) => s.account_status === "warned" || s.absent_count >= 3).length;
  const suspendedCount = list.filter((s) => s.account_status === "suspended").length;
  const sectionsList = Array.isArray(secRow?.value)
    ? (secRow.value as string[])
    : [...defaultSections];

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="إدارة شؤون الطلاب والإنذارات"
        subtitle="صلاحيات العمادة الكاملة: نقل المراحل، تعديل الشعَب، تجميد/تنبيه الحسابات، ومتابعة الغيابات"
      />

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="إجمالي الطلبة" value={list.length} icon={<Users className="size-6" />} />
        <StatCard label="طلبة منتظمون" value={list.filter((s) => s.account_status === "active").length} icon={<GraduationCap className="size-6" />} />
        <StatCard label="تحت متابعة/إنذار" value={warnedCount} icon={<AlertTriangle className="size-6" />} />
        <StatCard label="حالات التجميد الإداري" value={suspendedCount} icon={<ShieldAlert className="size-6" />} />
      </div>

      <AdminStudentsManager
        students={list}
        stages={(stagesRows ?? demoStages) as Stage[]}
        sections={sectionsList}
      />
    </AppShell>
  );
}
