-- =====================================================================
--  منصة طبية — تحسين الأداء والفهارس (Speed Engineer Audit Fixes)
-- =====================================================================

create index if not exists rep_messages_stage_created_idx
  on public.rep_messages (stage_id, created_at desc);

create index if not exists subject_messages_subject_created_idx
  on public.subject_messages (subject_id, created_at desc);

create index if not exists attendance_records_session_id_idx
  on public.attendance_records (session_id);

create index if not exists enrollments_subject_id_idx
  on public.enrollments (subject_id);

create index if not exists profiles_role_stage_name_idx
  on public.profiles (role, stage_id, full_name);
