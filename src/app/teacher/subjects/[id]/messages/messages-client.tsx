"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MessageSquare, Send } from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SubjectMessage } from "@/lib/types";
import { sendTeacherReply } from "./actions";

export interface ThreadStudent {
  id: string;
  full_name: string | null;
  email: string | null;
  section: string | null;
}

export function TeacherMessagesClient({
  subjectId,
  teacherId,
  students,
  messages,
}: {
  subjectId: string;
  teacherId: string;
  students: ThreadStudent[];
  messages: SubjectMessage[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const studentWithMsgs = Array.from(new Set(messages.map((m) => m.student_id)));
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    studentWithMsgs[0] ?? students[0]?.id ?? null,
  );
  const [replyText, setReplyText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const orderedStudents = [...students].sort((a, b) => {
    const aHas = messages.some((m) => m.student_id === a.id) ? 0 : 1;
    const bHas = messages.some((m) => m.student_id === b.id) ? 0 : 1;
    return aHas - bHas;
  });

  const activeStudent = students.find((s) => s.id === selectedStudentId) ?? null;
  const activeMessages = messages.filter((m) => m.student_id === selectedStudentId);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* قائمة الطلاب */}
      <Card className="space-y-2 p-4 lg:col-span-4">
        <h2 className="px-2 text-sm font-bold text-slate-900">الطلاب ({students.length})</h2>
        <div className="max-h-[65vh] space-y-1.5 overflow-y-auto">
          {orderedStudents.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">لا يوجد طلاب مسجلون بعد.</p>
          ) : (
            orderedStudents.map((st) => {
              const count = messages.filter((m) => m.student_id === st.id).length;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStudentId(st.id)}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between rounded-xl p-3 text-right text-sm transition",
                    selectedStudentId === st.id
                      ? "bg-brand-600 text-white shadow-soft"
                      : "hover:bg-slate-50",
                  )}
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{st.full_name ?? st.email}</p>
                    {st.section && (
                      <p className={cn("text-xs", selectedStudentId === st.id ? "text-brand-100" : "text-slate-400")}>
                        شعبة {st.section}
                      </p>
                    )}
                  </div>
                  {count > 0 && (
                    <Badge tone={selectedStudentId === st.id ? "slate" : "brand"}>{count}</Badge>
                  )}
                </button>
              );
            })
          )}
        </div>
      </Card>

      {/* المحادثة */}
      <Card className="flex flex-col justify-between space-y-4 lg:col-span-8">
        {!activeStudent ? (
          <div className="py-16 text-center text-slate-400">
            <MessageSquare className="mx-auto mb-3 size-10 text-slate-300" />
            اختر طالباً من القائمة لعرض رسائله والرد عليه.
          </div>
        ) : (
          <>
            <div className="border-b border-slate-100 pb-3">
              <h3 className="font-bold text-slate-900">{activeStudent.full_name ?? activeStudent.email}</h3>
              {activeStudent.section && (
                <p className="text-xs text-slate-500">شعبة {activeStudent.section}</p>
              )}
            </div>

            <div className="max-h-96 min-h-60 space-y-3 overflow-y-auto rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
              {activeMessages.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-400">
                  لا توجد رسائل مع هذا الطالب بعد. يمكنك بدء المحادثة بإرسال رسالة بالأسفل.
                </p>
              ) : (
                activeMessages.map((m) => {
                  const isMine = m.sender_id === teacherId;
                  return (
                    <div
                      key={m.id}
                      className={cn(
                        "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm",
                        isMine
                          ? "mr-auto bg-brand-600 text-white"
                          : "ml-auto border border-slate-200 bg-white text-slate-800",
                      )}
                    >
                      <p className="whitespace-pre-line leading-6">{m.body}</p>
                      <p className={cn("mt-1 text-[10px]", isMine ? "text-brand-100" : "text-slate-400")}>
                        {new Date(m.created_at).toLocaleDateString("ar-IQ", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setError(null);
                if (!replyText.trim()) return;
                startTransition(async () => {
                  const res = await sendTeacherReply(subjectId, activeStudent.id, replyText);
                  if (res.error) setError(res.error);
                  else {
                    setReplyText("");
                    router.refresh();
                  }
                });
              }}
              className="space-y-2"
            >
              <div className="flex gap-2">
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="اكتب ردك للطالب..."
                  className="input flex-1"
                />
                <Button type="submit" disabled={isPending || !replyText.trim()}>
                  <Send className="size-4" />
                  إرسال
                </Button>
              </div>
              {error && <p className="text-xs text-red-600">{error}</p>}
            </form>
          </>
        )}
      </Card>
    </div>
  );
}
