export type UserRole = "student" | "teacher" | "admin";
export type TeacherStatus = "pending" | "approved" | "rejected";
export type LectureVisibility = "public" | "private";
export type AttendanceStatus = "present" | "absent" | "excused" | "late";
export type GradeCategory = "daily" | "monthly" | "practical" | "midterm" | "final";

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
  teacher_status: TeacherStatus | null;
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
