import type { Metadata } from "next";
import { Bell, Send, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { demoAnnouncements, demoStages } from "@/lib/demo";
import { adminCreateAnnouncement, adminDeleteAnnouncement } from "./actions";

export const metadata: Metadata = { title: "إعلانات العمادة" };

export default async function AdminAnnouncementsPage() {
  const { supabase, profile, isDemo } = await requireUser("admin");

  const [{ data: stages }, { data: announcements }] = isDemo
    ? [
        { data: demoStages },
        {
          data: demoAnnouncements.map((a) => ({
            ...a,
            stages: a.stage_id ? { name: `المرحلة ${a.stage_id}` } : null,
            subjects: a.subject_name ? { name: a.subject_name } : null,
            profiles: { full_name: a.subject_name ? "أ.م. سارة محمود" : "عمادة الكلية" },
          })),
        },
      ]
    : await Promise.all([
        supabase.from("stages").select("id, name").order("id"),
        supabase
          .from("announcements")
          .select("id, title, body, image_url, stage_id, subject_id, created_at, stages(name), subjects(name), profiles:author_id(full_name)")
          .order("created_at", { ascending: false })
          .limit(40),
      ]);

  type Row = {
    id: string;
    title: string;
    body: string;
    image_url?: string | null;
    stage_id: number | null;
    subject_id: string | null;
    created_at: string;
    stages: { name: string } | null;
    subjects: { name: string } | null;
    profiles: { full_name: string | null } | null;
  };

  const list = (announcements ?? []) as unknown as Row[];

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="إعلانات العمادة والكلية"
        subtitle="نشر تبليغات رسمية لجميع المراحل أو لمرحلة محددة مع وصول إشعار فوري للطلاب"
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="h-fit lg:col-span-1">
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Send className="size-5 text-brand-600" />
            تبليغ جديد من العمادة
          </h2>
          <form action={adminCreateAnnouncement} className="mt-4 space-y-4">
            <div>
              <label className="label">الفئة المستهدفة</label>
              <select name="stage_id" className="input">
                <option value="">جميع مراحل الكلية</option>
                {(stages ?? []).map((st) => (
                  <option key={st.id} value={st.id}>{st.name} فقط</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">عنوان التبليغ</label>
              <input name="title" required minLength={2} placeholder="مثال: جدول الامتحانات النهائية" className="input" />
            </div>
            <div>
              <label className="label">نص التبليغ</label>
              <textarea name="body" required minLength={3} rows={5} placeholder="اكتب نص الإعلان الرسمي..." className="input" />
            </div>
            <div>
              <label className="label">صورة مرفقة بالتبليغ (اختياري)</label>
              <input name="image" type="file" accept="image/*" className="input py-2 text-xs" />
            </div>
            <Button type="submit" className="w-full">نشر وإرسال إشعارات</Button>
          </form>
        </Card>

        <div className="space-y-4 lg:col-span-2">
          {list.length === 0 ? (
            <Card className="py-12 text-center text-slate-500">
              <Bell className="mx-auto mb-3 size-10 text-slate-300" />
              لا توجد إعلانات منشورة بعد.
            </Card>
          ) : (
            list.map((a) => (
              <Card key={a.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-900">{a.title}</h3>
                      {a.subjects ? (
                        <Badge tone="slate">مادة: {a.subjects.name}</Badge>
                      ) : a.stages ? (
                        <Badge tone="brand">{a.stages.name}</Badge>
                      ) : (
                        <Badge tone="green">عام لكل الكلية</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {a.profiles?.full_name ?? "العمادة"} ·{" "}
                      {new Date(a.created_at).toLocaleDateString("ar-IQ", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <form action={adminDeleteAnnouncement}>
                    <input type="hidden" name="id" value={a.id} />
                    <Button type="submit" size="sm" variant="danger" aria-label="حذف">
                      <Trash2 className="size-4" />
                    </Button>
                  </form>
                </div>
                <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-700 dark:text-slate-300">{a.body}</p>
                {a.image_url && (
                  <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={a.image_url} alt={a.title} className="max-h-64 w-full object-cover" />
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
