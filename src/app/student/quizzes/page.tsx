import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { AppShell, PageTitle } from "@/components/app-shell";
import { dentalQuizQuestions } from "@/lib/demo";
import { QuizClient } from "./quiz-client";

export const metadata: Metadata = { title: "بنك الأسئلة والاختبارات" };

export default async function StudentQuizzesPage() {
  const { profile } = await requireUser("student");

  return (
    <AppShell profile={profile}>
      <PageTitle
        title="بنك الأسئلة السريعة"
        subtitle="اختبر معلوماتك في مواد طب الأسنان مع تصحيح فوري وشرح علمي لكل سؤال"
      />

      <QuizClient questions={dentalQuizQuestions} />
    </AppShell>
  );
}
