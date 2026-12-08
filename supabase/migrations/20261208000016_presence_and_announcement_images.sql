-- =====================================================================
-- 1) عداد الطلاب الذين يدرسون على المنصة (آخر 15 دقيقة + الإجمالي)
-- 2) دعم الصور في التبليغات لكل من العمادة وممثل المرحلة
-- =====================================================================

-- 1. عمود آخر نشاط للطالب
alter table public.profiles
  add column if not exists last_seen_at timestamptz default now();

create index if not exists idx_profiles_last_seen_student
  on public.profiles (last_seen_at desc)
  where role = 'student';

-- تحديث دالة إحصائيات المنصة لتشمل studying_now
create or replace function public.get_platform_stats()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'students', (select count(*)::int from public.profiles where role = 'student'),
    'studying_now', (
      select count(*)::int
      from public.profiles
      where role = 'student'
        and last_seen_at >= now() - interval '15 minutes'
    ),
    'teachers', (select count(*)::int from public.profiles where role = 'teacher' and teacher_status = 'approved'),
    'subjects', (select count(*)::int from public.subjects),
    'lectures', (select count(*)::int from public.lectures where published = true)
  );
$$;

revoke execute on function public.get_platform_stats() from public;
grant execute on function public.get_platform_stats() to anon, authenticated;

-- 2. عمود الصورة على التبليغات
alter table public.announcements
  add column if not exists image_url text;

-- إنشاء حاوية صور التبليغات (عامة للقراءة)
insert into storage.buckets (id, name, public)
values ('announcements', 'announcements', true)
on conflict (id) do update set public = true;

drop policy if exists "announcements_images_public_read" on storage.objects;
create policy "announcements_images_public_read" on storage.objects
  for select to public
  using (bucket_id = 'announcements');
