"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  Check,
  MessageSquare,
  Plus,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SmartAbsenceUploader } from "@/components/smart-absence-uploader";
import { cn } from "@/lib/utils";
import { createStageExamAction, deleteStageExamAction } from "@/app/exams/actions";
import {
  repCreateAnnouncement,
  repDeleteAnnouncement,
  repDeleteLecture,
  repPublishLecture,
  repReplyToStudent,
  repUploadAbsenceListAction,
} from "./actions";

interface StageSubjectItem {
  id: string;
  name: string;
  course_type?: "theory" | "practical";
}

interface RepAnnouncementItem {
  id: string;
  title: string;
  body: string;
  image_url?: string | null;
  created_at: string;
}

interface RepLectureItem {
  id: string;
  title: string;
  week: number | null;
  subject_name: string;
  created_at: string;
}

interface RepThreadMessage {
  id: string;
  student_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  student_name: string;
  student_section: string | null;
}

interface RepExamItem {
  id: string;
  subject_name: string;
  title: string;
  exam_type: string;
  exam_at: string;
  location: string;
}

export function RepPortalClient({
  stageId,
  stageName,
  subjects,
  announcements,
  lectures,
  messages,
  exams,
}: {
  stageId: number;
  stageName: string;
  subjects: StageSubjectItem[];
  announcements: RepAnnouncementItem[];
  lectures: RepLectureItem[];
  messages: RepThreadMessage[];
  exams: RepExamItem[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"announcements" | "lectures" | "absences" | "exams" | "messages">("announcements");
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<string | null>(null);

  // تجميع المحادثات حسب الطالب
  const threadsMap = new Map<
    string,
    { studentId: string; studentName: string; section: string | null; msgs: RepThreadMessage[] }
  >();
  for (const m of messages) {
    const existing = threadsMap.get(m.student_id) ?? {
      studentId: m.student_id,
      studentName: m.student_name,
      section: m.student_section,
      msgs: [],
    };
    existing.msgs.push(m);
    threadsMap.set(m.student_id, existing);
  }
  const threads = Array.from(threadsMap.values());
  const [activeStudentId, setActiveStudentId] = useState<string | null>(
    threads[0]?.studentId ?? null,
  );
  const activeThread = threads.find((t) => t.studentId === activeStudentId) ?? threads[0] ?? null;

  function submitAnnouncement(formData: FormData) {
    setFeedback(null);
    startTransition(async () => {
      const res = await repCreateAnnouncement(formData);
      if (res.error) alert(res.error);
      else {
        setFeedback(`تم نشر التبليغ لطلبة ${stageName} بنجاح ✓`);
        router.refresh();
      }
    });
  }

  function submitLecture(formData: FormData) {
    setFeedback(null);
    startTransition(async () => {
      const res = await repPublishLecture(formData);
      if (res.error) alert(res.error);
      else {
        setFeedback(`تم نشر المحاضرة في مادة ${stageName} بنجاح ✓`);
        router.refresh();
      }
    });
  }

  function submitReply(formData: FormData) {
    setFeedback(null);
    startTransition(async () => {
      const res = await repReplyToStudent(formData);
      if (res.error) alert(res.error);
      else {
        setFeedback("تم إرسال الرد للطالب ✓");
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* التبويبات */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900/70">
        {(
          [
            { id: "announcements", label: `تبليغات ${stageName} (${announcements.length})`, icon: Bell },
            { id: "lectures", label: `نشر المحاضرات (${lectures.length})`, icon: BookOpen },
            { id: "absences", label: "توزيع الغيابات 📄", icon: CalendarCheck },
            { id: "exams", label: `عدّاد الامتحانات (${exams.length})`, icon: CalendarClock },
            { id: "messages", label: `رسائل الطلبة (${threads.length})`, icon: MessageSquare },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setFeedback(null);
            }}
            className={cn(
              "flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition",
              tab === id
                ? "bg-gradient-to-l from-brand-600 to-cyan-600 text-white shadow-md"
                : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          <Check className="size-4" />
          {feedback}
        </div>
      )}

      {/* 2.5 توزيع قوائم الغيابات الذكية */}
      {tab === "absences" && (
        <SmartAbsenceUploader
          subjects={subjects.map((s) => ({ id: s.id, name: s.name }))}
          onUploadAction={repUploadAbsenceListAction}
          title={`توزيع قوائم غيابات ${stageName}`}
          subtitle="ارفع ملف الغيابات (Excel / CSV / Word / PDF) لأي مادة في مرحلتك، وسيتم مطابقة الطلبة وإرسال الإشعارات لهم تلقائياً"
        />
      )}

      {/* 1. التبليغات */}
      {tab === "announcements" && (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="space-y-4 lg:col-span-2">
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
              <Bell className="size-5 text-amber-500" />
              نشر تبليغ لـ {stageName} فقط
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              يصل هذا التبليغ وإشعاره إلى جميع طلبة مرحلتك فقط.
            </p>
            <form action={submitAnnouncement} className="space-y-3">
              <div>
                <label className="label">عنوان التبليغ</label>
                <input name="title" required placeholder="مثال: تأجيل مختبر التعويضات ليوم غد" className="input" />
              </div>
              <div>
                <label className="label">تفاصيل التبليغ</label>
                <textarea
                  name="body"
                  required
                  rows={4}
                  placeholder="اكتب تفاصيل التبليغ واضحة لطلبة مرحلتك..."
                  className="input resize-none"
                />
              </div>
              <div>
                <label className="label">صورة مرفقة بالتبليغ (اختياري)</label>
                <input name="image" type="file" accept="image/*" className="input py-2 text-xs" />
              </div>
              <Button type="submit" disabled={isPending} className="w-full">
                <Send className="size-4" /> نشر التبليغ للمرحلة
              </Button>
            </form>
          </Card>

          <div className="space-y-3 lg:col-span-3">
            {announcements.length === 0 ? (
              <Card className="py-12 text-center text-sm text-slate-500">
                لم تنشر أي تبليغات لـ {stageName} بعد.
              </Card>
            ) : (
              announcements.map((a) => (
                <Card key={a.id} className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-bold text-slate-900 dark:text-white">{a.title}</h4>
                      <Badge tone="amber">{stageName}</Badge>
                    </div>
                    <p className="mt-1.5 text-sm leading-6 text-slate-600 dark:text-slate-300">{a.body}</p>
                    {a.image_url && (
                      <div className="mt-2.5 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={a.image_url} alt={a.title} className="max-h-52 w-full object-cover" />
                      </div>
                    )}
                    <p className="mt-2 text-[11px] text-slate-400">
                      {new Date(a.created_at).toLocaleString("ar-IQ")}
                    </p>
                  </div>
                  <form action={repDeleteAnnouncement}>
                    <input type="hidden" name="id" value={a.id} />
                    <button
                      type="submit"
                      title="حذف التبليغ"
                      className="cursor-pointer rounded-xl p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </form>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* 2. نشر المحاضرات والملفات */}
      {tab === "lectures" && (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="space-y-4 lg:col-span-2">
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
              <Upload className="size-5 text-brand-600" />
              نشر محاضرة أو ملزمة لـ {stageName}
            </h3>
            <form action={submitLecture} className="space-y-3">
              <div>
                <label className="label">المادة (المرحلة {stageName} فقط)</label>
                <select name="subject_id" required className="input">
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.course_type === "practical" ? "عملي" : "نظري"})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="label">عنوان المحاضرة</label>
                  <input name="title" required placeholder="مثال: Lecture 4 — Jaw Bones" className="input" />
                </div>
                <div>
                  <label className="label">الأسبوع</label>
                  <input name="week" type="number" min={1} max={30} defaultValue={1} className="input" />
                </div>
              </div>
              <div>
                <label className="label">ملف المحاضرة (PDF / PPTX / DOCX)</label>
                <input name="file" type="file" className="input py-2 text-xs" />
              </div>
              <div>
                <label className="label">أو رابط خارجي (اختياري)</label>
                <input name="external_url" type="url" dir="ltr" placeholder="https://..." className="input" />
              </div>
              <div>
                <label className="label">ملاحظة للطلبة (اختياري)</label>
                <input name="description" placeholder="ملخص أو تنبيه حول المحاضرة..." className="input" />
              </div>
              <Button type="submit" disabled={isPending} className="w-full">
                <Upload className="size-4" /> نشر المحاضرة الآن
              </Button>
            </form>
          </Card>

          <div className="space-y-3 lg:col-span-3">
            {lectures.length === 0 ? (
              <Card className="py-12 text-center text-sm text-slate-500">
                لم تنشر أي محاضرات بعد من بوابة ممثل المرحلة.
              </Card>
            ) : (
              lectures.map((l) => (
                <Card key={l.id} className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-bold text-slate-900 dark:text-white">{l.title}</h4>
                      <Badge tone="brand">{l.subject_name}</Badge>
                      {l.week && <Badge tone="slate">أسبوع {l.week}</Badge>}
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {new Date(l.created_at).toLocaleString("ar-IQ")}
                    </p>
                  </div>
                  <form action={repDeleteLecture}>
                    <input type="hidden" name="id" value={l.id} />
                    <button
                      type="submit"
                      title="حذف المحاضرة"
                      className="cursor-pointer rounded-xl p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </form>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* 2.5 عداد الامتحانات والكوزات */}
      {tab === "exams" && (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="space-y-4 lg:col-span-2">
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 dark:text-white">
              <CalendarClock className="size-5 text-rose-500" />
              إضافة موعد امتحان أو كوز لـ {stageName}
            </h3>
            <form
              action={(fd) => {
                setFeedback(null);
                startTransition(async () => {
                  const res = await createStageExamAction(fd);
                  if (res.error) alert(res.error);
                  else {
                    setFeedback(`تمت إضافة موعد الامتحان لـ ${stageName} ✓`);
                    router.refresh();
                  }
                });
              }}
              className="space-y-3"
            >
              <input type="hidden" name="stage_id" value={stageId} />
              <div>
                <label className="label">المادة</label>
                <select name="subject_name" required className="input">
                  {subjects.map((s) => (
                    <option key={s.id} value={s.name}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">عنوان الامتحان</label>
                  <input name="title" required placeholder="كوز الأسبوع 4" className="input" />
                </div>
                <div>
                  <label className="label">النوع</label>
                  <select name="exam_type" className="input">
                    <option value="quiz">كوز</option>
                    <option value="midterm">فصلي / مد</option>
                    <option value="practical">عملي</option>
                    <option value="final">نهائي</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">التاريخ والوقت</label>
                  <input name="exam_at" type="datetime-local" required className="input" />
                </div>
                <div>
                  <label className="label">القاعة</label>
                  <input name="location" placeholder="قاعة 4" className="input" />
                </div>
              </div>
              <Button type="submit" disabled={isPending} className="w-full">
                <Plus className="size-4" /> نشر العدّاد للمرحلة
              </Button>
            </form>
          </Card>

          <div className="space-y-3 lg:col-span-3">
            {exams.length === 0 ? (
              <Card className="py-12 text-center text-sm text-slate-500">
                لا توجد مواعيد امتحانات مجدولة حالياً لـ {stageName}.
              </Card>
            ) : (
              exams.map((ex) => (
                <Card key={ex.id} className="flex items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-bold text-slate-900 dark:text-white">{ex.title}</h4>
                      <Badge tone="brand">{ex.subject_name}</Badge>
                      {ex.location && <Badge tone="slate">{ex.location}</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {new Date(ex.exam_at).toLocaleString("ar-IQ")}
                    </p>
                  </div>
                  <form action={deleteStageExamAction}>
                    <input type="hidden" name="id" value={ex.id} />
                    <button type="submit" className="cursor-pointer rounded-xl p-2 text-slate-400 hover:bg-red-50 hover:text-red-600">
                      <Trash2 className="size-4" />
                    </button>
                  </form>
                </Card>
              ))
            )}
          </div>
        </div>
      )}

      {/* 3. رسائل طلبة المرحلة */}
      {tab === "messages" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="space-y-2 lg:col-span-1">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              محادثات طلبة {stageName}
            </h3>
            {threads.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">لا توجد رسائل من طلبة مرحلتك بعد.</p>
            ) : (
              <div className="space-y-1.5">
                {threads.map((th) => (
                  <button
                    key={th.studentId}
                    type="button"
                    onClick={() => setActiveStudentId(th.studentId)}
                    className={cn(
                      "w-full cursor-pointer rounded-xl border p-3 text-right transition",
                      activeThread?.studentId === th.studentId
                        ? "border-brand-400 bg-brand-50 dark:border-brand-500/50 dark:bg-brand-500/15"
                        : "border-slate-100 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/60",
                    )}
                  >
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{th.studentName}</p>
                    <p className="truncate text-xs text-slate-500">
                      {th.section ? `شعبة ${th.section} · ` : ""}
                      {th.msgs[th.msgs.length - 1]?.body}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </Card>

          <Card className="flex min-h-80 flex-col justify-between lg:col-span-2">
            {!activeThread ? (
              <div className="my-auto text-center text-sm text-slate-500">
                اختر محادثة لعرض الرسائل والرد عليها.
              </div>
            ) : (
              <>
                <div className="space-y-3 overflow-y-auto pb-4">
                  <div className="border-b border-slate-100 pb-2 dark:border-slate-800">
                    <p className="font-bold text-slate-900 dark:text-white">{activeThread.studentName}</p>
                    {activeThread.section && (
                      <p className="text-xs text-slate-500">شعبة {activeThread.section}</p>
                    )}
                  </div>
                  {activeThread.msgs.map((m) => {
                    const fromStudent = m.sender_id === m.student_id;
                    return (
                      <div
                        key={m.id}
                        className={cn(
                          "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm",
                          fromStudent
                            ? "ml-auto bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                            : "mr-auto bg-brand-600 text-white",
                        )}
                      >
                        <p>{m.body}</p>
                        <p className={cn("mt-1 text-[10px]", fromStudent ? "text-slate-400" : "text-brand-100")}>
                          {new Date(m.created_at).toLocaleTimeString("ar-IQ", { hour: "2-digit", minute: "2-digit" })}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <form action={submitReply} className="flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <input type="hidden" name="student_id" value={activeThread.studentId} />
                  <input name="body" required placeholder="اكتب ردك للطالب..." className="input flex-1" />
                  <Button type="submit" disabled={isPending}>
                    <Send className="size-4" /> إرسال
                  </Button>
                </form>
              </>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
