export interface SubjectVisual {
  image: string;
  tag: string;
  overlay: string;
}

/**
 * اختيار صورة غلاف وتدرج لوني دقيق لكل مادة حسب تخصصها (نظري أو عملي)
 */
export function getSubjectVisual(
  name: string,
  nameEn?: string | null,
  courseType?: "theory" | "practical" | string | null,
): SubjectVisual {
  const text = `${name} ${nameEn ?? ""}`.toLowerCase();
  const isPractical = courseType === "practical";

  // 1) التعويضات، صناعة الأسنان، التيجان والجسور، والمواد السنية
  if (/(تعويضات|صناعة|تيجان|جسور|مواد سنية|prostho|crown|bridge|denture|dental material)/.test(text)) {
    return {
      image: "/images/sub-prostho.jpg",
      tag: isPractical ? "مختبر تعويضات" : "تعويضات ومواد",
      overlay: isPractical
        ? "from-emerald-700/80 via-teal-700/40 to-slate-950/75"
        : "from-sky-700/80 via-blue-700/40 to-slate-950/75",
    };
  }

  // 2) المعالجة التحفظية، علاج الجذور، جراحة الفم، اللثة، الأشعة، والتقويم
  if (/(معالجة|تحفظية|جذور|حشوات|جراحة|لثة|أشعة|تقويم|أطفال|وقائي|تخدير|operative|conservative|endo|surgery|perio|radio|ortho|pedo|anesthesia)/.test(text)) {
    return {
      image: isPractical ? "/images/dental-labs-banner.jpg" : "/images/sub-operative.jpg",
      tag: isPractical ? "عيادة ومختبر" : "سريري وعلاجي",
      overlay: isPractical
        ? "from-teal-700/80 via-emerald-700/40 to-slate-950/75"
        : "from-cyan-700/80 via-sky-700/40 to-slate-950/75",
    };
  }

  // 3) أمراض الفم، الأحياء المجهرية، الأنسجة، الفسلجة، الأدوية، والكيمياء
  if (/(أمراض|مجهري|أنسجة|فسلجة|أدوية|كيمياء|باثولوجي|histology|pathology|microbiology|physiology|pharmacology|biochemistry)/.test(text)) {
    return {
      image: "/images/sub-pathology.jpg",
      tag: isPractical ? "مختبر تحليلي" : "علوم مختبرية",
      overlay: isPractical
        ? "from-emerald-700/80 via-cyan-700/40 to-slate-950/75"
        : "from-indigo-700/80 via-violet-700/40 to-slate-950/75",
    };
  }

  // 4) التشريح البشري، تشريح الأسنان، الأجنة، والطب العام
  if (/(تشريح|أجنة|anatomy|morphology|embryology|medicine|general)/.test(text)) {
    return {
      image: "/images/dental-theory-cover.jpg",
      tag: isPractical ? "مختبر تشريح" : "تشريح وأساسيات",
      overlay: isPractical
        ? "from-emerald-700/80 via-teal-700/40 to-slate-950/75"
        : "from-blue-700/80 via-indigo-700/40 to-slate-950/75",
    };
  }

  // الافتراضي للمواد العملية والنظرية الأخرى
  return {
    image: isPractical ? "/images/dental-labs-banner.jpg" : "/images/dental-theory-cover.jpg",
    tag: isPractical ? "عملي / عيادة" : "نظري",
    overlay: isPractical
      ? "from-emerald-700/80 via-teal-700/40 to-slate-950/75"
      : "from-blue-700/80 via-indigo-700/40 to-slate-950/75",
  };
}
