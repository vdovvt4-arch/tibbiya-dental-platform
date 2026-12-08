-- =====================================================================
-- ربط حساب الطالب برقم الهوية الجامعية ونوع الدراسة (صباحي / مسائي)
-- =====================================================================

alter table public.profiles
  add column if not exists university_id text,
  add column if not exists study_type text default 'صباحي' check (study_type in ('صباحي', 'مسائي'));

create unique index if not exists idx_profiles_university_id_unique
  on public.profiles (university_id)
  where university_id is not null and university_id <> '';
