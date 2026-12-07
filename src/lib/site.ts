export const site = {
  name: "طبية",
  nameEn: "Tibbiya",
  version: "2.0.0",
  tagline: "منصة كلية طب الأسنان",
  university: "جامعة أهل البيت",
  college: "كلية طب الأسنان",
  description:
    "منصة طبية التعليمية لطلاب كلية طب الأسنان – جامعة أهل البيت: المحاضرات، الحضور والغياب، والدرجات في مكان واحد ومجاناً.",
  company: "FRD",
  companyLine: "مقدَّم من شركة FRD",
  deanship: "العمادة",
  url:
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "http://localhost:3000"),
};

/** حدود الغياب (عدد الغيابات في المادة) — قابلة للتعديل من العمادة */
export const absenceDefaults = { firstWarning: 3, finalWarning: 6 };

export const sections = ["A1", "A2", "B1", "B2", "A", "B", "C", "D"] as const;

export const academicTitles = [
  "مدرس مساعد",
  "مدرس",
  "أستاذ مساعد",
  "أستاذ",
  "طبيب مقيم",
] as const;
