import type { Metadata } from "next";
import { History, Settings } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getAbsenceThresholds } from "@/lib/absence";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { demoThresholds } from "@/lib/demo";
import { updateAbsenceThresholds } from "./actions";

export const metadata: Metadata = { title: "الإعدادات وسجل التدقيق" };

export default async function AdminSettingsPage() {
  const { supabase, profile, isDemo } = await requireUser("admin");

  const [thresholds, { data: logs }] = isDemo
    ? [
        demoThresholds,
        {
          data: [
            {
              id: 1,
              actor_id: "00000000-0000-0000-0000-000000000002",
              action: "UPDATE",
              table_name: "grades",
              record: { score: 18 },
              old_record: { score: 17 },
              created_at: "2026-12-06T15:10:00Z",
            },
            {
              id: 2,
              actor_id: "00000000-0000-0000-0000-000000000002",
              action: "INSERT",
              table_name: "attendance_records",
              record: { status: "absent", method: "manual" },
              old_record: null,
              created_at: "2026-12-06T12:00:00Z",
            },
          ],
        },
      ]
    : await Promise.all([
        getAbsenceThresholds(supabase),
        supabase
          .from("audit_logs")
          .select("id, actor_id, action, table_name, record, old_record, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

  const actorIds = Array.from(
    new Set((logs ?? []).map((l) => l.actor_id).filter((id): id is string => !!id)),
  );
  const { data: actors } = isDemo
    ? { data: [{ id: "00000000-0000-0000-0000-000000000002", full_name: "أ.م. سارة محمود الجبوري", email: null }] }
    : actorIds.length > 0
      ? await supabase.from("profiles").select("id, full_name, email").in("id", actorIds)
      : { data: [] as { id: string; full_name: string | null; email: string | null }[] };

  const actorMap = new Map((actors ?? []).map((a) => [a.id, a.full_name ?? a.email ?? "مستخدم"]));

  const actionTone: Record<string, "green" | "amber" | "red"> = {
    INSERT: "green",
    UPDATE: "amber",
    DELETE: "red",
  };

  const tableLabel: Record<string, string> = {
    grades: "درجات الطلاب",
    attendance_records: "سجل الحضور والغياب",
  };

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="إعدادات الكلية وسجل التدقيق"
        subtitle="ضبط حدود إنذارات الغياب ومراقبة التعديلات على الدرجات والحضور"
      />

      <Card className="mb-8 max-w-xl">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Settings className="size-5 text-brand-600" />
          حدود إنذارات الغياب في المادة الواحدة
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          عند وصول الطالب للحد يُرسل له إشعار تلقائي وتظهر علامة الإنذار للأستاذ والطالب.
        </p>

        <form action={updateAbsenceThresholds} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">عدد الغيابات للإنذار الأولي</label>
            <input
              type="number"
              name="first_warning"
              min={1}
              max={30}
              defaultValue={thresholds.first_warning}
              className="input"
            />
          </div>
          <div>
            <label className="label">عدد الغيابات للإنذار النهائي</label>
            <input
              type="number"
              name="final_warning"
              min={2}
              max={50}
              defaultValue={thresholds.final_warning}
              className="input"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit">حفظ الإعدادات</Button>
          </div>
        </form>
      </Card>

      <Card>
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <History className="size-5 text-brand-600" />
          سجل التدقيق الأمني (آخر 50 حركة)
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          يُسجّل النظام تلقائياً كل إضافة أو تعديل أو حذف على الدرجات والحضور.
        </p>

        {(logs ?? []).length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-400">لا توجد عمليات مسجلة بعد.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="bg-slate-50 text-xs font-bold text-slate-600">
                <tr>
                  <th className="px-4 py-3">الوقت</th>
                  <th className="px-4 py-3">المُنفّذ</th>
                  <th className="px-4 py-3">العملية</th>
                  <th className="px-4 py-3">الجدول</th>
                  <th className="px-4 py-3">التفاصيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(logs ?? []).map((log) => {
                  const rec = (log.record ?? log.old_record ?? {}) as Record<string, unknown>;
                  const summary =
                    log.table_name === "grades"
                      ? `الدرجة: ${rec.score ?? "—"}`
                      : `الحالة: ${rec.status ?? "—"} (${rec.method ?? ""})`;

                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 text-xs text-slate-500">
                        {new Date(log.created_at).toLocaleDateString("ar-IQ", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {log.actor_id ? actorMap.get(log.actor_id) ?? "مستخدم" : "النظام"}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge tone={actionTone[log.action] ?? "slate"}>{log.action}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-slate-700">
                        {tableLabel[log.table_name] ?? log.table_name}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-500">{summary}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AppShell>
  );
}
