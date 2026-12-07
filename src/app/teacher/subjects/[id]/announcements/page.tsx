import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Bell, Send, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";
import { TeacherSubjectNav } from "@/components/teacher-subject-nav";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { demoAnnouncements, demoSubjects } from "@/lib/demo";
import { createSubjectAnnouncement, deleteSubjectAnnouncement } from "./actions";

export const metadata: Metadata = { title: "إعلانات المادة" };

export default async function TeacherSubjectAnnouncementsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase, profile, isDemo } = await requireUser("teacher");

  const { data: link } = isDemo
    ? {
        data: (() => {
          const sub = demoSubjects.find((s) => s.id === id) ?? demoSubjects[0];
          return {
            subject: {
              id: sub.id,
              name: sub.name,
              stages: { name: "المرحلة الرابعة" },
              enrollments: [{ count: sub.enrolledCount }],
            },
          };
        })(),
      }
    : await supabase
        .from("teacher_subjects")
        .select("subject:subjects(id, name, stages(name), enrollments(count))")
        .eq("teacher_id", profile.id)
        .eq("subject_id", id)
        .maybeSingle();

  type SubjectInfo = {
    id: string;
    name: string;
    stages: { name: string } | null;
    enrollments: { count: number }[];
  };
  const subject = (link as unknown as { subject: SubjectInfo | null } | null)?.subject;
  if (!subject) notFound();

  const { data: announcements } = isDemo
    ? { data: demoAnnouncements.filter((a) => a.subject_id === subject.id) }
    : await supabase
        .from("announcements")
        .select("id, title, body, created_at, author_id")
        .eq("subject_id", id)
        .order("created_at", { ascending: false });

  const createAction = createSubjectAnnouncement.bind(null, id);

  return (
    <AppShell profile={profile}>
      <TeacherSubjectNav
        subjectId={subject.id}
        subjectName={subject.name}
        stageName={subject.stages?.name}
        enrolledCount={subject.enrollments[0]?.count ?? 0}
        active="announcements"
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1 h-fit">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Send className="size-5 text-brand-600" />
            إرسال إعلان لطلاب المادة
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            سيصل إشعار فوري لجميع الطلاب المسجلين في {subject.name}.
          </p>
          <form action={createAction} className="mt-4 space-y-4">
            <div>
              <label className="label">عنوان الإعلان</label>
              <input name="title" required minLength={2} placeholder="مثال: موعد امتحان الشهر الأول" className="input" />
            </div>
            <div>
              <label className="label">تفاصيل الإعلان</label>
              <textarea name="body" required minLength={3} rows={4} placeholder="اكتب تفاصيل الإعلان هنا..." className="input" />
            </div>
            <Button type="submit" className="w-full">نشر الإعلان</Button>
          </form>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          {(announcements ?? []).length === 0 ? (
            <Card className="py-12 text-center text-slate-500">
              <Bell className="mx-auto mb-3 size-10 text-slate-300" />
              لم يتم نشر إعلانات لهذه المادة بعد.
            </Card>
          ) : (
            (announcements ?? []).map((a) => {
              const delAction = deleteSubjectAnnouncement.bind(null, id, a.id);
              return (
                <Card key={a.id}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900">{a.title}</h3>
                      <p className="mt-1 text-xs text-slate-400">
                        {new Date(a.created_at).toLocaleDateString("ar-IQ", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    {a.author_id === profile.id && (
                      <form action={delAction}>
                        <Button type="submit" size="sm" variant="danger" aria-label="حذف">
                          <Trash2 className="size-4" />
                        </Button>
                      </form>
                    )}
                  </div>
                  <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-700">{a.body}</p>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </AppShell>
  );
}
