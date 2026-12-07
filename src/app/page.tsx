import Link from "next/link";
import {
  BookOpen,
  CalendarCheck,
  ChartColumn,
  QrCode,
  ShieldCheck,
  Lock,
  Bell,
  GraduationCap,
  Presentation,
  ArrowLeft,
} from "lucide-react";
import { Logo, FrdBadge, ToothIcon } from "@/components/brand";
import { SiteFooter } from "@/components/site-footer";
import { LandingHeader } from "@/components/landing-header";
import { StageExplorer } from "@/components/stage-explorer";
import { buttonClass } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { site, absenceDefaults } from "@/lib/site";
import { demoStages, demoSubjects, isDemoAvailable } from "@/lib/demo";
import { getServerLang } from "@/lib/i18n-server";
import type { Stage, Subject } from "@/lib/types";

const features = [
  { icon: BookOpen, title: "محاضرات مجانية", text: "بدون اشتراك — ملفات PDF وعروض ومقاطع فيديو مرتبة حسب المرحلة والمادة والأسبوع." },
  { icon: Lock, title: "محاضرات خاصة", text: "يحدد الأستاذ من يرى المحاضرة: شعبة كاملة أو طلاب معيّنين." },
  { icon: QrCode, title: "حضور بالـ QR", text: "رمز متغيّر كل ثوانٍ يمنع التلاعب، مع تعديل يدوي للأستاذ." },
  { icon: CalendarCheck, title: "متابعة الغياب", text: `إنذار أولي عند ${absenceDefaults.firstWarning} غيابات وإنذار نهائي عند ${absenceDefaults.finalWarning} في المادة.` },
  { icon: ChartColumn, title: "الدرجات", text: "يومي، شهري، عملي، ونهائي — تظهر للطالب فور نشرها." },
  { icon: Bell, title: "الإعلانات", text: "إشعارات فورية بكل جديد في موادك." },
];

const journeySteps = [
  { n: "01", title: "اختر مرحلتك وشعبتك", desc: "سجّل دخولك خلال ثوانٍ بحساب Google أو برقم الهاتف." },
  { n: "02", title: "ادرس المحاضرات بالأسابيع", desc: "ملازم PDF وعروض وفيديو مرتبة ومجانية بدون أي اشتراك." },
  { n: "03", title: "اختبر فهمك وتواصل مع دكتورك", desc: "بنك أسئلة سريع ومحادثة مباشرة مع أستاذ المادة." },
  { n: "04", title: "تابع حضورك ودرجاتك لحظياً", desc: "سجّل حضورك بالـ QR وراقب درجاتك وإنذارات الغياب." },
];

export default async function HomePage() {
  const [{ supabase, user }, lang] = await Promise.all([getCurrentUser(), getServerLang()]);
  const demoMode = isDemoAvailable();

  let stats = { students: 0, teachers: 0, subjects: 34, lectures: 0 };
  let stageList: Stage[] = demoStages;
  let subjectList: Subject[] = demoSubjects;

  if (!demoMode) {
    const [{ data: statsData }, { data: stagesData }, { data: subjectsData }] = await Promise.all([
      supabase.rpc("get_platform_stats"),
      supabase.from("stages").select("id, name").order("id"),
      supabase.from("subjects").select("id, stage_id, name, name_en, has_practical").order("name"),
    ]);
    if (statsData && typeof statsData === "object") {
      const s = statsData as Partial<typeof stats>;
      stats = {
        students: Number(s.students ?? 0),
        teachers: Number(s.teachers ?? 0),
        subjects: Number(s.subjects ?? 34),
        lectures: Number(s.lectures ?? 0),
      };
    }
    if (stagesData?.length) stageList = stagesData as Stage[];
    if (subjectsData?.length) subjectList = subjectsData as Subject[];
  }

  return (
    <div className="flex min-h-screen flex-col">
      {/* الشريط العلوي المتجاوب */}
      <LandingHeader signedIn={!!user} lang={lang} />

      <main className="flex-1">
        {/* البطل */}
        <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 via-white to-white">
          <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-20 lg:grid-cols-2 lg:py-28">
            <div>
              <div className="mb-6 flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-brand-600 px-3 py-1 text-sm font-medium text-white">
                  {site.college} · {site.university}
                </span>
                <FrdBadge className="rounded-full border border-brand-100 bg-white px-3 py-1 shadow-sm" />
              </div>
              <h1 className="text-4xl leading-tight font-bold text-slate-900 md:text-5xl lg:text-6xl">
                <span className="bg-gradient-to-l from-brand-500 to-brand-800 bg-clip-text text-transparent">
                  طبية
                </span>
                <span className="mt-2 block">كل دراستك في مكان واحد</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
                محاضراتك مجاناً وبدون اشتراك، حضورك وغياباتك، ودرجاتك — منظّمة حسب مرحلتك ومادتك.
                والأستاذ يسجّل بحساب Google ويكتب اسم مادته، وبعد موافقة العمادة يبدأ بالنشر.
              </p>
              <div className="mt-10 flex flex-wrap gap-3">
                <Link href={demoMode ? "/demo/student" : "/login"} className={buttonClass("primary", "lg")}>
                  {demoMode ? "معاينة المنصة من الداخل" : "ابدأ الآن"}
                  <ArrowLeft className="size-5" />
                </Link>
                <a href="#features" className={buttonClass("white", "lg")}>
                  تعرّف على المنصة
                </a>
              </div>
              <div className="mt-10 flex flex-wrap items-center gap-6 text-sm text-slate-500">
                <span className="flex items-center gap-2"><ShieldCheck className="size-5 text-brand-600" /> حسابات الأساتذة موثقة من العمادة</span>
                <span className="flex items-center gap-2"><GraduationCap className="size-5 text-brand-600" /> {stats.students} طالب مسجّل · 5 مراحل دراسية</span>
              </div>

              <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "الطلاب المسجلون", value: stats.students },
                  { label: "الأساتذة", value: stats.teachers },
                  { label: "المواد", value: stats.subjects },
                  { label: "المحاضرات", value: stats.lectures },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl border border-brand-100 bg-white/90 p-3.5 text-center shadow-2xs">
                    <p className="text-2xl font-black text-brand-600">{item.value}</p>
                    <p className="mt-0.5 text-xs font-medium text-slate-500">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* بطاقة توضيحية */}
            <div className="relative">
              <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-brand-400/30 to-brand-800/20 blur-2xl" />
              <div className="relative rounded-3xl border border-white/60 bg-white p-6 shadow-2xl shadow-brand-900/10">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="grid size-11 place-items-center rounded-xl bg-brand-600 text-white"><ToothIcon className="size-6" /></div>
                    <div>
                      <p className="font-bold text-slate-900">التعويضات</p>
                      <p className="text-xs text-slate-500">المرحلة الرابعة · شعبة A</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">حضور 94%</span>
                </div>
                <div className="mt-6 space-y-3">
                  {["المحاضرة 7: Complete Denture Impression", "المحاضرة 6: Jaw Relation Records", "عملي: Try-in Appointment"].map((t, i) => (
                    <div key={t} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                      <span className="flex items-center gap-3 text-sm text-slate-700">
                        <Presentation className="size-4 text-brand-600" /> {t}
                      </span>
                      {i === 0 && <span className="rounded-md bg-brand-600 px-2 py-0.5 text-[10px] text-white">جديد</span>}
                    </div>
                  ))}
                </div>
                <div className="mt-6 grid grid-cols-3 gap-3 text-center">
                  {[["الشهري", "18/20"], ["العملي", "27/30"], ["الغياب", "2"]].map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-brand-50 p-3">
                      <p className="text-xs text-slate-500">{k}</p>
                      <p className="mt-1 text-lg font-bold text-brand-700">{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* المميزات */}
        <section id="features" className="mx-auto max-w-7xl px-6 py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="font-semibold text-brand-600">المميزات</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900 md:text-4xl">منصة واحدة لكل حياتك الأكاديمية</h2>
          </div>
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, text }) => (
              <div key={title} className="group rounded-2xl border border-slate-200 bg-white p-7 transition hover:-translate-y-1 hover:border-brand-200 hover:shadow-soft">
                <div className="grid size-12 place-items-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white">
                  <Icon className="size-6" />
                </div>
                <h3 className="mt-5 text-lg font-bold text-slate-900">{title}</h3>
                <p className="mt-2 leading-7 text-slate-600">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* الأدوار */}
        <section id="roles" className="bg-gradient-to-br from-brand-700 to-brand-950 py-24 text-white">
          <div className="mx-auto grid max-w-7xl gap-8 px-6 md:grid-cols-2">
            <div className="rounded-3xl bg-white/10 p-8 ring-1 ring-white/15 backdrop-blur">
              <GraduationCap className="size-10 text-brand-200" />
              <h3 className="mt-4 text-2xl font-bold">للطالب</h3>
              <ul className="mt-5 space-y-3 text-brand-50">
                <li>✓ ادخل بحساب Google واختر مرحلتك وشعبتك</li>
                <li>✓ تصفّح وحمّل محاضرات كل مادة</li>
                <li>✓ سجّل حضورك بمسح رمز QR</li>
                <li>✓ تابع غياباتك ودرجاتك أولاً بأول</li>
              </ul>
            </div>
            <div className="rounded-3xl bg-white p-8 text-slate-800">
              <Presentation className="size-10 text-brand-600" />
              <h3 className="mt-4 text-2xl font-bold text-slate-900">للأستاذ</h3>
              <ul className="mt-5 space-y-3">
                <li>✓ سجّل بحساب Google واكتب اسم مادتك — هذا كل شيء</li>
                <li>✓ ارفع محاضراتك عامة أو خاصة لشعبة معيّنة</li>
                <li>✓ افتح جلسة حضور بضغطة زر</li>
                <li>✓ أدخل الدرجات بجدول سريع وانشرها متى شئت</li>
              </ul>
              <Link href="/login" className={buttonClass("primary", "md", "mt-8")}>سجّل كأستاذ</Link>
            </div>
          </div>
        </section>

        {/* مستكشف المراحل والمواد التفاعلي (أسلوب أبواب) */}
        <StageExplorer stages={stageList} subjects={subjectList} signedIn={!!user} />

        {/* رحلتك الدراسية في 4 خطوات */}
        <section className="border-t border-slate-200/70 bg-slate-50/70 py-20">
          <div className="mx-auto max-w-7xl px-6">
            <h2 className="text-center text-3xl font-bold text-slate-900">كيف تتعلّم على منصة طبية؟</h2>
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {journeySteps.map((step) => (
                <div key={step.n} className="rounded-2xl border border-slate-200 bg-white p-6">
                  <span className="inline-block rounded-xl bg-brand-600 px-3 py-1 text-sm font-black text-white">
                    {step.n}
                  </span>
                  <h3 className="mt-4 font-bold text-slate-900">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
