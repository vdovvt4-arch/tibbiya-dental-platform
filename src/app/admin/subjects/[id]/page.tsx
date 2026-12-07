import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowRight, Upload } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { AdminSubjectFilesClient, type AdminLectureRow } from "./subject-files-client";

export const metadata: Metadata = { title: "ملفات ومحاضرات المادة — العمادة" };

export default async function AdminSubjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, profile } = await requireUser("admin");

  const [{ data: subject }, { data: lectures }] = await Promise.all([
    supabase
      .from("subjects")
      .select("id, name, name_en, course_type, stages(name)")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("lectures")
      .select(
        "id, title, description, week, is_practical, visibility, published, created_at, lecture_files(id, lecture_id, storage_path, external_url, file_name, mime_type, size_bytes, created_at)",
      )
      .eq("subject_id", id)
      .order("week", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: false }),
  ]);

  if (!subject) notFound();

  type SubData = {
    id: string;
    name: string;
    name_en?: string | null;
    course_type?: "theory" | "practical";
    stages: { name: string } | null;
  };
  const sub = subject as unknown as SubData;
  const lecs = (lectures ?? []) as unknown as AdminLectureRow[];

  return (
    <AppShell profile={profile}>
      <div className="mb-4">
        <Link href="/admin/subjects" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-600">
          <ArrowRight className="size-4" />
          العودة إلى المواد والمراحل
        </Link>
      </div>

      <PageTitle
        title={sub.name}
        subtitle={sub.name_en ?? undefined}
      >
        <div className="flex flex-wrap items-center gap-2">
          {sub.stages?.name && <Badge tone="brand">{sub.stages.name}</Badge>}
          <Badge tone={sub.course_type === "practical" ? "green" : "brand"}>
            {sub.course_type === "practical" ? "عملي / مختبر" : "نظري"}
          </Badge>
          <Badge tone="slate">{lecs.length} محاضرة</Badge>
          <Link href="/admin/import" className={buttonClass("primary", "sm")}>
            <Upload className="size-4" /> استيراد ملازم إضافية
          </Link>
        </div>
      </PageTitle>

      <AdminSubjectFilesClient subjectId={sub.id} lectures={lecs} />
    </AppShell>
  );
}
