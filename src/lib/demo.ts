import type {
  AbsenceThresholds,
  Announcement,
  AttendanceRecord,
  AttendanceSession,
  Grade,
  GradeItem,
  NotificationItem,
  Profile,
  Stage,
  Subject,
  UserRole,
} from "@/lib/types";

export const DEMO_COOKIE = "tibbiya_demo_role";

/** يعمل وضع المعاينة التجريبي فقط عندما لا تكون مفاتيح Supabase الحقيقية مضبوطة بعد */
export function isDemoAvailable(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  return !url || url.includes("YOUR-PROJECT");
}

export const demoProfiles: Record<UserRole, Profile & { role: UserRole }> = {
  student: {
    id: "00000000-0000-0000-0000-000000000001",
    email: "ali.kareem@ahu.edu.iq",
    full_name: "علي كريم حسن",
    avatar_url: null,
    role: "student",
    academic_title: null,
    stage_id: 4,
    section: "A",
    teacher_status: null,
    onboarded: true,
    created_at: "2026-10-01T08:00:00Z",
  },
  teacher: {
    id: "00000000-0000-0000-0000-000000000002",
    email: "dr.sara.mahmoud@ahu.edu.iq",
    full_name: "سارة محمود الجبوري",
    avatar_url: null,
    role: "teacher",
    academic_title: "أستاذ مساعد",
    stage_id: null,
    section: null,
    teacher_status: "approved",
    onboarded: true,
    created_at: "2026-09-15T08:00:00Z",
  },
  admin: {
    id: "00000000-0000-0000-0000-000000000003",
    email: "dean.dentistry@ahu.edu.iq",
    full_name: "عمادة كلية طب الأسنان",
    avatar_url: null,
    role: "admin",
    academic_title: "عميد الكلية",
    stage_id: null,
    section: null,
    teacher_status: null,
    onboarded: true,
    created_at: "2026-09-01T08:00:00Z",
  },
};

export const demoStages: Stage[] = [
  { id: 1, name: "المرحلة الأولى" },
  { id: 2, name: "المرحلة الثانية" },
  { id: 3, name: "المرحلة الثالثة" },
  { id: 4, name: "المرحلة الرابعة" },
  { id: 5, name: "المرحلة الخامسة" },
];

export const demoSubjects: (Subject & {
  teacherName: string;
  enrolledCount: number;
  lectureCount: number;
})[] = [
  {
    id: "sub-prostho-4",
    stage_id: 4,
    name: "التعويضات",
    name_en: "Prosthodontics",
    has_practical: true,
    teacherName: "أستاذ مساعد سارة محمود الجبوري",
    enrolledCount: 64,
    lectureCount: 7,
  },
  {
    id: "sub-surgery-4",
    stage_id: 4,
    name: "جراحة الفم",
    name_en: "Oral & Maxillofacial Surgery",
    has_practical: true,
    teacherName: "مدرس د. حيدر عباس",
    enrolledCount: 64,
    lectureCount: 6,
  },
  {
    id: "sub-endo-4",
    stage_id: 4,
    name: "الحشوات وعلاج الجذور",
    name_en: "Operative & Endodontics",
    has_practical: true,
    teacherName: "أستاذ مساعد د. زينب علي",
    enrolledCount: 64,
    lectureCount: 8,
  },
  {
    id: "sub-ortho-4",
    stage_id: 4,
    name: "تقويم الأسنان",
    name_en: "Orthodontics",
    has_practical: true,
    teacherName: "مدرس د. مصطفى كامل",
    enrolledCount: 64,
    lectureCount: 5,
  },
  {
    id: "sub-perio-4",
    stage_id: 4,
    name: "أمراض اللثة",
    name_en: "Periodontology",
    has_practical: true,
    teacherName: "مدرس مساعد د. نور الهدى",
    enrolledCount: 64,
    lectureCount: 4,
  },
  {
    id: "sub-oralmed-4",
    stage_id: 4,
    name: "أمراض الفم",
    name_en: "Oral Pathology",
    has_practical: true,
    teacherName: "أستاذ د. محمد رضا",
    enrolledCount: 64,
    lectureCount: 5,
  },
];

export const demoThresholds: AbsenceThresholds = {
  first_warning: 3,
  final_warning: 6,
};

export const demoNotifications: NotificationItem[] = [
  {
    id: "n-1",
    user_id: "00000000-0000-0000-0000-000000000001",
    title: "التعويضات: محاضرة جديدة للأسبوع السابع",
    body: "تم رفع ملف Complete Denture Impression مجاناً لجميع طلاب المرحلة الرابعة.",
    link: "/student/subjects/sub-prostho-4",
    read_at: null,
    created_at: "2026-12-07T01:30:00Z",
  },
  {
    id: "n-2",
    user_id: "00000000-0000-0000-0000-000000000001",
    title: "⚠️ إنذار أولي بالغياب",
    body: "بلغ عدد غياباتك في مادة جراحة الفم (3) غيابات (الإنذار الأولي 3).",
    link: "/student/absences",
    read_at: null,
    created_at: "2026-12-06T14:20:00Z",
  },
  {
    id: "n-3",
    user_id: "00000000-0000-0000-0000-000000000001",
    title: "إعلان من العمادة: جدول الامتحانات الشهرية",
    body: "تبدأ امتحانات الفصل الأول يوم الأحد القادم في القاعات المركزية.",
    link: "/student",
    read_at: "2026-12-06T10:00:00Z",
    created_at: "2026-12-05T09:00:00Z",
  },
];

export const demoAnnouncements: (Announcement & { subject_name?: string })[] = [
  {
    id: "ann-1",
    author_id: "00000000-0000-0000-0000-000000000003",
    subject_id: null,
    stage_id: null,
    title: "جدول الامتحانات الشهرية للفصل الأول",
    body: "على جميع طلبة كلية طب الأسنان الالتزام بالحضور قبل موعد الامتحان بـ 15 دقيقة مع إحضار الهوية الجامعية.",
    created_at: "2026-12-06T09:00:00Z",
  },
  {
    id: "ann-2",
    author_id: "00000000-0000-0000-0000-000000000002",
    subject_id: "sub-prostho-4",
    stage_id: 4,
    subject_name: "التعويضات",
    title: "تذكير بعيادة التعويضات ليوم الثلاثاء",
    body: "يرجى إحضار أدوات الطبعة الأولية (Alginate & Stock Trays) لعيادة المرحلة الرابعة شعبة A و B.",
    created_at: "2026-12-06T16:00:00Z",
  },
];

export const demoLectures = [
  {
    id: "lec-1",
    subject_id: "sub-prostho-4",
    title: "Complete Denture Impression Techniques",
    description: "شرح خطوات أخذ الطبعة الأولية والنهائية ومواد Border Molding.",
    week: 7,
    is_practical: false,
    visibility: "public" as const,
    published: true,
    created_at: "2026-12-06T10:00:00Z",
    lecture_files: [
      {
        id: "f-1",
        lecture_id: "lec-1",
        storage_path: "demo/lec-1.pdf",
        file_name: "Lec7_Impression_Techniques.pdf",
        mime_type: "application/pdf",
        size_bytes: 2450000,
        created_at: "2026-12-06T10:00:00Z",
      },
    ],
    lecture_access: [],
  },
  {
    id: "lec-2",
    subject_id: "sub-prostho-4",
    title: "ملاحظات سريرية خاصة لشعبة A — Try-in",
    description: "توجيهات خاصة لطلبة شعبة A قبل تقييم حالات العيادة.",
    week: 6,
    is_practical: true,
    visibility: "private" as const,
    published: true,
    created_at: "2026-12-03T11:00:00Z",
    lecture_files: [
      {
        id: "f-2",
        lecture_id: "lec-2",
        storage_path: "demo/lec-2.pdf",
        file_name: "Clinical_TryIn_Checklist_SecA.pdf",
        mime_type: "application/pdf",
        size_bytes: 1120000,
        created_at: "2026-12-03T11:00:00Z",
      },
    ],
    lecture_access: [{ id: "acc-1", lecture_id: "lec-2", student_id: null, section: "A" }],
  },
  {
    id: "lec-3",
    subject_id: "sub-prostho-4",
    title: "Jaw Relation Records (Vertical & Centric)",
    description: "قياس البعد العمودي وتسجيل العلاقة المركزية.",
    week: 5,
    is_practical: false,
    visibility: "public" as const,
    published: true,
    created_at: "2026-11-28T09:00:00Z",
    lecture_files: [
      {
        id: "f-3",
        lecture_id: "lec-3",
        storage_path: "demo/lec-3.pptx",
        file_name: "Lec5_Jaw_Relation.pptx",
        mime_type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        size_bytes: 4200000,
        created_at: "2026-11-28T09:00:00Z",
      },
    ],
    lecture_access: [],
  },
];

export const demoSessions: AttendanceSession[] = [
  {
    id: "ses-1",
    subject_id: "sub-prostho-4",
    teacher_id: "00000000-0000-0000-0000-000000000002",
    title: "محاضرة 7: Impression",
    is_practical: false,
    section: null,
    session_date: "2026-12-06",
    is_open: true,
    opened_at: "2026-12-06T08:30:00Z",
    closed_at: null,
  },
  {
    id: "ses-2",
    subject_id: "sub-prostho-4",
    teacher_id: "00000000-0000-0000-0000-000000000002",
    title: "عيادة 6: Try-in",
    is_practical: true,
    section: "A",
    session_date: "2026-12-02",
    is_open: false,
    opened_at: "2026-12-02T10:00:00Z",
    closed_at: "2026-12-02T12:00:00Z",
  },
  {
    id: "ses-3",
    subject_id: "sub-surgery-4",
    teacher_id: "00000000-0000-0000-0000-000000000002",
    title: "محاضرة 5: Local Anesthesia",
    is_practical: false,
    section: null,
    session_date: "2026-12-04",
    is_open: false,
    opened_at: "2026-12-04T09:00:00Z",
    closed_at: "2026-12-04T10:30:00Z",
  },
  {
    id: "ses-4",
    subject_id: "sub-surgery-4",
    teacher_id: "00000000-0000-0000-0000-000000000002",
    title: "عيادة 4: Simple Extraction",
    is_practical: true,
    section: "A",
    session_date: "2026-12-01",
    is_open: false,
    opened_at: "2026-12-01T10:00:00Z",
    closed_at: "2026-12-01T12:00:00Z",
  },
  {
    id: "ses-5",
    subject_id: "sub-surgery-4",
    teacher_id: "00000000-0000-0000-0000-000000000002",
    title: "محاضرة 3: Forceps Selection",
    is_practical: false,
    section: null,
    session_date: "2026-11-25",
    is_open: false,
    opened_at: "2026-11-25T09:00:00Z",
    closed_at: "2026-11-25T10:30:00Z",
  },
];

export const demoAttendanceRecords: AttendanceRecord[] = [
  {
    session_id: "ses-2",
    student_id: "00000000-0000-0000-0000-000000000001",
    status: "present",
    method: "qr",
    recorded_by: "00000000-0000-0000-0000-000000000001",
    recorded_at: "2026-12-02T10:05:00Z",
  },
  {
    session_id: "ses-3",
    student_id: "00000000-0000-0000-0000-000000000001",
    status: "absent",
    method: "manual",
    recorded_by: "00000000-0000-0000-0000-000000000002",
    recorded_at: "2026-12-04T10:30:00Z",
  },
  {
    session_id: "ses-4",
    student_id: "00000000-0000-0000-0000-000000000001",
    status: "absent",
    method: "manual",
    recorded_by: "00000000-0000-0000-0000-000000000002",
    recorded_at: "2026-12-01T12:00:00Z",
  },
  {
    session_id: "ses-5",
    student_id: "00000000-0000-0000-0000-000000000001",
    status: "absent",
    method: "manual",
    recorded_by: "00000000-0000-0000-0000-000000000002",
    recorded_at: "2026-11-25T10:30:00Z",
  },
];

export const demoGradeItems: GradeItem[] = [
  {
    id: "gi-1",
    subject_id: "sub-prostho-4",
    title: "امتحان الشهر الأول",
    category: "monthly",
    max_score: 20,
    published: true,
    created_by: "00000000-0000-0000-0000-000000000002",
    created_at: "2026-11-15T10:00:00Z",
  },
  {
    id: "gi-2",
    subject_id: "sub-prostho-4",
    title: "تقييم العيادة العملي",
    category: "practical",
    max_score: 30,
    published: true,
    created_by: "00000000-0000-0000-0000-000000000002",
    created_at: "2026-12-01T10:00:00Z",
  },
  {
    id: "gi-3",
    subject_id: "sub-endo-4",
    title: "كويز Root Canal Anatomy",
    category: "daily",
    max_score: 10,
    published: true,
    created_by: "00000000-0000-0000-0000-000000000002",
    created_at: "2026-11-20T10:00:00Z",
  },
  {
    id: "gi-4",
    subject_id: "sub-surgery-4",
    title: "امتحان الشهر الأول",
    category: "monthly",
    max_score: 20,
    published: true,
    created_by: "00000000-0000-0000-0000-000000000002",
    created_at: "2026-11-22T10:00:00Z",
  },
];

export const demoGrades: Grade[] = [
  {
    grade_item_id: "gi-1",
    student_id: "00000000-0000-0000-0000-000000000001",
    score: 18,
    note: "أداء ممتاز",
    updated_by: "00000000-0000-0000-0000-000000000002",
    updated_at: "2026-11-16T10:00:00Z",
  },
  {
    grade_item_id: "gi-2",
    student_id: "00000000-0000-0000-0000-000000000001",
    score: 27,
    note: null,
    updated_by: "00000000-0000-0000-0000-000000000002",
    updated_at: "2026-12-02T10:00:00Z",
  },
  {
    grade_item_id: "gi-3",
    student_id: "00000000-0000-0000-0000-000000000001",
    score: 9.5,
    note: null,
    updated_by: "00000000-0000-0000-0000-000000000002",
    updated_at: "2026-11-21T10:00:00Z",
  },
  {
    grade_item_id: "gi-4",
    student_id: "00000000-0000-0000-0000-000000000001",
    score: 16,
    note: null,
    updated_by: "00000000-0000-0000-0000-000000000002",
    updated_at: "2026-11-23T10:00:00Z",
  },
];

export const demoEnrolledStudents = [
  { id: "00000000-0000-0000-0000-000000000001", full_name: "علي كريم حسن", email: "ali.kareem@ahu.edu.iq", section: "A" },
  { id: "st-2", full_name: "فاطمة زهير عبد الله", email: "fatima.zuhair@ahu.edu.iq", section: "A" },
  { id: "st-3", full_name: "حسين قاسم جابر", email: "hussein.qasim@ahu.edu.iq", section: "B" },
  { id: "st-4", full_name: "نور الهدى صباح", email: "noor.sabah@ahu.edu.iq", section: "A" },
  { id: "st-5", full_name: "مرتضى عادل حميد", email: "murtadha.adil@ahu.edu.iq", section: "C" },
];

export const demoPendingTeachers = [
  {
    id: "t-pending-1",
    full_name: "أحمد عبد الأمير سلمان",
    email: "dr.ahmed.salman@ahu.edu.iq",
    academic_title: "مدرس",
    teacher_status: "pending" as const,
    created_at: "2026-12-06T18:00:00Z",
    subjects: [{ name: "طب أسنان الأطفال", stage: "المرحلة الرابعة" }],
  },
  {
    id: "t-approved-1",
    full_name: "سارة محمود الجبوري",
    email: "dr.sara.mahmoud@ahu.edu.iq",
    academic_title: "أستاذ مساعد",
    teacher_status: "approved" as const,
    created_at: "2026-09-15T08:00:00Z",
    subjects: [{ name: "التعويضات", stage: "المرحلة الرابعة" }],
  },
];

export const demoSchedule = [
  { day: "الأحد", time: "08:30 - 10:00", subject: "التعويضات", type: "نظري", room: "قاعة 2", teacher: "أ.م. سارة محمود" },
  { day: "الأحد", time: "10:30 - 12:30", subject: "جراحة الفم", type: "عيادة", room: "عيادة الجراحة A", teacher: "م.د. حيدر عباس" },
  { day: "الإثنين", time: "09:00 - 10:30", subject: "الحشوات وعلاج الجذور", type: "نظري", room: "قاعة 1", teacher: "أ.م.د. زينب علي" },
  { day: "الثلاثاء", time: "08:30 - 11:30", subject: "التعويضات", type: "عيادة", room: "عيادة البروسثو", teacher: "أ.م. سارة محمود" },
  { day: "الأربعاء", time: "09:00 - 10:30", subject: "تقويم الأسنان", type: "نظري", room: "قاعة 3", teacher: "م.د. مصطفى كامل" },
  { day: "الخميس", time: "10:00 - 12:00", subject: "أمراض اللثة", type: "عيادة", room: "عيادة البيريو", teacher: "م.م.د. نور الهدى" },
];

export const dentalQuizQuestions = [
  {
    id: "q1",
    subject: "التعويضات",
    question: "أي مادة تُستخدم عادةً في عمل Border Molding للحواف في الطقم الكامل التقليدي؟",
    options: [
      "Green Stick Modeling Compound",
      "Alginate",
      "Plaster of Paris",
      "Zinc Oxide Eugenol فقط",
    ],
    correctIndex: 0,
    explanation: "تُستخدم مادة Green Stick Compound (أو Heavy-body Elastomer) لتسجيل حدود الأنسجة المتحركة بدقة.",
  },
  {
    id: "q2",
    subject: "الحشوات وعلاج الجذور",
    question: "ما هو الطول القياسي الذي يُترك عند الذروة (Apical Seat) عند حشو القناة الجذرية؟",
    options: [
      "0.5 – 1 ملم قبل الذروة الشعاعية",
      "3 ملم بعد الذروة",
      "4 ملم قبل الذروة",
      "على حافة الحجرة اللبية",
    ],
    correctIndex: 0,
    explanation: "التحضير والحشو بمقدار 0.5 إلى 1 ملم قبل الذروة يحافظ على التضيق الذروي ويمنع تهيج الأنسجة المحيطة.",
  },
  {
    id: "q3",
    subject: "جراحة الفم",
    question: "أي عصب يتم تخديره عند إعطاء Inferior Alveolar Nerve Block بالإضافة للعصب السنخي السفلي؟",
    options: [
      "Lingual Nerve",
      "Infraorbital Nerve",
      "Greater Palatine Nerve",
      "Nasopalatine Nerve",
    ],
    correctIndex: 0,
    explanation: "يمر العصب اللساني قريباً جداً من العصب السنخي السفلي، لذا يتخدران معاً في تقنية IANB.",
  },
  {
    id: "q4",
    subject: "أمراض اللثة",
    question: "ما هو العمق الطبيعي للميزاب اللثوي (Gingival Sulcus) في اللثة السليمة سريرياً؟",
    options: [
      "1 – 3 ملم",
      "4 – 6 ملم",
      "7 – 9 ملم",
      "أكثر من 10 ملم",
    ],
    correctIndex: 0,
    explanation: "العمق الطبيعي يتراوح بين 1 إلى 3 ملم بدون نزف عند الفحص بالمسبار.",
  },
];
