import type { Metadata } from "next";
import { Building2, Cpu, History, KeyRound, Play, Settings, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getAbsenceThresholds } from "@/lib/absence";
import { getCollegeConfig } from "@/lib/college";
import { defaultLocalAiMemory, getLocalAiMemory } from "@/lib/local-ai-engine";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { demoThresholds } from "@/lib/demo";
import { sections as defaultSections } from "@/lib/site";
import {
  toggleLocalAiAction,
  toggleOnlineWebLearningAction,
  triggerLocalAiCycleAction,
  updateAbsenceThresholds,
  updateCollegeConfig,
  updateDeanQuickPin,
} from "./actions";

export const metadata: Metadata = { title: "تخصيصات العمادة وسجل التدقيق" };

export default async function AdminSettingsPage() {
  const { supabase, profile, isDemo } = await requireUser("admin");

  const [thresholds, collegeCfg, { data: secRow }, { data: quickRow }, { data: logs }, aiMemory] = isDemo
    ? [
        demoThresholds,
        await getCollegeConfig(supabase).catch(() => ({
          academic_year: "2026 - 2027",
          semester: "العام الدراسي الكامل",
          allow_registration: true,
          auto_approve_teachers: false,
          allow_student_messages: true,
          allow_downloads: true,
          pass_grade: 50,
          maintenance_banner: "",
          dean_message: "مرحباً بكم في منصة طبية",
        })),
        { data: { value: defaultSections } },
        { data: { value: { enabled: true, requires_pin: false } } },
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
          ],
        },
        defaultLocalAiMemory(),
      ]
    : await Promise.all([
        getAbsenceThresholds(supabase),
        getCollegeConfig(supabase),
        supabase.from("app_settings").select("value").eq("key", "sections").maybeSingle(),
        supabase.from("app_settings").select("value").eq("key", "dean_quick_login").maybeSingle(),
        supabase
          .from("audit_logs")
          .select("id, actor_id, action, table_name, record, old_record, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
        getLocalAiMemory(supabase),
      ]);

  const sectionsList = Array.isArray(secRow?.value)
    ? (secRow.value as string[])
    : [...defaultSections];
  const requiresPin = Boolean((quickRow?.value as { requires_pin?: boolean } | null)?.requires_pin);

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
        title="تخصيصات العمادة الشاملة وسجل التدقيق"
        subtitle="التحكم الكامل بهوية الكلية، السياسات، التعميم العاجل، حدود الغياب، وأمان حساب العمادة"
      />

      {/* تخصيصات الكلية الشاملة */}
      <Card className="mb-8 border-brand-200">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <Building2 className="size-5 text-brand-600" />
          إعدادات الكلية والسياسات الأكاديمية (صلاحية العمادة حصراً)
        </h2>
        <form action={updateCollegeConfig} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="label">العام الدراسي النشط</label>
            <input name="academic_year" defaultValue={collegeCfg.academic_year} className="input" />
          </div>
          <div>
            <label className="label">الفصل الدراسي</label>
            <input name="semester" defaultValue={collegeCfg.semester} className="input" />
          </div>
          <div>
            <label className="label">درجة النجاح الدنيا (%)</label>
            <input type="number" name="pass_grade" min={30} max={90} defaultValue={collegeCfg.pass_grade} className="input" />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label">الشُعب الدراسية المعتمدة (مفصولة بفاصلة)</label>
            <input name="sections_raw" dir="ltr" defaultValue={sectionsList.join(", ")} className="input text-left" />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label">شريط التعميم العاجل أعلى كل صفحات المنصة (اتركه فارغاً لإخفائه)</label>
            <input
              name="maintenance_banner"
              defaultValue={collegeCfg.maintenance_banner}
              placeholder="مثال: تنويه من العمادة — تبدأ الامتحانات العملية يوم الأحد الساعة 8:30 صباحاً"
              className="input"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="label">رسالة عميد الكلية</label>
            <textarea name="dean_message" rows={2} defaultValue={collegeCfg.dean_message} className="input" />
          </div>

          <div className="sm:col-span-2 lg:col-span-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-1">
            {[
              { name: "allow_registration", label: "السماح بالتسجيل للجدد", checked: collegeCfg.allow_registration },
              { name: "auto_approve_teachers", label: "توثيق الأساتذة تلقائياً", checked: collegeCfg.auto_approve_teachers },
              { name: "allow_student_messages", label: "تفعيل مراسلة الدكاترة", checked: collegeCfg.allow_student_messages },
              { name: "allow_downloads", label: "السماح بتنزيل الملازم", checked: collegeCfg.allow_downloads },
            ].map((opt) => (
              <label key={opt.name} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700">
                <input type="checkbox" name={opt.name} defaultChecked={opt.checked} className="size-4 accent-brand-600" />
                {opt.label}
              </label>
            ))}
          </div>

          <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
            <Button type="submit">حفظ تخصيصات الكلية</Button>
          </div>
        </form>
      </Card>

      <div className="mb-8 grid gap-6 lg:grid-cols-2">
        {/* حدود الغيابات */}
        <Card>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Settings className="size-5 text-brand-600" />
            حدود إنذارات الغياب في المادة الواحدة
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            تُطبق بشكل منفصل على كل مادة نظرية وكل مختبر عملي وتصدر إشعاراً فورياً للطالب.
          </p>

          <form action={updateAbsenceThresholds} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">عدد الغيابات للإنذار الأولي</label>
              <input type="number" name="first_warning" min={1} max={30} defaultValue={thresholds.first_warning} className="input" />
            </div>
            <div>
              <label className="label">عدد الغيابات للإنذار النهائي</label>
              <input type="number" name="final_warning" min={2} max={50} defaultValue={thresholds.final_warning} className="input" />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <Button type="submit">حفظ حدود الغياب</Button>
            </div>
          </form>
        </Card>

        {/* أمان الدخول المباشر لـ vdovvt4 */}
        <Card>
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <KeyRound className="size-5 text-brand-600" />
              أمان حساب العمادة المباشر (vdovvt4)
            </h2>
            <Badge tone={requiresPin ? "green" : "amber"}>
              {requiresPin ? "محمي برمز PIN" : "دخول مباشر فوري"}
            </Badge>
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            حالياً كتابة <code className="rounded bg-slate-100 px-1.5 font-mono">vdovvt4</code> في البريد الإلكتروني تدخلك مباشرة لحساب العمادة. يمكنك إضافة رمز PIN لحمايته لاحقاً.
          </p>

          <form action={updateDeanQuickPin} className="mt-4 flex flex-wrap items-end gap-2">
            <input type="hidden" name="mode" value="set" />
            <div className="min-w-44 flex-1">
              <label className="label">تعيين / تغيير رمز PIN (اختياري)</label>
              <input name="pin" type="password" minLength={4} placeholder="4 أرقام أو أحرف فأكثر" className="input" />
            </div>
            <Button type="submit" variant="primary">حفظ PIN</Button>
          </form>

          {requiresPin && (
            <form action={updateDeanQuickPin} className="mt-3">
              <input type="hidden" name="mode" value="clear" />
              <Button type="submit" size="sm" variant="white">
                <ShieldCheck className="size-4" /> إزالة رمز PIN وإعادة الدخول المباشر الفوري
              </Button>
            </form>
          )}
        </Card>
      </div>

      {/* نواة الذكاء الاصطناعي المحلي المفتوح المصدر (بدون نت - إدارة خفية) */}
      <Card className="mb-8 border-cyan-200 bg-gradient-to-l from-slate-900 via-[#0e224f] to-[#0a2f40] text-white">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Cpu className="size-5 text-cyan-300" />
              <h2 className="text-lg font-extrabold">
                الذكاء الاصطناعي المحلي المفتوح المصدر (إدارة خفية بدون نت)
              </h2>
              <Badge tone={aiMemory.enabled ? "green" : "amber"}>
                {aiMemory.enabled ? "نشط ويعمل بصمت" : "متوقف مؤقتاً"}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-cyan-100/80">
              محرك مفتوح المصدر مكتوب في <code dir="ltr">src/lib/local-ai-engine.ts</code> بدون أي اعتماد على إنترنت خارجي؛ يتعلم من إجابات التحديات ومطابقات الغيابات، ويستخلص أسئلة من الملازم، ويرسل تنبيهات وقائية، وينظف غرف التحدي تلقائياً.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form action={triggerLocalAiCycleAction}>
              <Button type="submit" size="sm" variant="white">
                <Play className="size-3.5" /> تشغيل دورة تعلّم الآن
              </Button>
            </form>
            <form action={toggleOnlineWebLearningAction}>
              <input type="hidden" name="online_enabled" value={String(!aiMemory.onlineLearningEnabled)} />
              <Button type="submit" size="sm" variant="secondary">
                {aiMemory.onlineLearningEnabled ? "إيقاف التعلّم من النت" : "تفعيل التعلّم من النت"}
              </Button>
            </form>
            <form action={toggleLocalAiAction}>
              <input type="hidden" name="enabled" value={String(!aiMemory.enabled)} />
              <Button type="submit" size="sm" variant="secondary">
                {aiMemory.enabled ? "إيقاف المحرك الخفي" : "تفعيل المحرك الخفي"}
              </Button>
            </form>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {[
            { k: "دورات الإدارة", v: aiMemory.cyclesRun },
            { k: "أسئلة الملازم", v: aiMemory.stats.questionsAutoGenerated },
            { k: "مفاهيم من النت", v: aiMemory.stats.webConceptsLearned },
            { k: "أسئلة من النت", v: aiMemory.stats.webQuestionsGenerated },
            { k: "أسئلة معايَرة", v: aiMemory.stats.questionsCalibrated },
            { k: "أسماء متعلَّمة", v: Object.keys(aiMemory.nameAliases).length },
            { k: "دخول مدارة", v: aiMemory.stats.authAttemptsTotal },
            { k: "هجمات محجوبة", v: aiMemory.stats.authBlockedCount },
          ].map((m) => (
            <div key={m.k} className="rounded-2xl border border-white/15 bg-white/10 p-3 text-center">
              <div className="text-xl font-black text-cyan-200">{m.v}</div>
              <div className="text-[11px] text-white/80">{m.k}</div>
            </div>
          ))}
        </div>

        {aiMemory.learnedTopics.length > 0 && (
          <div className="mt-4 space-y-2 rounded-2xl border border-emerald-400/20 bg-emerald-950/25 p-3 text-xs">
            <p className="font-bold text-emerald-200">
              معرفة طبية متعلَّمة حديثاً من المصادر المفتوحة (PubMed / Wikipedia):
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {aiMemory.learnedTopics.slice(0, 4).map((t, i) => (
                <div key={i} className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                  <div className="flex items-center justify-between gap-2 font-bold text-cyan-200">
                    <span>{t.subject} — {t.topic}</span>
                    <span className="text-[10px] text-emerald-300">{t.source}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-white/75" dir="ltr">
                    {t.snippet}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {aiMemory.recentLogs.length > 0 && (
          <div className="mt-4 space-y-1.5 rounded-2xl border border-white/10 bg-black/20 p-3 text-xs">
            <p className="font-bold text-cyan-200">أحدث قرارات الذكاء الخفي:</p>
            {aiMemory.recentLogs.slice(0, 5).map((lg, i) => (
              <div key={i} className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-1 last:border-0 last:pb-0">
                <span className="text-white/90">
                  <strong>{lg.action}:</strong> {lg.detail}
                </span>
                <span className="text-[10px] text-cyan-200/70">
                  {new Date(lg.at).toLocaleString("ar-IQ")}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* سجل التدقيق */}
      <Card>
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <History className="size-5 text-brand-600" />
          سجل التدقيق (آخر 50 تعديلاً)
        </h2>
        {!logs || logs.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">لا توجد تعديلات مسجلة بعد.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-2.5 pl-4">الوقت</th>
                  <th className="py-2.5 pl-4">المنفّذ</th>
                  <th className="py-2.5 pl-4">العملية</th>
                  <th className="py-2.5 pl-4">الجدول</th>
                  <th className="py-2.5">التفاصيل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap py-2.5 pl-4 text-xs text-slate-500">
                      {new Date(log.created_at).toLocaleString("ar-IQ")}
                    </td>
                    <td className="py-2.5 pl-4 font-medium text-slate-800">
                      {log.actor_id ? actorMap.get(log.actor_id) ?? "—" : "النظام"}
                    </td>
                    <td className="py-2.5 pl-4">
                      <Badge tone={actionTone[log.action] ?? "slate"}>{log.action}</Badge>
                    </td>
                    <td className="py-2.5 pl-4 text-slate-700">
                      {tableLabel[log.table_name] ?? log.table_name}
                    </td>
                    <td className="py-2.5 font-mono text-xs text-slate-500" dir="ltr">
                      {JSON.stringify(log.record ?? log.old_record).slice(0, 90)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AppShell>
  );
}
