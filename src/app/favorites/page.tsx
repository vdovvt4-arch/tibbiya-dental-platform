import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, BookOpen, FileText, FlaskConical, Star, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card, StatCard } from "@/components/ui/card";
import { buttonClass } from "@/components/ui/button";
import { demoLectures, demoSubjects } from "@/lib/demo";
import { removeFavorite } from "./actions";

export const metadata: Metadata = { title: "قائمة المفضلة" };

export default async function FavoritesPage() {
  const { supabase, profile, isDemo } = await requireUser();

  const subjectLinkBase =
    profile.role === "teacher"
      ? (id: string) => `/teacher/subjects/${id}/lectures`
      : profile.role === "admin"
        ? () => "/admin/subjects"
        : (id: string) => `/student/subjects/${id}`;

  const { data: rows } = isDemo
    ? {
        data: [
          ...demoSubjects.slice(0, 2).map((s, idx) => ({
            id: `fav-s-${idx}`,
            item_type: "subject" as const,
            created_at: new Date().toISOString(),
            subject: {
              id: s.id,
              name: s.name,
              name_en: s.name_en,
              course_type: s.course_type ?? "theory",
              stages: { name: "المرحلة الرابعة" },
            },
            lecture: null,
          })),
          ...demoLectures.slice(0, 2).map((l, idx) => ({
            id: `fav-l-${idx}`,
            item_type: "lecture" as const,
            created_at: new Date().toISOString(),
            subject: null,
            lecture: {
              id: l.id,
              subject_id: l.subject_id,
              title: l.title,
              week: l.week,
              is_practical: l.is_practical,
              subjects: { name: "التعويضات (نظري)", course_type: "theory" },
            },
          })),
        ],
      }
    : await supabase
        .from("favorites")
        .select(
          "id, item_type, created_at, subject:subjects(id, name, name_en, course_type, stages(name)), lecture:lectures(id, subject_id, title, week, is_practical, subjects(name, course_type))",
        )
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false });

  type FavRow = {
    id: string;
    item_type: "subject" | "lecture";
    created_at: string;
    subject: {
      id: string;
      name: string;
      name_en?: string | null;
      course_type?: "theory" | "practical";
      stages: { name: string } | null;
    } | null;
    lecture: {
      id: string;
      subject_id: string;
      title: string;
      week: number | null;
      is_practical: boolean;
      subjects: { name: string; course_type?: "theory" | "practical" } | null;
    } | null;
  };

  const list = (rows ?? []) as unknown as FavRow[];
  const favSubjects = list.filter((r) => r.item_type === "subject" && r.subject);
  const favLectures = list.filter((r) => r.item_type === "lecture" && r.lecture);

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="قائمة المفضلة ⭐"
        subtitle="وصول سريع إلى المواد والملازم والمحاضرات المهمة التي قمت بحفظها"
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="إجمالي المحفوظات" value={list.length} icon={<Star className="size-6" />} />
        <StatCard label="المواد المفضلة" value={favSubjects.length} icon={<BookOpen className="size-6" />} />
        <StatCard label="المحاضرات المفضلة" value={favLectures.length} icon={<FileText className="size-6" />} />
      </div>

      {/* المواد المفضلة */}
      <div className="mt-10">
        <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-slate-900">
          <Star className="size-5 fill-amber-400 text-amber-500" />
          المواد الدراسية المفضلة ({favSubjects.length})
        </h2>

        {favSubjects.length === 0 ? (
          <Card className="py-10 text-center text-sm text-slate-500">
            لم تضف أي مادة إلى المفضلة بعد — اضغط أيقونة النجمة ⭐ على أي مادة لإضافتها هنا.
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {favSubjects.map((item) => {
              const s = item.subject!;
              const isPractical = s.course_type === "practical";
              return (
                <Card key={item.id} className="flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`grid size-10 place-items-center rounded-xl ${
                          isPractical ? "bg-emerald-50 text-emerald-600" : "bg-brand-50 text-brand-600"
                        }`}
                      >
                        {isPractical ? <FlaskConical className="size-5" /> : <BookOpen className="size-5" />}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Badge tone={isPractical ? "green" : "brand"}>
                          {isPractical ? "عملي" : "نظري"}
                        </Badge>
                        {s.stages?.name && <Badge tone="slate">{s.stages.name}</Badge>}
                      </div>
                    </div>

                    <h3 className="mt-3 text-lg font-bold text-slate-900">{s.name}</h3>
                    {s.name_en && (
                      <p dir="ltr" className="text-xs font-semibold text-brand-600">
                        {s.name_en}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <Link
                      href={subjectLinkBase(s.id)}
                      className={buttonClass("primary", "sm")}
                    >
                      فتح المادة <ArrowLeft className="size-3.5" />
                    </Link>
                    <form action={removeFavorite}>
                      <input type="hidden" name="id" value={item.id} />
                      <button
                        type="submit"
                        title="إزالة من المفضلة"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="size-3.5" /> إزالة
                      </button>
                    </form>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* المحاضرات المفضلة */}
      <div className="mt-10">
        <h2 className="mb-4 flex items-center gap-2 text-xl font-bold text-slate-900">
          <FileText className="size-5 text-brand-600" />
          المحاضرات والملازم المفضلة ({favLectures.length})
        </h2>

        {favLectures.length === 0 ? (
          <Card className="py-10 text-center text-sm text-slate-500">
            لا توجد محاضرات محفوظة في المفضلة بعد — اضغط أيقونة النجمة ⭐ بجانب أي محاضرة لحفظها.
          </Card>
        ) : (
          <div className="space-y-3">
            {favLectures.map((item) => {
              const l = item.lecture!;
              const isPractical = l.subjects?.course_type === "practical" || l.is_practical;
              return (
                <Card key={item.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {l.week && <Badge tone="brand">الأسبوع {l.week}</Badge>}
                      <Badge tone={isPractical ? "green" : "slate"}>
                        {l.subjects?.name ?? "مادة"}
                      </Badge>
                      <h3 className="font-bold text-slate-900">{l.title}</h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={subjectLinkBase(l.subject_id)}
                      className={buttonClass("secondary", "sm")}
                    >
                      عرض المحاضرة <ArrowLeft className="size-3.5" />
                    </Link>
                    <form action={removeFavorite}>
                      <input type="hidden" name="id" value={item.id} />
                      <button
                        type="submit"
                        title="إزالة"
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="size-3.5" /> إزالة
                      </button>
                    </form>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
