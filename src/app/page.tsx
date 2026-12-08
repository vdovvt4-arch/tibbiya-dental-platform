import Link from "next/link";
import {
  ArrowLeft,
  Award,
  Bell,
  BookOpen,
  CalendarCheck,
  ChartColumn,
  CheckCircle2,
  ClipboardCheck,
  Flame,
  GraduationCap,
  Lock,
  MessageSquare,
  Presentation,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { FrdBadge, ToothIcon } from "@/components/brand";
import { SiteFooter } from "@/components/site-footer";
import { LandingHeader } from "@/components/landing-header";
import { StageExplorer } from "@/components/stage-explorer";
import { buttonClass } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { getPublicLandingData } from "@/lib/supabase/public";
import { getServerLang } from "@/lib/i18n-server";
import { absenceDefaults, site } from "@/lib/site";
import { isDemoAvailable } from "@/lib/demo";

const bentoFeatures = [
  {
    icon: BookOpen,
    title: "محاضرات مجانية بالأسابيع",
    text: "ملفات PDF وعروض وفيديو مرتبة كوحدات دراسية على غرار أبواب — بدون أي اشتراك.",
    color: "bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/25",
    cardTone: "hover:border-blue-300 dark:hover:border-blue-500/50 bg-gradient-to-br from-white to-blue-50/60 dark:from-[#0f1d3d] dark:to-[#11244d]",
  },
  {
    icon: Lock,
    title: "عزل النظري عن العملي + المفضلة",
    text: "كل مادة نظرية وكل مختبر عملي مادة مستقلة بحضور ودرجات، مع قائمة مفضلة للوصول السريع.",
    color: "bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-500/25",
    cardTone: "hover:border-amber-300 dark:hover:border-amber-500/50 bg-gradient-to-br from-white to-amber-50/60 dark:from-[#0f1d3d] dark:to-[#241c10]",
  },
  {
    icon: QrCode,
    title: "حضور ذكي بالـ QR",
    text: "رمز متغيّر كل 15 ثانية يمنع التلاعب، مع متابعة الغيابات والإنذارات تلقائياً.",
    color: "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/25",
    cardTone: "hover:border-emerald-300 dark:hover:border-emerald-500/50 bg-gradient-to-br from-white to-emerald-50/60 dark:from-[#0f1d3d] dark:to-[#0d2828]",
  },
  {
    icon: ChartColumn,
    title: "الدرجات أولاً بأول",
    text: "يومي، شهري، عملي، ونهائي — تصلك الدرجة فور اعتمادها ونشرها.",
    color: "bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-lg shadow-violet-500/25",
    cardTone: "hover:border-violet-300 dark:hover:border-violet-500/50 bg-gradient-to-br from-white to-violet-50/60 dark:from-[#0f1d3d] dark:to-[#1d1942]",
  },
  {
    icon: MessageSquare,
    title: "تواصل مباشر مع الدكتور",
    text: "محادثة خاصة داخل كل مادة لطرح استفساراتك العلمية على دكتور المادة.",
    color: "bg-gradient-to-br from-cyan-500 to-sky-600 text-white shadow-lg shadow-cyan-500/25",
    cardTone: "hover:border-cyan-300 dark:hover:border-cyan-500/50 bg-gradient-to-br from-white to-cyan-50/60 dark:from-[#0f1d3d] dark:to-[#0d243b]",
  },
  {
    icon: Smartphone,
    title: "تطبيق يتثبت على جهازك",
    text: "يدعم الهاتف والتابلت والكمبيوتر باللغتين العربية والإنكليزية مع الوضع الليلي.",
    color: "bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-lg shadow-rose-500/25",
    cardTone: "hover:border-rose-300 dark:hover:border-rose-500/50 bg-gradient-to-br from-white to-rose-50/60 dark:from-[#0f1d3d] dark:to-[#281529]",
  },
];

const journeySteps = [
  { n: "01", title: "سجّل في ثوانٍ", desc: "ادخل بحساب Google أو بريدك الإلكتروني برمز تحقق أو برقم هاتفك.", grad: "from-blue-600 to-indigo-600" },
  { n: "02", title: "اختر مرحلتك", desc: "تظهر لك جميع مواد مرحلتك (النظري والعملي كمواد مستقلة) باللغتين العربية والإنكليزية.", grad: "from-emerald-500 to-teal-600" },
  { n: "03", title: "تعلّم واختبر نفسك", desc: "اقرأ الملازم، حدّد المنجز، وحل بنك الأسئلة مع تصحيح فوري.", grad: "from-violet-500 to-purple-600" },
  { n: "04", title: "راقب حضورك ودرجاتك", desc: `تنبيهات تلقائية عند ${absenceDefaults.firstWarning} و${absenceDefaults.finalWarning} غيابات ودرجات لحظية.`, grad: "from-amber-500 to-orange-500" },
];

export default async function HomePage() {
  const [{ user, profile }, publicData, lang] = await Promise.all([
    getCurrentUser(),
    getPublicLandingData(),
    getServerLang(),
  ]);
  const demoMode = isDemoAvailable();
  const { stats, stages, subjects, stage2Schedule } = publicData;

  return (
    <div className="flex min-h-screen flex-col">
      <LandingHeader signedIn={!!user} lang={lang} />

      <main className="flex-1">
        {/* البطل التفاعلي الحيوي */}
        <section className="relative overflow-hidden bg-gradient-to-br from-blue-50 via-white via-45% to-teal-50/70 dark:from-[#091534] dark:via-[#071128] dark:to-[#082236]">
          <div className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-brand-400/25 blur-3xl" />
          <div className="pointer-events-none absolute top-1/3 left-1/3 size-72 rounded-full bg-violet-400/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 size-96 rounded-full bg-emerald-400/20 blur-3xl" />
          <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" />

          <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:gap-12 lg:py-16">
            <div>
              <div className="mb-5 flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-l from-brand-600 via-blue-600 to-teal-500 px-3.5 py-1 text-xs font-bold text-white shadow-sm">
                  <Sparkles className="size-3.5" />
                  {site.college} · {site.university}
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/90 px-3 py-1 text-xs font-bold text-emerald-700 shadow-2xs dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <span className="relative flex size-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                  </span>
                  {stats.studying_now > 0
                    ? `${stats.studying_now} طالب يدرسون الآن`
                    : `${stats.students} طالب يدرسون بالمنصة`}
                </span>
                <FrdBadge className="rounded-full border border-brand-100 bg-white px-3 py-1 shadow-2xs dark:border-slate-700 dark:bg-slate-900" />
              </div>

              <h1 className="text-4xl leading-[1.18] font-black tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-[3.4rem]">
                منصتك التفاعلية لـ
                <span className="mt-1.5 block bg-gradient-to-l from-blue-600 via-teal-500 to-indigo-600 bg-clip-text text-transparent dark:from-cyan-300 dark:via-teal-300 dark:to-blue-400">
                  تعلّم طب الأسنان
                </span>
              </h1>

              <p className="mt-4 max-w-xl text-base leading-8 text-slate-600 dark:text-slate-300 sm:text-lg">
                محاضراتك وملازمك مجاناً ومرتبة بالأسابيع، تحديات بنك الأسئلة 1 ضد 1 مع الكؤوس، حضور ذكي بالـ QR،
                درجاتك، وتواصل مباشر مع دكتور المادة.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href={user ? "/dashboard" : demoMode ? "/demo/student" : "/login"}
                  className={buttonClass("primary", "lg", "rounded-2xl bg-gradient-to-l from-brand-600 to-indigo-600 shadow-lg shadow-brand-600/30")}
                >
                  {user ? "ادخل إلى لوحتك" : demoMode ? "معاينة المنصة من الداخل" : "ابدأ التعلّم الآن مجاناً"}
                  <ArrowLeft className="size-5" />
                </Link>
                <a href="#stages" className={buttonClass("white", "lg", "rounded-2xl border border-brand-200")}>
                  استكشف المواد والجدول
                </a>
              </div>

              {/* عداد المنصة الحي بألوان متدرجة */}
              <div className="mt-9 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  {
                    label: "طالب يدرس بالمنصة",
                    value: stats.students,
                    sub: stats.studying_now > 0 ? `${stats.studying_now} نشط الآن` : undefined,
                    accent: "text-blue-600 dark:text-blue-300",
                    box: "border-blue-200/80 bg-gradient-to-br from-white to-blue-50 dark:border-blue-500/30 dark:from-[#0f1d3d] dark:to-[#11244d]",
                  },
                  {
                    label: "أستاذ موثّق",
                    value: stats.teachers,
                    accent: "text-emerald-600 dark:text-emerald-300",
                    box: "border-emerald-200/80 bg-gradient-to-br from-white to-emerald-50 dark:border-emerald-500/30 dark:from-[#0f1d3d] dark:to-[#0d2828]",
                  },
                  {
                    label: "مادة دراسية",
                    value: stats.subjects,
                    accent: "text-violet-600 dark:text-violet-300",
                    box: "border-violet-200/80 bg-gradient-to-br from-white to-violet-50 dark:border-violet-500/30 dark:from-[#0f1d3d] dark:to-[#1d1942]",
                  },
                  {
                    label: "محاضرة منشورة",
                    value: stats.lectures,
                    accent: "text-amber-600 dark:text-amber-300",
                    box: "border-amber-200/80 bg-gradient-to-br from-white to-amber-50 dark:border-amber-500/30 dark:from-[#0f1d3d] dark:to-[#271d10]",
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`rounded-2xl border p-3.5 text-center shadow-sm backdrop-blur ${item.box}`}
                  >
                    <p className={`text-2xl font-black ${item.accent}`}>{item.value}</p>
                    <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">{item.label}</p>
                    {item.sub && (
                      <p className="mt-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-300">● {item.sub}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* واجهة معاينة تفاعلية + لوحة طبية ثلاثية الأبعاد */}
            <div className="relative mx-auto w-full max-w-lg space-y-4 lg:max-w-none">
              <div className="animate-float-delayed absolute -top-4 left-3 z-20 hidden items-center gap-2 rounded-2xl border border-amber-200 bg-white/95 px-4 py-2 shadow-xl backdrop-blur dark:border-amber-500/30 dark:bg-slate-900/95 sm:flex">
                <Flame className="size-4.5 text-amber-500" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">تقدّم أسبوعي مستمر · +85%</span>
              </div>

              <div className="relative overflow-hidden rounded-[2rem] border border-brand-200/80 bg-white shadow-2xl shadow-brand-900/15 dark:border-slate-800 dark:bg-[#0d1935]">
                {/* صورة ثلاثية الأبعاد مخصصة لطب الأسنان */}
                <div className="relative h-44 w-full overflow-hidden bg-gradient-to-l from-blue-100 to-cyan-100 sm:h-52">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/dental-hero.jpg"
                    alt="منصة طبية — كلية طب الأسنان"
                    className="h-full w-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
                  <div className="absolute right-4 bottom-3 left-4 flex items-center justify-between gap-2 text-white">
                    <span className="inline-flex items-center gap-2 rounded-xl bg-slate-950/55 px-3 py-1.5 text-xs font-bold backdrop-blur-md">
                      <ToothIcon className="size-4 text-cyan-300" />
                      التعويضات — Prosthodontics
                    </span>
                    <span className="rounded-full bg-emerald-500 px-3 py-1 text-xs font-extrabold text-white shadow">
                      78% مكتمل
                    </span>
                  </div>
                </div>

                <div className="p-5 sm:p-6">
                  <div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div className="h-full w-[78%] rounded-full bg-gradient-to-l from-brand-500 via-cyan-500 to-emerald-500" />
                    </div>
                  </div>

                  {/* قائمة الوحدات */}
                  <div className="mt-4 space-y-2.5">
                    {[
                      { title: "الوحدة 7: Complete Denture Impression", badge: "جديد", done: true, pill: "bg-blue-500/15 text-blue-700 dark:text-blue-300" },
                      { title: "الوحدة 6: Jaw Relation Records", badge: "تمت المذاكرة", done: true, pill: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
                      { title: "عيادة 5: Try-in Clinical Steps", badge: "محاضرة خاصة", done: false, pill: "bg-violet-500/15 text-violet-700 dark:text-violet-300" },
                    ].map((u) => (
                      <div
                        key={u.title}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/80"
                      >
                        <span className="flex items-center gap-2.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                          <CheckCircle2
                            className={`size-4.5 shrink-0 ${u.done ? "text-emerald-500" : "text-slate-300 dark:text-slate-600"}`}
                          />
                          {u.title}
                        </span>
                        <span className={`shrink-0 rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${u.pill}`}>
                          {u.badge}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                    {[
                      { k: "بنك الأسئلة", v: "95%", c: "text-emerald-700 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-300" },
                      { k: "الحضور", v: "QR حي", c: "text-brand-700 bg-brand-50 dark:bg-brand-500/15 dark:text-brand-300" },
                      { k: "الغيابات", v: "1 / 6", c: "text-amber-700 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-300" },
                    ].map((m) => (
                      <div key={m.k} className={`rounded-2xl p-2.5 ${m.c}`}>
                        <p className="text-[11px] opacity-80">{m.k}</p>
                        <p className="mt-0.5 text-base font-black">{m.v}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="animate-float absolute -right-3 -bottom-4 z-20 hidden items-center gap-2.5 rounded-2xl border border-brand-200 bg-white/95 px-4 py-2 shadow-xl backdrop-blur dark:border-brand-500/30 dark:bg-slate-900/95 sm:flex">
                <MessageSquare className="size-4.5 text-brand-600 dark:text-brand-300" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">تحديات 1 ضد 1 وتواصل مباشر</span>
              </div>
            </div>
          </div>
        </section>

        {/* مستكشف المراحل والمواد */}
        <StageExplorer
          stages={stages}
          subjects={subjects}
          stage2Schedule={stage2Schedule}
          signedIn={!!user}
          userRole={profile?.role ?? null}
        />

        {/* المميزات (Bento Grid) */}
        <section id="features" className="border-y border-slate-200/70 bg-white py-16 dark:border-slate-800/80 dark:bg-[#081229] sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mx-auto max-w-2xl text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3.5 py-1 text-xs font-bold text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                <Award className="size-3.5" />
                بيئة تعليمية متكاملة
              </span>
              <h2 className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-white md:text-4xl">
                كل أدوات النجاح في كلية طب الأسنان
              </h2>
            </div>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {bentoFeatures.map(({ icon: Icon, title, text, color, cardTone }) => (
                <div
                  key={title}
                  className={`group rounded-3xl border border-slate-200/80 p-6 transition-all hover:-translate-y-1 hover:shadow-xl dark:border-slate-800 sm:p-7 ${cardTone}`}
                >
                  <div className={`grid size-13 place-items-center rounded-2xl transition group-hover:scale-105 ${color}`}>
                    <Icon className="size-6" />
                  </div>
                  <h3 className="mt-5 text-lg font-extrabold text-slate-900 dark:text-white">{title}</h3>
                  <p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-300">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* رحلتك الدراسية في 4 خطوات */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              خطوات بسيطة للبداية
            </span>
            <h2 className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-white">كيف تتعلّم على منصة طبية؟</h2>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {journeySteps.map((step) => (
              <div key={step.n} className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs transition hover:-translate-y-1 hover:shadow-lg dark:border-slate-800 dark:bg-[#0d1935]">
                <span className={`inline-block rounded-2xl bg-gradient-to-l ${step.grad} px-3.5 py-1 text-sm font-black text-white shadow-sm`}>
                  {step.n}
                </span>
                <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-300">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* للطلاب والأساتذة */}
        <section id="roles" className="relative overflow-hidden bg-gradient-to-br from-[#0d2254] via-[#13357a] to-[#0a4b5c] py-16 text-white sm:py-20">
          <div className="pointer-events-none absolute -top-20 -right-20 size-72 rounded-full bg-cyan-400/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-20 size-72 rounded-full bg-blue-400/15 blur-3xl" />
          <div className="relative mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 md:grid-cols-2 md:gap-8">
            <div className="flex flex-col justify-between rounded-3xl border border-white/15 bg-white/10 p-7 backdrop-blur-md sm:p-8">
              <div>
                <div className="inline-flex size-12 items-center justify-center rounded-2xl bg-cyan-400/20 text-cyan-300">
                  <GraduationCap className="size-7" />
                </div>
                <h3 className="mt-4 text-2xl font-extrabold">للطالب</h3>
                <ul className="mt-5 space-y-3 text-sm leading-7 text-brand-50">
                  <li>✓ محاضرات وملازم مجانية مرتبة بالأسابيع بدون اشتراك</li>
                  <li>✓ تحدي 1 ضد 1 في بنك الأسئلة مع عداد السرعة والكؤوس 🏆</li>
                  <li>✓ مسح حضور QR السريع ومتابعة الإنذارات (3 أولي / 6 نهائي)</li>
                  <li>✓ تواصل مباشر مع دكتور المادة ودرجاتك لحظة نشرها</li>
                </ul>
              </div>
              <Link href="/login" className={buttonClass("white", "md", "mt-8 w-fit rounded-xl text-brand-900")}>
                ابدأ كطالب
                <ArrowLeft className="size-4" />
              </Link>
            </div>

            <div className="flex flex-col justify-between rounded-3xl border border-slate-200/80 bg-white p-7 text-slate-800 shadow-2xl dark:border-slate-700 dark:bg-[#0d1935] dark:text-slate-100 sm:p-8">
              <div>
                <div className="inline-flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
                  <Presentation className="size-7" />
                </div>
                <h3 className="mt-4 text-2xl font-extrabold text-slate-900 dark:text-white">للأستاذ ودكتور المادة</h3>
                <ul className="mt-5 space-y-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
                  <li>✓ سجّل واختر مادتك ليتم توثيقك مباشرة من العمادة</li>
                  <li>✓ ارفع ملازم عامة أو محاضرات خاصة لشعب محددة</li>
                  <li>✓ افتح جلسة QR متغيّر كل 15 ثانية أو خصّص نقاط وأوسمة للطلبة</li>
                  <li>✓ جدول درجات سريع مع استيراد وتصدير CSV وسجل تدقيق</li>
                </ul>
              </div>
              <Link href="/login" className={buttonClass("primary", "md", "mt-8 w-fit rounded-xl")}>
                ابدأ كأستاذ
                <ArrowLeft className="size-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* دعوة أخيرة */}
        <section className="mx-auto max-w-5xl px-4 py-14 text-center sm:px-6 sm:py-16">
          <div className="relative overflow-hidden rounded-3xl border border-brand-200/80 bg-gradient-to-l from-brand-50 via-white to-cyan-50 p-7 shadow-soft dark:border-brand-500/30 dark:from-[#0f2454] dark:via-[#0b1838] dark:to-[#0c2648] sm:p-10 md:p-12">
            <h2 className="text-2xl font-black text-slate-900 dark:text-white sm:text-3xl">
              جاهز ترتّب دراستك في كلية طب الأسنان؟
            </h2>
            <p className="mt-3 text-slate-600 dark:text-slate-300">
              انضم مجاناً الآن وشارك زملاءك في {site.university} — منصة متكاملة مقدَّمة من شركة FRD.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link href={user ? "/dashboard" : "/login"} className={buttonClass("primary", "lg", "rounded-2xl")}>
                <ClipboardCheck className="size-5" />
                {user ? "الذهاب إلى لوحتي" : "تسجيل الدخول / حساب جديد"}
              </Link>
              <Link href="/policy" className={buttonClass("white", "lg", "rounded-2xl")}>
                <ShieldCheck className="size-5" />
                سياسة الاستخدام والخصوصية
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
