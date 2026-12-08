import type { Metadata } from "next";
import { CalendarClock, ClipboardCheck, Plus, Sparkles, Trash2 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { createStageExamAction, deleteStageExamAction } from "@/app/exams/actions";
import {
  teacherAddQuestionAction,
  teacherDeleteQuestionAction,
  teacherGenerateFromLecturesAction,
} from "./actions";

export const metadata: Metadata = { title: "بنك الأسئلة ومواعيد الامتحانات" };

export default async function TeacherQuizzesAndExamsPage() {
  const { supabase, profile, isDemo } = await requireUser("teacher");

  const [{ data: stages }, { data: subjects }, { data: questions }, { data: exams }] = isDemo
    ? [{ data: [] }, { data: [] }, { data: [] }, { data: [] }]
    : await Promise.all([
        supabase.from("stages").select("id, name").order("id"),
        supabase.from("subjects").select("id, name, stage_id").order("stage_id").order("name"),
        supabase
          .from("quiz_questions")
          .select("id, stage_id, subject_name, question, created_by")
          .order("created_at", { ascending: false })
          .limit(30),
        supabase
          .from("stage_exams")
          .select("id, stage_id, subject_name, title, exam_type, exam_at, location")
          .order("exam_at", { ascending: true })
          .limit(20),
      ]);

  const uniqueSubjectNames = Array.from(new Set((subjects ?? []).map((s) => s.name)));

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="بنك الأسئلة وعدّاد الامتحانات"
        subtitle="أضف أسئلة لتحديات الطلبة (1 ضد 1) أو استخلصها تلقائياً من الملازم، وحدّد مواعيد الكوزات والامتحانات القادمة"
      />

      {/* التوليد الذكي من الملازم المرفوعة */}
      <Card className="mb-6 border-brand-200 bg-gradient-to-l from-brand-50/60 to-white dark:border-brand-500/30 dark:from-brand-500/10 dark:to-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900 dark:text-white">
              <Sparkles className="size-5 text-brand-600" />
              توليد أسئلة عشوائية ذكية من الملازم المرفوعة (PDF / Word / PowerPoint)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              يقرأ النظام محتوى الملازم المنشورة للمرحلة والمادة ويستخلص أسئلة اختيار من متعدد لإدخالها في التحديات تلقائياً.
            </p>
          </div>
          <form action={teacherGenerateFromLecturesAction} className="flex flex-wrap items-end gap-2.5">
            <div>
              <label className="label text-[11px]">المرحلة</label>
              <select name="stage_id" defaultValue="2" className="input py-1.5 text-xs">
                <option value="0">كل المراحل</option>
                {(stages ?? []).map((st) => (
                  <option key={st.id} value={st.id}>{st.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label text-[11px]">المادة</label>
              <select name="subject_name" defaultValue="all" className="input py-1.5 text-xs">
                <option value="all">جميع المواد</option>
                {uniqueSubjectNames.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label text-[11px]">عدد الأسئلة</label>
              <select name="max_questions" defaultValue="8" className="input py-1.5 text-xs">
                <option value="5">5 أسئلة</option>
                <option value="8">8 أسئلة</option>
                <option value="12">12 سؤالاً</option>
              </select>
            </div>
            <Button type="submit" size="sm">
              <Sparkles className="size-4" /> توليد وحفظ من الملازم
            </Button>
          </form>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* إضافة سؤال جديد لبنك الأسئلة */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
            <ClipboardCheck className="size-5 text-brand-600" />
            إضافة سؤال جديد لبنك الأسئلة
          </h2>
          <form action={teacherAddQuestionAction} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">المرحلة</label>
                <select name="stage_id" defaultValue="2" className="input">
                  {(stages ?? []).map((st) => (
                    <option key={st.id} value={st.id}>{st.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">المادة</label>
                <input
                  name="subject_name"
                  required
                  list="subject-names"
                  placeholder="مثال: التشريح البشري العام"
                  className="input"
                />
                <datalist id="subject-names">
                  {uniqueSubjectNames.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label className="label">نص السؤال</label>
              <textarea name="question" required rows={2} placeholder="اكتب السؤال الطبي..." className="input" />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input name="opt0" required placeholder="الخيار 1" className="input" />
              <input name="opt1" required placeholder="الخيار 2" className="input" />
              <input name="opt2" required placeholder="الخيار 3" className="input" />
              <input name="opt3" required placeholder="الخيار 4" className="input" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">الإجابة الصحيحة</label>
                <select name="correct_index" className="input">
                  <option value="0">الخيار 1</option>
                  <option value="1">الخيار 2</option>
                  <option value="2">الخيار 3</option>
                  <option value="3">الخيار 4</option>
                </select>
              </div>
              <div>
                <label className="label">توضيح علمي (اختياري)</label>
                <input name="explanation" placeholder="سبب صحة الإجابة..." className="input" />
              </div>
            </div>

            <Button type="submit" className="w-full">
              <Plus className="size-4" /> نشر السؤال في بنك التحديات
            </Button>
          </form>
        </Card>

        {/* إضافة موعد امتحان / كوز */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
            <CalendarClock className="size-5 text-rose-500" />
            إضافة موعد امتحان أو كوز (عدّاد للطلبة)
          </h2>
          <form
            action={async (fd) => {
              "use server";
              await createStageExamAction(fd);
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">المرحلة</label>
                <select name="stage_id" defaultValue="2" className="input">
                  {(stages ?? []).map((st) => (
                    <option key={st.id} value={st.id}>{st.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">نوع التقييم</label>
                <select name="exam_type" className="input">
                  <option value="quiz">كوز سريع</option>
                  <option value="midterm">امتحان فصلي / مد</option>
                  <option value="practical">امتحان عملي / OSPE</option>
                  <option value="final">امتحان نهائي</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">المادة</label>
                <input name="subject_name" required list="subject-names" placeholder="اسم المادة" className="input" />
              </div>
              <div>
                <label className="label">عنوان الامتحان</label>
                <input name="title" required placeholder="مثال: كوز Head & Neck" className="input" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">التاريخ والوقت</label>
                <input name="exam_at" type="datetime-local" required className="input" />
              </div>
              <div>
                <label className="label">القاعة / المختبر</label>
                <input name="location" placeholder="مثال: قاعة 4" className="input" />
              </div>
            </div>

            <Button type="submit" variant="secondary" className="w-full">
              <Plus className="size-4" /> نشر العدّاد وإشعار الطلبة
            </Button>
          </form>

          {(exams ?? []).length > 0 && (
            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <p className="text-xs font-bold text-slate-500">المواعيد المجدولة ({exams?.length})</p>
              {(exams ?? []).map((ex) => (
                <div key={ex.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 p-2.5 text-xs dark:border-slate-800">
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">{ex.title} · {ex.subject_name}</p>
                    <p className="text-slate-400">مرحلة {ex.stage_id} · {new Date(ex.exam_at).toLocaleDateString("ar-IQ")}</p>
                  </div>
                  <form action={deleteStageExamAction}>
                    <input type="hidden" name="id" value={ex.id} />
                    <button type="submit" className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600">
                      <Trash2 className="size-4" />
                    </button>
                  </form>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* قائمة الأسئلة المضافة */}
      <Card className="mt-6 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
            أسئلة بنك التحديات ({questions?.length ?? 0})
          </h3>
          <Badge tone="brand">متاحة في تحديات 1v1</Badge>
        </div>
        <div className="grid gap-2.5 md:grid-cols-2">
          {(questions ?? []).map((q) => (
            <div key={q.id} className="flex items-start justify-between gap-2 rounded-2xl border border-slate-100 p-3 text-xs dark:border-slate-800">
              <div>
                <Badge tone="slate">{q.subject_name}</Badge>
                <p className="mt-1.5 font-semibold text-slate-800 dark:text-slate-200">{q.question}</p>
              </div>
              {q.created_by === profile.id && (
                <form action={teacherDeleteQuestionAction}>
                  <input type="hidden" name="id" value={q.id} />
                  <button type="submit" className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600">
                    <Trash2 className="size-3.5" />
                  </button>
                </form>
              )}
            </div>
          ))}
        </div>
      </Card>
    </AppShell>
  );
}
