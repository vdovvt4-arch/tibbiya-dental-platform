-- =====================================================================
-- دور ممثل المرحلة (تعيين من العمادة + تبليغات + محاضرات + مراسلة الطلبة)
-- =====================================================================

-- 1) عمود ممثل المرحلة على جدول profiles
alter table public.profiles
  add column if not exists is_stage_rep boolean not null default false;

create index if not exists idx_profiles_stage_rep
  on public.profiles (stage_id, is_stage_rep)
  where is_stage_rep = true;

-- 2) دالة مساعدة للتحقق من صلاحية ممثل المرحلة لمرحلته فقط
create or replace function private.is_stage_rep(p_stage_id int)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'student'
      and p.is_stage_rep = true
      and p.stage_id = p_stage_id
  );
$$;

-- 3) صلاحيات ممثل المرحلة على التبليغات (للمرحلة التي يمثلها فقط)
drop policy if exists "announcements_rep_manage" on public.announcements;
create policy "announcements_rep_manage" on public.announcements
  for all to authenticated
  using (
    subject_id is null
    and stage_id is not null
    and private.is_stage_rep(stage_id)
    and author_id = (select auth.uid())
  )
  with check (
    subject_id is null
    and stage_id is not null
    and private.is_stage_rep(stage_id)
    and author_id = (select auth.uid())
  );

-- 4) صلاحيات ممثل المرحلة على نشر المحاضرات والملفات لمواد مرحلته فقط
drop policy if exists "lectures_rep_manage" on public.lectures;
create policy "lectures_rep_manage" on public.lectures
  for all to authenticated
  using (
    teacher_id = (select auth.uid())
    and exists (
      select 1 from public.subjects s
      where s.id = subject_id and private.is_stage_rep(s.stage_id)
    )
  )
  with check (
    teacher_id = (select auth.uid())
    and exists (
      select 1 from public.subjects s
      where s.id = subject_id and private.is_stage_rep(s.stage_id)
    )
  );

drop policy if exists "lecture_files_rep_manage" on public.lecture_files;
create policy "lecture_files_rep_manage" on public.lecture_files
  for all to authenticated
  using (
    exists (
      select 1
      from public.lectures l
      join public.subjects s on s.id = l.subject_id
      where l.id = lecture_id
        and l.teacher_id = (select auth.uid())
        and private.is_stage_rep(s.stage_id)
    )
  )
  with check (
    exists (
      select 1
      from public.lectures l
      join public.subjects s on s.id = l.subject_id
      where l.id = lecture_id
        and l.teacher_id = (select auth.uid())
        and private.is_stage_rep(s.stage_id)
    )
  );

-- 5) جدول مراسلة الطلبة مع ممثل المرحلة
create table if not exists public.rep_messages (
  id uuid primary key default gen_random_uuid(),
  stage_id int not null references public.stages(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  rep_id uuid references public.profiles(id) on delete set null,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_rep_messages_stage_student
  on public.rep_messages (stage_id, student_id, created_at asc);

alter table public.rep_messages enable row level security;

drop policy if exists "rep_messages_read" on public.rep_messages;
create policy "rep_messages_read" on public.rep_messages
  for select to authenticated
  using (
    student_id = (select auth.uid())
    or private.is_stage_rep(stage_id)
    or private.is_admin()
  );

drop policy if exists "rep_messages_insert" on public.rep_messages;
create policy "rep_messages_insert" on public.rep_messages
  for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (
      (
        student_id = (select auth.uid())
        and exists (
          select 1 from public.profiles p
          where p.id = (select auth.uid()) and p.stage_id = stage_id
        )
      )
      or private.is_stage_rep(stage_id)
    )
  );

do $$
begin
  alter publication supabase_realtime add table public.rep_messages;
exception when others then null;
end $$;
