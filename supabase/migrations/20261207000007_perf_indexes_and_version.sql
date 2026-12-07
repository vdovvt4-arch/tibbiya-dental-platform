-- =====================================================================
--  منصة طبية — كلية طب الأسنان / جامعة أهل البيت — مقدمة من شركة FRD
--  Migration 0008: فهارس الأداء العالي + تحديث إصدار المنصة (v2.0.0)
-- =====================================================================

create index if not exists lectures_pub_subject_week_idx
  on public.lectures(subject_id, published, week)
  where published = true;

create index if not exists attendance_records_student_status_idx
  on public.attendance_records(student_id, status);

create index if not exists notifications_unread_idx
  on public.notifications(user_id, created_at desc)
  where read_at is null;

create index if not exists grade_items_pub_subject_idx
  on public.grade_items(subject_id, published)
  where published = true;

insert into public.app_settings (key, value)
values ('platform_version', '{"version": "2.0.0", "released_at": "2026-12-07"}'::jsonb)
on conflict (key) do update set value = excluded.value;
