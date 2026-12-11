export type UserRole = "student" | "teacher" | "admin";
export type TeacherStatus = "pending" | "approved" | "rejected";
export type LectureVisibility = "public" | "private";
export type AttendanceStatus = "present" | "absent" | "excused" | "late";
export type GradeCategory = "daily" | "monthly" | "practical" | "midterm" | "final";
export type CourseType = "theory" | "practical";
export type ScheduleCourseType = "theory" | "practical" | "both";
export type ScheduleDay = "السبت" | "الأحد" | "الإثنين" | "الثلاثاء" | "الأربعاء" | "الخميس";
export type AccountStatus = "active" | "warned" | "suspended" | "excused";
export type DoctorBadgeType = "star" | "clinical" | "attention" | "research";

export interface NotificationPrefs {
  announcements: boolean;
  grades: boolean;
  attendance: boolean;
}

export interface Profile {
  id: string;
  email: string | null;
  phone?: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole | null;
  academic_title: string | null;
  stage_id: number | null;
  section: string | null;
  university_id?: string | null;
  study_type?: "صباحي" | "مسائي" | null;
  birth_year?: number | null;
  teacher_status: TeacherStatus | null;
  account_status?: AccountStatus | null;
  dean_note?: string | null;
  is_stage_rep?: boolean;
  bio?: string | null;
  notification_prefs?: NotificationPrefs | null;
  onboarded: boolean;
  created_at: string;
}

export interface Stage {
  id: number;
  name: string;
}

export interface Subject {
  id: string;
  stage_id: number;
  name: string;
  name_en?: string | null;
  has_practical: boolean;
  course_type?: CourseType;
  parent_subject_id?: string | null;
  lecture_count?: number;
}

export interface LectureFile {
  id: string;
  lecture_id: string;
  storage_path: string | null;
  external_url?: string | null;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  created_at: string;
}

export interface LectureAccess {
  id: string;
  lecture_id: string;
  student_id: string | null;
  section: string | null;
}

export interface Lecture {
  id: string;
  subject_id: string;
  teacher_id: string;
  title: string;
  description: string | null;
  week: number | null;
  is_practical: boolean;
  visibility: LectureVisibility;
  published: boolean;
  created_at: string;
  updated_at: string;
}

export interface AttendanceSession {
  id: string;
  subject_id: string;
  teacher_id: string;
  title: string;
  is_practical: boolean;
  section: string | null;
  session_date: string;
  is_open: boolean;
  opened_at: string;
  closed_at: string | null;
}

export interface AttendanceRecord {
  session_id: string;
  student_id: string;
  status: AttendanceStatus;
  method: "qr" | "manual";
  recorded_by: string | null;
  recorded_at: string;
}

export interface GradeItem {
  id: string;
  subject_id: string;
  title: string;
  category: GradeCategory;
  max_score: number;
  published: boolean;
  created_by: string | null;
  created_at: string;
}

export interface Grade {
  grade_item_id: string;
  student_id: string;
  score: number | null;
  note: string | null;
  updated_by: string | null;
  updated_at: string;
}

export interface Announcement {
  id: string;
  author_id: string;
  subject_id: string | null;
  stage_id: number | null;
  title: string;
  body: string;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export interface AbsenceThresholds {
  first_warning: number;
  final_warning: number;
}

export interface SubjectMessage {
  id: string;
  subject_id: string;
  student_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface FavoriteItem {
  id: string;
  user_id: string;
  item_type: "subject" | "lecture";
  subject_id: string | null;
  lecture_id: string | null;
  created_at: string;
}

export interface CollegeScheduleItem {
  id: string;
  stage_id: number;
  subject_id: string | null;
  subject_name: string;
  course_type: ScheduleCourseType;
  section: string | null;
  day_of_week: ScheduleDay;
  time_slot: string;
  room: string;
  instructor_name: string | null;
  created_at: string;
}

export interface CollegeConfig {
  academic_year: string;
  semester: string;
  allow_registration: boolean;
  auto_approve_teachers: boolean;
  allow_student_messages: boolean;
  allow_downloads: boolean;
  pass_grade: number;
  maintenance_banner: string;
  dean_message: string;
}

export interface TeacherStudentNote {
  id: string;
  subject_id: string;
  teacher_id: string;
  student_id: string;
  badge: DoctorBadgeType | null;
  bonus_points: number;
  note: string | null;
  visible_to_student: boolean;
  updated_at: string;
}

export interface DoctorTask {
  id: string;
  subject_id: string;
  teacher_id: string;
  target_section: string | null;
  target_student_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  max_points: number | null;
  created_at: string;
}

export interface DoctorTaskStatus {
  task_id: string;
  student_id: string;
  status: "pending" | "completed" | "needs_revision" | "excused";
  feedback: string | null;
  updated_at: string;
}
