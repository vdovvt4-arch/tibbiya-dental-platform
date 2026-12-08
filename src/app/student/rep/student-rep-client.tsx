"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Award, MessageSquare, Send, UserCheck } from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { studentSendRepMessage } from "./actions";

interface RepSummary {
  id: string;
  full_name: string | null;
  section: string | null;
}

interface ChatMsg {
  id: string;
  sender_id: string;
  student_id: string;
  body: string;
  created_at: string;
}

export function StudentRepClient({
  stageName,
  reps,
  messages,
  currentUserId,
}: {
  stageName: string;
  reps: RepSummary[];
  messages: ChatMsg[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function handleSend(formData: FormData) {
    setErrorMsg(null);
    startTransition(async () => {
      const res = await studentSendRepMessage(formData);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        formRef.current?.reset();
        router.refresh();
      }
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* بطاقة ممثل المرحلة */}
      <Card className="space-y-4 lg:col-span-1">
        <div className="flex items-center gap-2">
          <span className="grid size-10 place-items-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
            <Award className="size-5" />
          </span>
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              ممثل {stageName}
            </h3>
            <p className="text-xs text-slate-500">معتمد من عمادة الكلية</p>
          </div>
        </div>

        {reps.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500 dark:border-slate-700">
            لم تقم العمادة بتعيين ممثل لـ {stageName} بعد. يمكنك إرسال رسالتك هنا وستصل فور التعيين.
          </div>
        ) : (
          <div className="space-y-2.5">
            {reps.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-2xl border border-amber-200/80 bg-amber-50/50 p-3.5 dark:border-amber-500/30 dark:bg-amber-500/10"
              >
                <div className="flex items-center gap-2.5">
                  <UserCheck className="size-5 text-amber-600 dark:text-amber-300" />
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {r.full_name ?? "ممثل المرحلة"}
                    </p>
                    {r.section && <p className="text-[11px] text-slate-500">شعبة {r.section}</p>}
                  </div>
                </div>
                <Badge tone="amber">ممثل معتمد</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* صندوق المحادثة */}
      <Card className="flex min-h-96 flex-col justify-between lg:col-span-2">
        <div className="space-y-3 overflow-y-auto pb-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <MessageSquare className="size-5 text-brand-600" />
            <h3 className="font-bold text-slate-900 dark:text-white">
              محادثة مباشرة مع ممثل {stageName}
            </h3>
          </div>

          {messages.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">
              ابدأ المحادثة بطرح استفسارك أو طلبك إلى ممثل مرحلتك.
            </p>
          ) : (
            messages.map((m) => {
              const isMine = m.sender_id === currentUserId;
              return (
                <div
                  key={m.id}
                  className={cn(
                    "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm",
                    isMine
                      ? "mr-auto bg-brand-600 text-white"
                      : "ml-auto bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100",
                  )}
                >
                  <p>{m.body}</p>
                  <p className={cn("mt-1 text-[10px]", isMine ? "text-brand-100" : "text-slate-400")}>
                    {new Date(m.created_at).toLocaleTimeString("ar-IQ", { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
              );
            })
          )}
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          {errorMsg && <p className="text-xs font-medium text-red-600">{errorMsg}</p>}
          <form ref={formRef} action={handleSend} className="flex gap-2">
            <input type="hidden" name="rep_id" value={reps[0]?.id ?? ""} />
            <input
              name="body"
              required
              placeholder="اكتب رسالتك إلى ممثل المرحلة..."
              className="input flex-1"
            />
            <Button type="submit" disabled={isPending}>
              <Send className="size-4" /> إرسال
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}
