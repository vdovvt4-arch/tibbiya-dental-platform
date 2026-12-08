import type { QuizQuestion } from "@/app/student/quizzes/types";

export function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** خلط ترتيب الأسئلة وترتيب الخيارات الأربعة لكل سؤال مع تحديث رقم الإجابة الصحيحة */
export function randomizeQuizQuestions(questions: QuizQuestion[]): QuizQuestion[] {
  return shuffleArray(questions).map((q) => {
    const opts = Array.isArray(q.options) ? q.options : [];
    if (opts.length !== 4) return q;
    const indexed = opts.map((text, idx) => ({ text, isCorrect: idx === q.correctIndex }));
    const shuffled = shuffleArray(indexed);
    const newCorrectIndex = Math.max(
      0,
      shuffled.findIndex((item) => item.isCorrect),
    );
    return {
      ...q,
      options: shuffled.map((item) => item.text),
      correctIndex: newCorrectIndex,
    };
  });
}
