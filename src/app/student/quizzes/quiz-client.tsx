"use client";

import { useState } from "react";
import { CheckCircle2, RotateCcw, XCircle } from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface QuizQuestion {
  id: string;
  subject: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export function QuizClient({ questions }: { questions: QuizQuestion[] }) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const answeredCount = Object.keys(answers).length;
  const correctCount = questions.filter((q) => answers[q.id] === q.correctIndex).length;

  return (
    <div className="space-y-6">
      {submitted && (
        <Card className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-l from-brand-600 to-brand-900 text-white">
          <div>
            <p className="text-sm text-brand-100">نتيجتك في الاختبار التجريبي</p>
            <p className="mt-1 text-3xl font-bold">
              {correctCount} / {questions.length}{" "}
              <span className="text-base font-normal text-brand-200">
                ({Math.round((correctCount / questions.length) * 100)}%)
              </span>
            </p>
          </div>
          <Button
            variant="white"
            onClick={() => {
              setAnswers({});
              setSubmitted(false);
            }}
          >
            <RotateCcw className="size-4" />
            إعادة الاختبار
          </Button>
        </Card>
      )}

      <div className="space-y-4">
        {questions.map((q, idx) => {
          const picked = answers[q.id];
          return (
            <Card key={q.id} className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  {idx + 1}. {q.question}
                </h3>
                <Badge tone="brand">{q.subject}</Badge>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {q.options.map((opt, optIdx) => {
                  const isPicked = picked === optIdx;
                  const isRight = q.correctIndex === optIdx;

                  let style = "border-slate-200 bg-white hover:border-brand-300";
                  if (submitted) {
                    if (isRight) style = "border-emerald-500 bg-emerald-50 text-emerald-900";
                    else if (isPicked) style = "border-red-400 bg-red-50 text-red-900";
                  } else if (isPicked) {
                    style = "border-brand-600 bg-brand-50 text-brand-900 ring-2 ring-brand-100";
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                      className={cn(
                        "flex cursor-pointer items-center justify-between rounded-xl border p-3.5 text-right text-sm font-medium transition",
                        style,
                      )}
                    >
                      <span>{opt}</span>
                      {submitted && isRight && <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />}
                      {submitted && isPicked && !isRight && <XCircle className="size-4 shrink-0 text-red-600" />}
                    </button>
                  );
                })}
              </div>

              {submitted && (
                <p className="rounded-xl bg-brand-50/70 p-3 text-xs leading-6 text-slate-700">
                  <strong>التوضيح العلمي:</strong> {q.explanation}
                </p>
              )}
            </Card>
          );
        })}
      </div>

      {!submitted && (
        <Button
          size="lg"
          className="w-full"
          disabled={answeredCount < questions.length}
          onClick={() => setSubmitted(true)}
        >
          تصحيح الإجابات ({answeredCount} / {questions.length})
        </Button>
      )}
    </div>
  );
}
