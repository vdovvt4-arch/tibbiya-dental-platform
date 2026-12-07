import type { Metadata } from "next";
import { CalendarDays, Clock, MapPin, User } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card } from "@/components/ui/card";
import { demoSchedule } from "@/lib/demo";

export const metadata: Metadata = { title: "الجدول الأسبوعي" };

const days = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس"] as const;

export default async function StudentSchedulePage() {
  const { profile } = await requireUser("student");

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="الجدول الأسبوعي للمحاضرات والعيادات"
        subtitle={`المرحلة ${profile.stage_id ?? 4}${profile.section ? ` · شعبة ${profile.section}` : ""}`}
      />

      <div className="space-y-6">
        {days.map((day) => {
          const items = demoSchedule.filter((s) => s.day === day);
          return (
            <Card key={day} className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <CalendarDays className="size-5 text-brand-600" />
                  {day}
                </h2>
                <Badge tone="brand">{items.length} حصص</Badge>
              </div>

              {items.length === 0 ? (
                <p className="py-4 text-sm text-slate-400">لا توجد محاضرات مجدولة في هذا اليوم.</p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {items.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col justify-between rounded-2xl border border-slate-100 bg-slate-50 p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-slate-900">{item.subject}</h3>
                        <Badge tone={item.type === "عيادة" ? "green" : "brand"}>{item.type}</Badge>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <Clock className="size-3.5 text-brand-600" /> {item.time}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin className="size-3.5 text-brand-600" /> {item.room}
                        </span>
                        <span className="flex items-center gap-1">
                          <User className="size-3.5 text-brand-600" /> {item.teacher}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </AppShell>
  );
}
