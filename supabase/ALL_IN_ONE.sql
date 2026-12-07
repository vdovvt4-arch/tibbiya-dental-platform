-- =====================================================================
--  ظ…ظ†طµط© ط·ط¨ظٹط© â€” ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ† / ط¬ط§ظ…ط¹ط© ط£ظ‡ظ„ ط§ظ„ط¨ظٹطھ â€” ظ…ظ‚ط¯ظ…ط© ظ…ظ† ط´ط±ظƒط© FRD
--  Migration 0001: ط§ظ„ظ‡ظٹظƒظ„ ط§ظ„ط£ط³ط§ط³ظٹ + ط§ظ„ط­ظ…ط§ظٹط© (RLS) + ط§ظ„ط¯ظˆط§ظ„ + ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ظˆظ„ظٹط©
-- =====================================================================

create extension if not exists pgcrypto;

-- ظ…ط®ط·ط· ط®ط§طµ (ط؛ظٹط± ظ…ظƒط´ظˆظپ ط¹ط¨ط± ط§ظ„ظ€ API) ظ„ط¯ظˆط§ظ„ ط§ظ„طµظ„ط§ط­ظٹط§طھ
create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------
-- ط§ظ„ط£ظ†ظˆط§ط¹
-- ---------------------------------------------------------------------
create type public.user_role         as enum ('student', 'teacher', 'admin');
create type public.teacher_status    as enum ('pending', 'approved', 'rejected');
create type public.lecture_visibility as enum ('public', 'private');
create type public.attendance_status as enum ('present', 'absent', 'excused', 'late');
create type public.grade_category    as enum ('daily', 'monthly', 'practical', 'midterm', 'final');

-- ---------------------------------------------------------------------
-- ط§ظ„ط¬ط¯ط§ظˆظ„
-- ---------------------------------------------------------------------
create table public.stages (
  id         smallint primary key check (id between 1 and 6),
  name       text not null
);

create table public.subjects (
  id         uuid primary key default gen_random_uuid(),
  stage_id   smallint not null references public.stages(id),
  name       text not null check (char_length(name) between 2 and 120),
  has_practical boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (stage_id, name)
);
create index subjects_stage_idx on public.subjects(stage_id);

create table public.profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  email          text,
  full_name      text,
  avatar_url     text,
  role           public.user_role,
  academic_title text,
  stage_id       smallint references public.stages(id),
  section        text,
  teacher_status public.teacher_status,
  onboarded      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create index profiles_role_idx on public.profiles(role);
create index profiles_stage_idx on public.profiles(stage_id);
create index profiles_pending_teachers_idx on public.profiles(created_at) where teacher_status = 'pending';

create table public.teacher_subjects (
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (teacher_id, subject_id)
);
create index teacher_subjects_subject_idx on public.teacher_subjects(subject_id);

create table public.enrollments (
  student_id uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (student_id, subject_id)
);
create index enrollments_subject_idx on public.enrollments(subject_id);

create table public.lectures (
  id          uuid primary key default gen_random_uuid(),
  subject_id  uuid not null references public.subjects(id) on delete cascade,
  teacher_id  uuid not null references public.profiles(id) on delete cascade,
  title       text not null check (char_length(title) between 2 and 200),
  description text,
  week        smallint check (week between 1 and 40),
  is_practical boolean not null default false,
  visibility  public.lecture_visibility not null default 'public',
  published   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index lectures_subject_idx on public.lectures(subject_id, week);
create index lectures_teacher_idx on public.lectures(teacher_id);

create table public.lecture_files (
  id           uuid primary key default gen_random_uuid(),
  lecture_id   uuid not null references public.lectures(id) on delete cascade,
  storage_path text not null unique,
  file_name    text not null,
  mime_type    text,
  size_bytes   bigint,
  created_at   timestamptz not null default now()
);
create index lecture_files_lecture_idx on public.lecture_files(lecture_id);

-- ظ…ظ† ظٹط³طھط·ظٹط¹ ط±ط¤ظٹط© ط§ظ„ظ…ط­ط§ط¶ط±ط© ط§ظ„ط®ط§طµط©: ط·ط§ظ„ط¨ ظ…ط­ط¯ط¯ ط£ظˆ ط´ط¹ط¨ط© ظƒط§ظ…ظ„ط©
create table public.lecture_access (
  id         uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references public.lectures(id) on delete cascade,
  student_id uuid references public.profiles(id) on delete cascade,
  section    text,
  check (student_id is not null or section is not null)
);
create index lecture_access_lecture_idx on public.lecture_access(lecture_id);
create index lecture_access_student_idx on public.lecture_access(student_id);

create table public.attendance_sessions (
  id           uuid primary key default gen_random_uuid(),
  subject_id   uuid not null references public.subjects(id) on delete cascade,
  teacher_id   uuid not null references public.profiles(id) on delete cascade,
  title        text not null,
  is_practical boolean not null default false,
  section      text,
  session_date date not null default current_date,
  is_open      boolean not null default true,
  qr_secret    text not null default encode(gen_random_bytes(16), 'hex'),
  opened_at    timestamptz not null default now(),
  closed_at    timestamptz
);
create index attendance_sessions_subject_idx on public.attendance_sessions(subject_id, session_date desc);
create index attendance_sessions_teacher_idx on public.attendance_sessions(teacher_id);

create table public.attendance_records (
  session_id  uuid not null references public.attendance_sessions(id) on delete cascade,
  student_id  uuid not null references public.profiles(id) on delete cascade,
  status      public.attendance_status not null default 'present',
  method      text not null default 'manual' check (method in ('qr', 'manual')),
  recorded_by uuid references public.profiles(id) on delete set null,
  recorded_at timestamptz not null default now(),
  primary key (session_id, student_id)
);
create index attendance_records_student_idx on public.attendance_records(student_id);

create table public.grade_items (
  id         uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title      text not null,
  category   public.grade_category not null,
  max_score  numeric(6,2) not null check (max_score > 0),
  published  boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index grade_items_subject_idx on public.grade_items(subject_id);

create table public.grades (
  grade_item_id uuid not null references public.grade_items(id) on delete cascade,
  student_id    uuid not null references public.profiles(id) on delete cascade,
  score         numeric(6,2) check (score >= 0),
  note          text,
  updated_by    uuid references public.profiles(id) on delete set null,
  updated_at    timestamptz not null default now(),
  primary key (grade_item_id, student_id)
);
create index grades_student_idx on public.grades(student_id);

create table public.announcements (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid not null references public.profiles(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete cascade,
  stage_id   smallint references public.stages(id),
  title      text not null,
  body       text not null,
  created_at timestamptz not null default now()
);
create index announcements_subject_idx on public.announcements(subject_id, created_at desc);
create index announcements_author_idx on public.announcements(author_id);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  title      text not null,
  body       text,
  link       text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

create table public.policy_versions (
  id           serial primary key,
  version      text not null unique,
  summary      text not null,
  is_current   boolean not null default false,
  published_at timestamptz not null default now()
);
create unique index policy_versions_one_current on public.policy_versions(is_current) where is_current;

create table public.policy_acceptances (
  user_id           uuid not null references public.profiles(id) on delete cascade,
  policy_version_id int not null references public.policy_versions(id) on delete cascade,
  accepted_at       timestamptz not null default now(),
  primary key (user_id, policy_version_id)
);
create index policy_acceptances_version_idx on public.policy_acceptances(policy_version_id);

create table public.app_settings (
  key   text primary key,
  value jsonb not null
);

create table public.audit_logs (
  id         bigint generated always as identity primary key,
  actor_id   uuid,
  action     text not null,
  table_name text not null,
  record     jsonb,
  old_record jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs(created_at desc);

-- ---------------------------------------------------------------------
-- ط¯ظˆط§ظ„ ط§ظ„طµظ„ط§ط­ظٹط§طھ (ظپظٹ ط§ظ„ظ…ط®ط·ط· ط§ظ„ط®ط§طµطŒ طھظڈط³طھط®ط¯ظ… ط¯ط§ط®ظ„ ط³ظٹط§ط³ط§طھ RLS)
-- ---------------------------------------------------------------------
create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

create or replace function private.is_approved_teacher()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'teacher' and teacher_status = 'approved'
  );
$$;

create or replace function private.teaches_subject(p_subject uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.teacher_subjects ts
    join public.profiles p on p.id = ts.teacher_id
    where ts.teacher_id = (select auth.uid()) and ts.subject_id = p_subject
      and p.role = 'teacher' and p.teacher_status = 'approved'
  );
$$;

create or replace function private.is_enrolled(p_subject uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.enrollments
    where student_id = (select auth.uid()) and subject_id = p_subject
  );
$$;

create or replace function private.teacher_sees_student(p_student uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.enrollments e
    join public.teacher_subjects ts on ts.subject_id = e.subject_id
    where e.student_id = p_student and ts.teacher_id = (select auth.uid())
  );
$$;

create or replace function private.can_view_lecture(p_lecture uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lectures l
    where l.id = p_lecture and (
      private.is_admin()
      or private.teaches_subject(l.subject_id)
      or (
        l.published and private.is_enrolled(l.subject_id) and (
          l.visibility = 'public'
          or exists (
            select 1 from public.lecture_access a
            left join public.profiles me on me.id = (select auth.uid())
            where a.lecture_id = l.id
              and (a.student_id = (select auth.uid()) or (a.section is not null and a.section = me.section))
          )
        )
      )
    )
  );
$$;

create or replace function private.can_manage_lecture(p_lecture uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lectures l
    where l.id = p_lecture and (private.is_admin() or (l.teacher_id = (select auth.uid()) and private.teaches_subject(l.subject_id)))
  );
$$;

create or replace function private.session_subject(p_session uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select subject_id from public.attendance_sessions where id = p_session;
$$;

create or replace function private.grade_item_subject(p_item uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select subject_id from public.grade_items where id = p_item;
$$;

create or replace function private.grade_item_published(p_item uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select published from public.grade_items where id = p_item), false);
$$;

revoke all on all functions in schema private from public;
grant execute on all functions in schema private to authenticated;

-- ---------------------------------------------------------------------
-- ط§ظ„ظ…ط´ط؛ظ„ط§طھ (Triggers)
-- ---------------------------------------------------------------------

-- ط¥ظ†ط´ط§ط، ظ…ظ„ظپ طھط¹ط±ظٹظپ طھظ„ظ‚ط§ط¦ظٹط§ظ‹ ط¹ظ†ط¯ ط£ظˆظ„ ط¯ط®ظˆظ„ ط¨ط­ط³ط§ط¨ Google
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- طھط­ط¯ظٹط« updated_at
create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();
create trigger lectures_touch before update on public.lectures
  for each row execute function private.touch_updated_at();

-- طھط³ط¬ظٹظ„ ط§ظ„ط·ظ„ط§ط¨ طھظ„ظ‚ط§ط¦ظٹط§ظ‹ ظپظٹ ط£ظٹ ظ…ط§ط¯ط© ط¬ط¯ظٹط¯ط© طھط¶ط§ظپ ظ„ظ…ط±ط­ظ„طھظ‡ظ…
create or replace function private.enroll_stage_students()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.enrollments (student_id, subject_id)
  select p.id, new.id from public.profiles p
  where p.role = 'student' and p.stage_id = new.stage_id
  on conflict do nothing;
  return new;
end;
$$;

create trigger subjects_auto_enroll after insert on public.subjects
  for each row execute function private.enroll_stage_students();

-- ط³ط¬ظ„ ط§ظ„طھط¯ظ‚ظٹظ‚: ظƒظ„ طھط¹ط¯ظٹظ„ ط¹ظ„ظ‰ ط§ظ„ط¯ط±ط¬ط§طھ ظˆط§ظ„ط­ط¶ظˆط±
create or replace function private.audit_row()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.audit_logs (actor_id, action, table_name, record, old_record)
  values (
    (select auth.uid()),
    tg_op,
    tg_table_name,
    case when tg_op = 'DELETE' then null else to_jsonb(new) end,
    case when tg_op = 'INSERT' then null else to_jsonb(old) end
  );
  return coalesce(new, old);
end;
$$;

create trigger grades_audit after insert or update or delete on public.grades
  for each row execute function private.audit_row();
create trigger attendance_audit after insert or update or delete on public.attendance_records
  for each row execute function private.audit_row();

-- ---------------------------------------------------------------------
-- ط¯ظˆط§ظ„ RPC ط¹ط§ظ…ط© (طھط³طھط¯ط¹ظ‰ ظ…ظ† ط§ظ„طھط·ط¨ظٹظ‚) â€” ظƒظ„ظ‡ط§ طھطھط­ظ‚ظ‚ ظ…ظ† auth.uid()
-- ---------------------------------------------------------------------

-- ط¥ظƒظ…ط§ظ„ ط§ظ„ط­ط³ط§ط¨ ظ„ط£ظˆظ„ ظ…ط±ط© (ط·ط§ظ„ط¨ ط£ظˆ ط£ط³طھط§ط°)
-- p_subjects: [{"stage_id": 3, "name": "Prosthodontics"}, ...]
create or replace function public.complete_onboarding(
  p_role           public.user_role,
  p_full_name      text,
  p_academic_title text default null,
  p_stage_id       smallint default null,
  p_section        text default null,
  p_subjects       jsonb default '[]'::jsonb
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_item jsonb;
  v_subject_id uuid;
  v_name text;
  v_stage smallint;
begin
  if v_uid is null then
    raise exception 'ط؛ظٹط± ظ…ط³ط¬ظ„ ط§ظ„ط¯ط®ظˆظ„' using errcode = '28000';
  end if;

  if exists (select 1 from public.profiles where id = v_uid and onboarded) then
    raise exception 'طھظ… ط¥ظƒظ…ط§ظ„ ط§ظ„ط­ط³ط§ط¨ ظ…ط³ط¨ظ‚ط§ظ‹';
  end if;

  if p_role = 'admin' then
    raise exception 'ظ„ط§ ظٹظ…ظƒظ† ط§ط®طھظٹط§ط± ط¯ظˆط± ط§ظ„ط¥ط¯ط§ط±ط©';
  end if;

  if char_length(coalesce(trim(p_full_name), '')) < 3 then
    raise exception 'ط§ظ„ط§ط³ظ… ظ‚طµظٹط± ط¬ط¯ط§ظ‹';
  end if;

  if p_role = 'student' then
    if p_stage_id is null then
      raise exception 'ظٹط¬ط¨ ط§ط®طھظٹط§ط± ط§ظ„ظ…ط±ط­ظ„ط©';
    end if;

    update public.profiles
       set role = 'student', full_name = trim(p_full_name), stage_id = p_stage_id,
           section = nullif(trim(p_section), ''), teacher_status = null, onboarded = true
     where id = v_uid;

    insert into public.enrollments (student_id, subject_id)
    select v_uid, s.id from public.subjects s where s.stage_id = p_stage_id
    on conflict do nothing;

  else
    if jsonb_array_length(coalesce(p_subjects, '[]'::jsonb)) = 0 then
      raise exception 'ظٹط¬ط¨ ط¥ط¶ط§ظپط© ظ…ط§ط¯ط© ظˆط§ط­ط¯ط© ط¹ظ„ظ‰ ط§ظ„ط£ظ‚ظ„';
    end if;

    update public.profiles
       set role = 'teacher', full_name = trim(p_full_name), academic_title = nullif(trim(p_academic_title), ''),
           teacher_status = 'pending', stage_id = null, section = null, onboarded = true
     where id = v_uid;

    for v_item in select * from jsonb_array_elements(p_subjects) loop
      v_name  := trim(v_item->>'name');
      v_stage := (v_item->>'stage_id')::smallint;
      if char_length(coalesce(v_name, '')) < 2 or v_stage is null then
        continue;
      end if;

      insert into public.subjects (stage_id, name, created_by)
      values (v_stage, v_name, v_uid)
      on conflict (stage_id, name) do update set name = excluded.name
      returning id into v_subject_id;

      insert into public.teacher_subjects (teacher_id, subject_id)
      values (v_uid, v_subject_id)
      on conflict do nothing;
    end loop;

    -- ط¥ط´ط¹ط§ط± ظ„ظ„ط¥ط¯ط§ط±ط©
    insert into public.notifications (user_id, title, body, link)
    select p.id, 'ط·ظ„ط¨ طھظˆط«ظٹظ‚ ط£ط³طھط§ط° ط¬ط¯ظٹط¯ (ط¨ط§ظ†طھط¸ط§ط± ظ…ظˆط§ظپظ‚ط© ط§ظ„ط¹ظ…ط§ط¯ط©)', trim(p_full_name) || ' ط¨ط§ظ†طھط¸ط§ط± ط§ظ„طھظˆط«ظٹظ‚', '/admin'
    from public.profiles p where p.role = 'admin';
  end if;
end;
$$;

-- ط§ظ„ظ…ظˆط§ظپظ‚ط© ط¹ظ„ظ‰ ط§ظ„ظ†ط³ط®ط© ط§ظ„ط­ط§ظ„ظٹط© ظ…ظ† ط³ظٹط§ط³ط© ط§ظ„ط§ط³طھط®ط¯ط§ظ…
create or replace function public.accept_current_policy()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'ط؛ظٹط± ظ…ط³ط¬ظ„ ط§ظ„ط¯ط®ظˆظ„' using errcode = '28000';
  end if;
  insert into public.policy_acceptances (user_id, policy_version_id)
  select v_uid, id from public.policy_versions where is_current
  on conflict do nothing;
end;
$$;

create or replace function public.has_accepted_current_policy()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.policy_acceptances a
    join public.policy_versions v on v.id = a.policy_version_id
    where a.user_id = (select auth.uid()) and v.is_current
  ) or not exists (select 1 from public.policy_versions where is_current);
$$;

-- طھظˆط«ظٹظ‚ / ط±ظپط¶ ط£ط³طھط§ط° (ظ„ظ„ط¥ط¯ط§ط±ط© ظپظ‚ط·)
create or replace function public.set_teacher_status(p_teacher uuid, p_status public.teacher_status)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'ط؛ظٹط± ظ…طµط±ط­' using errcode = '42501';
  end if;

  update public.profiles set teacher_status = p_status
   where id = p_teacher and role = 'teacher';

  insert into public.notifications (user_id, title, body, link)
  values (
    p_teacher,
    case when p_status = 'approved' then 'طھظ… طھظˆط«ظٹظ‚ ط­ط³ط§ط¨ظƒ ًںژ‰' else 'طھظ… ط±ظپط¶ ط·ظ„ط¨ ط§ظ„طھظˆط«ظٹظ‚' end,
    case when p_status = 'approved' then 'ظٹظ…ظƒظ†ظƒ ط§ظ„ط¢ظ† ط±ظپط¹ ط§ظ„ظ…ط­ط§ط¶ط±ط§طھ ظˆط¥ط¯ط§ط±ط© ط§ظ„ط­ط¶ظˆط± ظˆط§ظ„ط¯ط±ط¬ط§طھ' else 'ظٹط±ط¬ظ‰ ظ…ط±ط§ط¬ط¹ط© ط¹ظ…ط§ط¯ط© ط§ظ„ظƒظ„ظٹط©' end,
    '/teacher'
  );
end;
$$;

-- ط¥ط¶ط§ظپط© ظ…ط§ط¯ط© ط¬ط¯ظٹط¯ط© ظ„ظ„ط£ط³طھط§ط° ط¨ط¹ط¯ ط§ظ„طھط³ط¬ظٹظ„
create or replace function public.teacher_add_subject(p_stage_id smallint, p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_subject_id uuid;
begin
  if not exists (select 1 from public.profiles where id = v_uid and role = 'teacher') then
    raise exception 'ط؛ظٹط± ظ…طµط±ط­' using errcode = '42501';
  end if;
  if char_length(coalesce(trim(p_name), '')) < 2 then
    raise exception 'ط§ط³ظ… ط§ظ„ظ…ط§ط¯ط© ظ‚طµظٹط± ط¬ط¯ط§ظ‹';
  end if;

  insert into public.subjects (stage_id, name, created_by)
  values (p_stage_id, trim(p_name), v_uid)
  on conflict (stage_id, name) do update set name = excluded.name
  returning id into v_subject_id;

  insert into public.teacher_subjects (teacher_id, subject_id)
  values (v_uid, v_subject_id) on conflict do nothing;

  return v_subject_id;
end;
$$;

revoke execute on function public.complete_onboarding(public.user_role, text, text, smallint, text, jsonb) from public, anon;
revoke execute on function public.accept_current_policy() from public, anon;
revoke execute on function public.has_accepted_current_policy() from public, anon;
revoke execute on function public.set_teacher_status(uuid, public.teacher_status) from public, anon;
revoke execute on function public.teacher_add_subject(smallint, text) from public, anon;
grant execute on function public.complete_onboarding(public.user_role, text, text, smallint, text, jsonb) to authenticated;
grant execute on function public.accept_current_policy() to authenticated;
grant execute on function public.has_accepted_current_policy() to authenticated;
grant execute on function public.set_teacher_status(uuid, public.teacher_status) to authenticated;
grant execute on function public.teacher_add_subject(smallint, text) to authenticated;

-- ---------------------------------------------------------------------
-- ط§ظ„طµظ„ط§ط­ظٹط§طھ ط¹ظ„ظ‰ ط§ظ„ط¬ط¯ط§ظˆظ„ (Grants) + طھظپط¹ظٹظ„ RLS
-- ---------------------------------------------------------------------
alter table public.stages              enable row level security;
alter table public.subjects            enable row level security;
alter table public.profiles            enable row level security;
alter table public.teacher_subjects    enable row level security;
alter table public.enrollments         enable row level security;
alter table public.lectures            enable row level security;
alter table public.lecture_files       enable row level security;
alter table public.lecture_access      enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records  enable row level security;
alter table public.grade_items         enable row level security;
alter table public.grades              enable row level security;
alter table public.announcements       enable row level security;
alter table public.notifications       enable row level security;
alter table public.policy_versions     enable row level security;
alter table public.policy_acceptances  enable row level security;
alter table public.app_settings        enable row level security;
alter table public.audit_logs          enable row level security;

revoke all on all tables in schema public from anon, authenticated;

grant select on public.stages, public.policy_versions to anon, authenticated;
grant select on public.subjects, public.teacher_subjects, public.enrollments,
                public.app_settings, public.audit_logs, public.policy_acceptances to authenticated;
grant select, insert, update, delete on public.lectures, public.lecture_files, public.lecture_access,
                public.attendance_sessions, public.attendance_records,
                public.grade_items, public.grades, public.announcements to authenticated;
grant select, update on public.notifications to authenticated;
grant insert, update, delete on public.subjects, public.policy_versions, public.app_settings to authenticated;

-- profiles: ط§ظ„ظ…ط³طھط®ط¯ظ… ظٹط¹ط¯ظ‘ظ„ ط§ط³ظ…ظ‡ ظˆطµظˆط±طھظ‡ ظˆط´ط¹ط¨طھظ‡ ظپظ‚ط· â€” ط§ظ„ط¯ظˆط± ظˆط§ظ„طھظˆط«ظٹظ‚ ط¹ط¨ط± ط¯ظˆط§ظ„ RPC
grant select on public.profiles to authenticated;
grant update (full_name, avatar_url, section) on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- ط³ظٹط§ط³ط§طھ RLS
-- ---------------------------------------------------------------------

-- stages / policy_versions: ظ‚ط±ط§ط،ط© ظ„ظ„ط¬ظ…ظٹط¹
create policy "stages_read" on public.stages for select to anon, authenticated using (true);
create policy "policy_versions_read" on public.policy_versions for select to anon, authenticated using (true);
create policy "policy_versions_admin_write" on public.policy_versions for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- subjects
create policy "subjects_read" on public.subjects for select to authenticated using (true);
create policy "subjects_admin_write" on public.subjects for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- profiles
create policy "profiles_read" on public.profiles for select to authenticated using (
  id = (select auth.uid())
  or (select private.is_admin())
  or role = 'teacher'
  or private.teacher_sees_student(id)
);
create policy "profiles_update_own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- teacher_subjects
create policy "teacher_subjects_read" on public.teacher_subjects for select to authenticated using (true);

-- enrollments
create policy "enrollments_read" on public.enrollments for select to authenticated using (
  student_id = (select auth.uid())
  or (select private.is_admin())
  or private.teaches_subject(subject_id)
);

-- lectures
create policy "lectures_read" on public.lectures for select to authenticated
  using (private.can_view_lecture(id));
create policy "lectures_insert" on public.lectures for insert to authenticated
  with check (teacher_id = (select auth.uid()) and private.teaches_subject(subject_id));
create policy "lectures_update" on public.lectures for update to authenticated
  using (private.can_manage_lecture(id))
  with check (private.teaches_subject(subject_id) or (select private.is_admin()));
create policy "lectures_delete" on public.lectures for delete to authenticated
  using (private.can_manage_lecture(id));

-- lecture_files
create policy "lecture_files_read" on public.lecture_files for select to authenticated
  using (private.can_view_lecture(lecture_id));
create policy "lecture_files_write" on public.lecture_files for all to authenticated
  using (private.can_manage_lecture(lecture_id)) with check (private.can_manage_lecture(lecture_id));

-- lecture_access
create policy "lecture_access_read" on public.lecture_access for select to authenticated
  using (student_id = (select auth.uid()) or private.can_manage_lecture(lecture_id));
create policy "lecture_access_write" on public.lecture_access for all to authenticated
  using (private.can_manage_lecture(lecture_id)) with check (private.can_manage_lecture(lecture_id));

-- attendance_sessions (ط§ظ„ط·ط§ظ„ط¨ ظ„ط§ ظٹط±ظ‰ qr_secret ط¹ط¨ط± ط¹ظ…ظˆط¯ ظ…ط­ظ…ظٹ â€” ط§ظ†ط¸ط± ط§ظ„ظ…ظ„ط§ط­ط¸ط© ط£ط¯ظ†ط§ظ‡)
create policy "attendance_sessions_read" on public.attendance_sessions for select to authenticated using (
  private.teaches_subject(subject_id) or (select private.is_admin()) or private.is_enrolled(subject_id)
);
create policy "attendance_sessions_write" on public.attendance_sessions for all to authenticated
  using (private.teaches_subject(subject_id))
  with check (teacher_id = (select auth.uid()) and private.teaches_subject(subject_id));

-- attendance_records
create policy "attendance_records_read" on public.attendance_records for select to authenticated using (
  student_id = (select auth.uid())
  or (select private.is_admin())
  or private.teaches_subject(private.session_subject(session_id))
);
create policy "attendance_records_write" on public.attendance_records for all to authenticated
  using (private.teaches_subject(private.session_subject(session_id)))
  with check (private.teaches_subject(private.session_subject(session_id)));

-- grade_items
create policy "grade_items_read" on public.grade_items for select to authenticated using (
  private.teaches_subject(subject_id) or (select private.is_admin())
  or (published and private.is_enrolled(subject_id))
);
create policy "grade_items_write" on public.grade_items for all to authenticated
  using (private.teaches_subject(subject_id)) with check (private.teaches_subject(subject_id));

-- grades
create policy "grades_read" on public.grades for select to authenticated using (
  (student_id = (select auth.uid()) and private.grade_item_published(grade_item_id))
  or (select private.is_admin())
  or private.teaches_subject(private.grade_item_subject(grade_item_id))
);
create policy "grades_write" on public.grades for all to authenticated
  using (private.teaches_subject(private.grade_item_subject(grade_item_id)))
  with check (private.teaches_subject(private.grade_item_subject(grade_item_id)));

-- announcements
create policy "announcements_read" on public.announcements for select to authenticated using (
  subject_id is null or private.is_enrolled(subject_id) or private.teaches_subject(subject_id) or (select private.is_admin())
);
create policy "announcements_write" on public.announcements for all to authenticated
  using (author_id = (select auth.uid()) or (select private.is_admin()))
  with check (
    author_id = (select auth.uid())
    and ((select private.is_admin()) or (subject_id is not null and private.teaches_subject(subject_id)))
  );

-- notifications
create policy "notifications_own" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "notifications_mark_read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- policy_acceptances
create policy "policy_acceptances_read" on public.policy_acceptances for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));

-- app_settings
create policy "app_settings_read" on public.app_settings for select to authenticated using (true);
create policy "app_settings_admin" on public.app_settings for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- audit_logs: ط§ظ„ط¥ط¯ط§ط±ط© ظپظ‚ط·
create policy "audit_logs_admin" on public.audit_logs for select to authenticated
  using ((select private.is_admin()));

-- ط¥ط®ظپط§ط، ط±ظ…ط² QR ط¹ظ† ط§ظ„ط·ظ„ط§ط¨: طµظ„ط§ط­ظٹط© ط¹ظ„ظ‰ ظ…ط³طھظˆظ‰ ط§ظ„ط£ط¹ظ…ط¯ط©
revoke select on public.attendance_sessions from authenticated;
grant select (id, subject_id, teacher_id, title, is_practical, section, session_date, is_open, opened_at, closed_at)
  on public.attendance_sessions to authenticated;

-- ---------------------------------------------------------------------
-- ط§ظ„طھط®ط²ظٹظ†: ط­ط§ظˆظٹط© ط®ط§طµط© ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ…ط­ط§ط¶ط±ط§طھ â€” ط§ظ„ظ…ط³ط§ط±: {subject_id}/{lecture_id}/{file}
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('lectures', 'lectures', false, 209715200)  -- 200MB
on conflict (id) do nothing;

create policy "lectures_bucket_read" on storage.objects for select to authenticated using (
  bucket_id = 'lectures'
  and private.can_view_lecture(((storage.foldername(name))[2])::uuid)
);
create policy "lectures_bucket_insert" on storage.objects for insert to authenticated with check (
  bucket_id = 'lectures'
  and private.teaches_subject(((storage.foldername(name))[1])::uuid)
);
create policy "lectures_bucket_update" on storage.objects for update to authenticated using (
  bucket_id = 'lectures'
  and private.teaches_subject(((storage.foldername(name))[1])::uuid)
);
create policy "lectures_bucket_delete" on storage.objects for delete to authenticated using (
  bucket_id = 'lectures'
  and private.teaches_subject(((storage.foldername(name))[1])::uuid)
);

-- ---------------------------------------------------------------------
-- ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ظˆظ„ظٹط©
-- ---------------------------------------------------------------------
insert into public.stages (id, name) values
  (1, 'ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط£ظˆظ„ظ‰'),
  (2, 'ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ†ظٹط©'),
  (3, 'ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ„ط«ط©'),
  (4, 'ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط±ط§ط¨ط¹ط©'),
  (5, 'ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط®ط§ظ…ط³ط©');

insert into public.subjects (stage_id, name, has_practical) values
  (1, 'ط§ظ„طھط´ط±ظٹط­ ط§ظ„ط¹ط§ظ…', true),
  (1, 'ط¹ظ„ظ… ط§ظ„ط£ط­ظٹط§ط،', true),
  (1, 'ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط·ط¨ظٹط©', true),
  (1, 'ط§ظ„ظپظٹط²ظٹط§ط، ط§ظ„ط·ط¨ظٹط©', true),
  (1, 'طھط´ط±ظٹط­ ط§ظ„ط£ط³ظ†ط§ظ†', true),
  (2, 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ط¹ط§ظ…', true),
  (2, 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ظپظ…ظˆظٹط©', true),
  (2, 'ط§ظ„ظپط³ظ„ط¬ط©', true),
  (2, 'ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط­ظٹط§طھظٹط©', true),
  (2, 'ط§ظ„ظ…ظˆط§ط¯ ط§ظ„ط³ظ†ظٹط©', true),
  (2, 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ (ظ…ط§ ظ‚ط¨ظ„ ط§ظ„ط³ط±ظٹط±ظٹ)', true),
  (3, 'ط¹ظ„ظ… ط§ظ„ط£ظ…ط±ط§ط¶ ط§ظ„ط¹ط§ظ…', true),
  (3, 'ط§ظ„ط£ط­ظٹط§ط، ط§ظ„ظ…ط¬ظ‡ط±ظٹط©', true),
  (3, 'ط¹ظ„ظ… ط§ظ„ط£ط¯ظˆظٹط©', true),
  (3, 'ط§ظ„ط­ط´ظˆط§طھ (ظ…ط§ ظ‚ط¨ظ„ ط§ظ„ط³ط±ظٹط±ظٹ)', true),
  (3, 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ', true),
  (3, 'ط§ظ„ط£ط´ط¹ط© ط§ظ„ظپظ…ظˆظٹط©', true),
  (4, 'ط¬ط±ط§ط­ط© ط§ظ„ظپظ…', true),
  (4, 'ط£ظ…ط±ط§ط¶ ط§ظ„ظپظ…', true),
  (4, 'طھظ‚ظˆظٹظ… ط§ظ„ط£ط³ظ†ط§ظ†', true),
  (4, 'ط·ط¨ ط£ط³ظ†ط§ظ† ط§ظ„ط£ط·ظپط§ظ„', true),
  (4, 'ط£ظ…ط±ط§ط¶ ط§ظ„ظ„ط«ط©', true),
  (4, 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ', true),
  (4, 'ط§ظ„ط­ط´ظˆط§طھ ظˆط¹ظ„ط§ط¬ ط§ظ„ط¬ط°ظˆط±', true),
  (4, 'ط§ظ„ط·ط¨ ط§ظ„ط¹ط§ظ…', false),
  (4, 'ط§ظ„ط¬ط±ط§ط­ط© ط§ظ„ط¹ط§ظ…ط©', false),
  (5, 'ط¬ط±ط§ط­ط© ط§ظ„ظپظ…', true),
  (5, 'طھظ‚ظˆظٹظ… ط§ظ„ط£ط³ظ†ط§ظ†', true),
  (5, 'ط·ط¨ ط£ط³ظ†ط§ظ† ط§ظ„ط£ط·ظپط§ظ„', true),
  (5, 'ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ† ط§ظ„ظˆظ‚ط§ط¦ظٹ', true),
  (5, 'ط£ظ…ط±ط§ط¶ ط§ظ„ظ„ط«ط©', true),
  (5, 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ', true),
  (5, 'ط§ظ„ط­ط´ظˆط§طھ ظˆط¹ظ„ط§ط¬ ط§ظ„ط¬ط°ظˆط±', true),
  (5, 'ط·ط¨ ط§ظ„ظپظ…', true);

insert into public.policy_versions (version, summary, is_current) values
  ('1.0', 'ط§ظ„ط¥طµط¯ط§ط± ط§ظ„ط£ظˆظ„ ظ…ظ† ط³ظٹط§ط³ط© ط§ظ„ط§ط³طھط®ط¯ط§ظ… ظˆط§ظ„ط®طµظˆطµظٹط© ظ„ظ…ظ†طµط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ†', true);

insert into public.app_settings (key, value) values
  -- ط¹ط¯ط¯ ط§ظ„ط؛ظٹط§ط¨ط§طھ ظپظٹ ط§ظ„ظ…ط§ط¯ط©: 3 = ط¥ظ†ط°ط§ط± ط£ظˆظ„ظٹطŒ 6 = ط¥ظ†ط°ط§ط± ظ†ظ‡ط§ط¦ظٹ
  ('absence_thresholds', '{"first_warning": 3, "final_warning": 6}'::jsonb),
  ('institution', '{"university": "ط¬ط§ظ…ط¹ط© ط£ظ‡ظ„ ط§ظ„ط¨ظٹطھ", "college": "ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ†", "platform": "ط·ط¨ظٹط©"}'::jsonb),
  ('sections', '["A", "B", "C", "D"]'::jsonb);

-- =====================================================================
--  ظ…ظ†طµط© ط·ط¨ظٹط© â€” ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ† / ط¬ط§ظ…ط¹ط© ط£ظ‡ظ„ ط§ظ„ط¨ظٹطھ â€” ظ…ظ‚ط¯ظ…ط© ظ…ظ† ط´ط±ظƒط© FRD
--  Migration 0002: ط¯ظˆط§ظ„ QR ظ„ظ„ط­ط¶ظˆط± + ط¥ط´ط¹ط§ط±ط§طھ ط§ظ„ط¥ط¹ظ„ط§ظ†ط§طھ ظˆط¥ظ†ط°ط§ط±ط§طھ ط§ظ„ط؛ظٹط§ط¨
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) طھظˆظ„ظٹط¯ ط±ظ…ط² QR ظ…طھط؛ظٹظ‘ط± ظƒظ„ 15 ط«ط§ظ†ظٹط© ظ„ظ„ط£ط³طھط§ط°
-- ---------------------------------------------------------------------
create or replace function public.get_session_qr_token(p_session uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid        uuid := (select auth.uid());
  v_subject_id uuid;
  v_is_open    boolean;
  v_secret     text;
  v_now        bigint;
  v_slot       bigint;
  v_expires_in integer;
  v_token      text;
begin
  if v_uid is null then
    raise exception 'ط؛ظٹط± ظ…ط³ط¬ظ„ ط§ظ„ط¯ط®ظˆظ„' using errcode = '28000';
  end if;

  select subject_id, is_open, qr_secret
    into v_subject_id, v_is_open, v_secret
    from public.attendance_sessions
   where id = p_session;

  if v_subject_id is null then
    raise exception 'ط¬ظ„ط³ط© ط§ظ„ط­ط¶ظˆط± ط؛ظٹط± ظ…ظˆط¬ظˆط¯ط©';
  end if;

  if not private.teaches_subject(v_subject_id) and not private.is_admin() then
    raise exception 'ط؛ظٹط± ظ…طµط±ط­ ظ„ظƒ ط¨ط¹ط±ط¶ ط±ظ…ط² ظ‡ط°ظ‡ ط§ظ„ط¬ظ„ط³ط©' using errcode = '42501';
  end if;

  if not v_is_open then
    raise exception 'ط¬ظ„ط³ط© ط§ظ„ط­ط¶ظˆط± ظ…ط؛ظ„ظ‚ط© ط­ط§ظ„ظٹط§ظ‹';
  end if;

  v_now        := extract(epoch from now())::bigint;
  v_slot       := v_now / 15;
  v_expires_in := (15 - (v_now % 15))::integer;
  v_token      := left(encode(hmac(convert_to(p_session::text || ':' || v_slot::text, 'utf8'), convert_to(v_secret, 'utf8'), 'sha256'), 'hex'), 12);

  return jsonb_build_object(
    'token', v_token,
    'expires_in', v_expires_in,
    'slot', v_slot
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 2) طھط³ط¬ظٹظ„ ط­ط¶ظˆط± ط§ظ„ط·ط§ظ„ط¨ ط¹ط¨ط± ط±ط§ط¨ط·/ظ…ط³ط­ QR
-- ---------------------------------------------------------------------
create or replace function public.submit_qr_attendance(p_session uuid, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid             uuid := (select auth.uid());
  v_subject_id      uuid;
  v_title           text;
  v_session_section text;
  v_is_open         boolean;
  v_secret          text;
  v_subject_name    text;
  v_student_section text;
  v_student_role    public.user_role;
  v_now             bigint;
  v_slot            bigint;
  v_tok_curr        text;
  v_tok_prev        text;
  v_clean           text := lower(trim(coalesce(p_token, '')));
begin
  if v_uid is null then
    raise exception 'ظٹط¬ط¨ طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ط£ظˆظ„ط§ظ‹' using errcode = '28000';
  end if;

  select role, section
    into v_student_role, v_student_section
    from public.profiles
   where id = v_uid;

  if v_student_role is distinct from 'student' then
    raise exception 'طھط³ط¬ظٹظ„ ط§ظ„ط­ط¶ظˆط± ط¨ط§ظ„ط±ظ…ط² ظ…ط®طµطµ ظ„ظ„ط·ظ„ط§ط¨ ظپظ‚ط·';
  end if;

  select s.subject_id, s.title, s.section, s.is_open, s.qr_secret, sub.name
    into v_subject_id, v_title, v_session_section, v_is_open, v_secret, v_subject_name
    from public.attendance_sessions s
    join public.subjects sub on sub.id = s.subject_id
   where s.id = p_session;

  if v_subject_id is null then
    raise exception 'ط¬ظ„ط³ط© ط§ظ„ط­ط¶ظˆط± ط؛ظٹط± ظ…ظˆط¬ظˆط¯ط©';
  end if;

  if not v_is_open then
    raise exception 'طھظ… ط¥ط؛ظ„ط§ظ‚ ط¬ظ„ط³ط© ط§ظ„ط­ط¶ظˆط± ظ…ظ† ظ‚ط¨ظ„ ط§ظ„ط£ط³طھط§ط°';
  end if;

  if not private.is_enrolled(v_subject_id) then
    raise exception 'ط£ظ†طھ ط؛ظٹط± ظ…ط³ط¬ظ‘ظ„ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ظ…ط§ط¯ط©';
  end if;

  if v_session_section is not null and v_student_section is distinct from v_session_section then
    raise exception 'ظ‡ط°ظ‡ ط§ظ„ط¬ظ„ط³ط© ظ…ط®طµطµط© ظ„ط´ط¹ط¨ط© % ظپظ‚ط·', v_session_section;
  end if;

  v_now      := extract(epoch from now())::bigint;
  v_slot     := v_now / 15;
  v_tok_curr := left(encode(hmac(convert_to(p_session::text || ':' || v_slot::text, 'utf8'), convert_to(v_secret, 'utf8'), 'sha256'), 'hex'), 12);
  v_tok_prev := left(encode(hmac(convert_to(p_session::text || ':' || (v_slot - 1)::text, 'utf8'), convert_to(v_secret, 'utf8'), 'sha256'), 'hex'), 12);

  if v_clean <> v_tok_curr and v_clean <> v_tok_prev then
    raise exception 'ط±ظ…ط² ط§ظ„ط­ط¶ظˆط± ظ…ظ†طھظ‡ظٹ ط§ظ„طµظ„ط§ط­ظٹط© ط£ظˆ ط؛ظٹط± طµط­ظٹط­طŒ ط§ظ…ط³ط­ ط§ظ„ط±ظ…ط² ط§ظ„ط¸ط§ظ‡ط± ط­ط§ظ„ظٹط§ظ‹';
  end if;

  insert into public.attendance_records (session_id, student_id, status, method, recorded_by, recorded_at)
  values (p_session, v_uid, 'present', 'qr', v_uid, now())
  on conflict (session_id, student_id)
  do update set status = 'present', method = 'qr', recorded_by = v_uid, recorded_at = now();

  return jsonb_build_object(
    'ok', true,
    'session_title', v_title,
    'subject_name', v_subject_name
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 3) طھط³ط¬ظٹظ„ ط­ط¶ظˆط± ط§ظ„ط·ط§ظ„ط¨ ط¨ظƒطھط§ط¨ط© ط§ظ„ط±ظ…ط² ظ…ط¨ط§ط´ط±ط© (12 ط­ط±ظپط§ظ‹)
-- ---------------------------------------------------------------------
create or replace function public.submit_code_attendance(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid             uuid := (select auth.uid());
  v_clean           text := lower(trim(coalesce(p_code, '')));
  v_student_section text;
  v_student_role    public.user_role;
  v_now             bigint := extract(epoch from now())::bigint;
  v_slot            bigint := v_now / 15;
  rec               record;
  v_tok_curr        text;
  v_tok_prev        text;
begin
  if v_uid is null then
    raise exception 'ظٹط¬ط¨ طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ط£ظˆظ„ط§ظ‹' using errcode = '28000';
  end if;

  if char_length(v_clean) < 6 then
    raise exception 'ظٹط±ط¬ظ‰ ط¥ط¯ط®ط§ظ„ ط±ظ…ط² ط§ظ„ط­ط¶ظˆط± ظƒط§ظ…ظ„ط§ظ‹';
  end if;

  select role, section
    into v_student_role, v_student_section
    from public.profiles
   where id = v_uid;

  if v_student_role is distinct from 'student' then
    raise exception 'طھط³ط¬ظٹظ„ ط§ظ„ط­ط¶ظˆط± ط¨ط§ظ„ط±ظ…ط² ظ…ط®طµطµ ظ„ظ„ط·ظ„ط§ط¨ ظپظ‚ط·';
  end if;

  for rec in
    select s.id as session_id, s.subject_id, s.title, s.section, s.qr_secret, sub.name as subject_name
      from public.attendance_sessions s
      join public.subjects sub on sub.id = s.subject_id
      join public.enrollments e on e.subject_id = s.subject_id and e.student_id = v_uid
     where s.is_open = true
  loop
    v_tok_curr := left(encode(hmac(convert_to(rec.session_id::text || ':' || v_slot::text, 'utf8'), convert_to(rec.qr_secret, 'utf8'), 'sha256'), 'hex'), 12);
    v_tok_prev := left(encode(hmac(convert_to(rec.session_id::text || ':' || (v_slot - 1)::text, 'utf8'), convert_to(rec.qr_secret, 'utf8'), 'sha256'), 'hex'), 12);

    if v_clean = v_tok_curr or v_clean = v_tok_prev then
      if rec.section is not null and v_student_section is distinct from rec.section then
        raise exception 'ظ‡ط°ظ‡ ط§ظ„ط¬ظ„ط³ط© ظ…ط®طµطµط© ظ„ط´ط¹ط¨ط© % ظپظ‚ط·', rec.section;
      end if;

      insert into public.attendance_records (session_id, student_id, status, method, recorded_by, recorded_at)
      values (rec.session_id, v_uid, 'present', 'qr', v_uid, now())
      on conflict (session_id, student_id)
      do update set status = 'present', method = 'qr', recorded_by = v_uid, recorded_at = now();

      return jsonb_build_object(
        'ok', true,
        'session_title', rec.title,
        'subject_name', rec.subject_name
      );
    end if;
  end loop;

  raise exception 'ط±ظ…ط² ط§ظ„ط­ط¶ظˆط± ط؛ظٹط± طµط­ظٹط­ ط£ظˆ ظ…ظ†طھظ‡ظٹ ط§ظ„طµظ„ط§ط­ظٹط© ط£ظˆ ظ„ط§ طھظˆط¬ط¯ ط¬ظ„ط³ط© ظ…ظپطھظˆط­ط©';
end;
$$;

revoke execute on function public.get_session_qr_token(uuid) from public, anon;
revoke execute on function public.submit_qr_attendance(uuid, text) from public, anon;
revoke execute on function public.submit_code_attendance(text) from public, anon;
grant execute on function public.get_session_qr_token(uuid) to authenticated;
grant execute on function public.submit_qr_attendance(uuid, text) to authenticated;
grant execute on function public.submit_code_attendance(text) to authenticated;

-- ---------------------------------------------------------------------
-- 4) ط¥ط´ط¹ط§ط±ط§طھ طھظ„ظ‚ط§ط¦ظٹط© ط¹ظ†ط¯ ظ†ط´ط± ط¥ط¹ظ„ط§ظ† ط¬ط¯ظٹط¯
-- ---------------------------------------------------------------------
create or replace function private.notify_on_announcement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub_name text;
begin
  if new.subject_id is not null then
    select name into v_sub_name from public.subjects where id = new.subject_id;
    insert into public.notifications (user_id, title, body, link)
    select e.student_id,
           coalesce(v_sub_name, 'ط¥ط¹ظ„ط§ظ† ظ…ط§ط¯ط©') || ': ' || new.title,
           left(new.body, 140),
           '/student/subjects/' || new.subject_id::text
      from public.enrollments e
     where e.subject_id = new.subject_id;
  elsif new.stage_id is not null then
    insert into public.notifications (user_id, title, body, link)
    select p.id,
           'ط¥ط¹ظ„ط§ظ† ظ…ط±ط­ظ„ط©: ' || new.title,
           left(new.body, 140),
           '/student'
      from public.profiles p
     where p.role = 'student' and p.stage_id = new.stage_id;
  else
    insert into public.notifications (user_id, title, body, link)
    select p.id,
           'ط¥ط¹ظ„ط§ظ† ظ…ظ† ط§ظ„ط¹ظ…ط§ط¯ط©: ' || new.title,
           left(new.body, 140),
           '/student'
      from public.profiles p
     where p.role = 'student';
  end if;

  return new;
end;
$$;

drop trigger if exists announcements_notify on public.announcements;
create trigger announcements_notify
  after insert on public.announcements
  for each row execute function private.notify_on_announcement();

-- ---------------------------------------------------------------------
-- 5) ط¥ط´ط¹ط§ط±ط§طھ طھظ„ظ‚ط§ط¦ظٹط© ط¹ظ†ط¯ ط¨ظ„ظˆط؛ ط­ط¯ ط§ظ„ط¥ظ†ط°ط§ط± ط§ظ„ط£ظˆظ„ظٹ ط£ظˆ ط§ظ„ظ†ظ‡ط§ط¦ظٹ ظ„ظ„ط؛ظٹط§ط¨
-- ---------------------------------------------------------------------
create or replace function private.notify_absence_warning()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_subject_id   uuid;
  v_subject_name text;
  v_absent_count integer;
  v_first        integer := 3;
  v_final        integer := 6;
  v_settings     jsonb;
begin
  if new.status <> 'absent' then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.status = 'absent' then
    return new;
  end if;

  select s.subject_id, sub.name
    into v_subject_id, v_subject_name
    from public.attendance_sessions s
    join public.subjects sub on sub.id = s.subject_id
   where s.id = new.session_id;

  if v_subject_id is null then
    return new;
  end if;

  select value into v_settings from public.app_settings where key = 'absence_thresholds';
  if v_settings is not null then
    v_first := coalesce((v_settings->>'first_warning')::integer, 3);
    v_final := coalesce((v_settings->>'final_warning')::integer, 6);
  end if;

  select count(*)::integer
    into v_absent_count
    from public.attendance_records ar
    join public.attendance_sessions ses on ses.id = ar.session_id
   where ar.student_id = new.student_id
     and ses.subject_id = v_subject_id
     and ar.status = 'absent';

  if v_absent_count = v_final then
    insert into public.notifications (user_id, title, body, link)
    values (
      new.student_id,
      'âڑ ï¸ڈ ط¥ظ†ط°ط§ط± ظ†ظ‡ط§ط¦ظٹ ط¨ط§ظ„ط؛ظٹط§ط¨',
      'ط¨ظ„ط؛ ط¹ط¯ط¯ ط؛ظٹط§ط¨ط§طھظƒ ظپظٹ ظ…ط§ط¯ط© ' || v_subject_name || ' (' || v_absent_count || ') ط؛ظٹط§ط¨ط§طھ (ط§ظ„ط­ط¯ ط§ظ„ظ†ظ‡ط§ط¦ظٹ ' || v_final || ').',
      '/student/absences'
    );
  elsif v_absent_count = v_first then
    insert into public.notifications (user_id, title, body, link)
    values (
      new.student_id,
      'âڑ ï¸ڈ ط¥ظ†ط°ط§ط± ط£ظˆظ„ظٹ ط¨ط§ظ„ط؛ظٹط§ط¨',
      'ط¨ظ„ط؛ ط¹ط¯ط¯ ط؛ظٹط§ط¨ط§طھظƒ ظپظٹ ظ…ط§ط¯ط© ' || v_subject_name || ' (' || v_absent_count || ') ط؛ظٹط§ط¨ط§طھ (ط§ظ„ط¥ظ†ط°ط§ط± ط§ظ„ط£ظˆظ„ظٹ ' || v_first || ').',
      '/student/absences'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists attendance_absence_notify on public.attendance_records;
create trigger attendance_absence_notify
  after insert or update of status on public.attendance_records
  for each row execute function private.notify_absence_warning();
-- =====================================================================
--  ظ…ظ†طµط© ط·ط¨ظٹط© â€” ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ† / ط¬ط§ظ…ط¹ط© ط£ظ‡ظ„ ط§ظ„ط¨ظٹطھ â€” ظ…ظ‚ط¯ظ…ط© ظ…ظ† ط´ط±ظƒط© FRD
--  Migration 0003: ط¯ط¹ظ… ط±ظ‚ظ… ط§ظ„ظ‡ط§طھظپ (ط­ظپط¸ظ‡ ظپظٹ ط§ظ„ظ…ظ„ظپ ط§ظ„ط´ط®طµظٹ + ط§ظ„ط¯ط®ظˆظ„ ط¨ط±ظ…ط² SMS)
-- =====================================================================

alter table public.profiles
  add column if not exists phone text;

create index if not exists profiles_phone_idx on public.profiles(phone);

grant update (phone) on public.profiles to authenticated;

-- طھط­ط¯ظٹط« ط¯ط§ظ„ط© ط¥ظ†ط´ط§ط، ط§ظ„ظ…ط³طھط®ط¯ظ… ظ„طھط¯ط¹ظ… طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ط¨ط±ظ‚ظ… ط§ظ„ظ‡ط§طھظپ ط£ظٹط¶ط§ظ‹
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, phone, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.phone, new.raw_user_meta_data->>'phone'),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- طھط­ط¯ظٹط« ط¯ط§ظ„ط© ط¥ظƒظ…ط§ظ„ ط§ظ„ط­ط³ط§ط¨ ظ„ظ‚ط¨ظˆظ„ ط±ظ‚ظ… ط§ظ„ظ‡ط§طھظپ
drop function if exists public.complete_onboarding(public.user_role, text, text, smallint, text, jsonb);

create or replace function public.complete_onboarding(
  p_role           public.user_role,
  p_full_name      text,
  p_academic_title text default null,
  p_stage_id       smallint default null,
  p_section        text default null,
  p_subjects       jsonb default '[]'::jsonb,
  p_phone          text default null
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_item jsonb;
  v_subject_id uuid;
  v_name text;
  v_stage smallint;
begin
  if v_uid is null then
    raise exception 'ط؛ظٹط± ظ…ط³ط¬ظ„ ط§ظ„ط¯ط®ظˆظ„' using errcode = '28000';
  end if;

  if exists (select 1 from public.profiles where id = v_uid and onboarded) then
    raise exception 'طھظ… ط¥ظƒظ…ط§ظ„ ط§ظ„ط­ط³ط§ط¨ ظ…ط³ط¨ظ‚ط§ظ‹';
  end if;

  if p_role = 'admin' then
    raise exception 'ظ„ط§ ظٹظ…ظƒظ† ط§ط®طھظٹط§ط± ط¯ظˆط± ط§ظ„ط¥ط¯ط§ط±ط©';
  end if;

  if char_length(coalesce(trim(p_full_name), '')) < 3 then
    raise exception 'ط§ظ„ط§ط³ظ… ظ‚طµظٹط± ط¬ط¯ط§ظ‹';
  end if;

  if p_role = 'student' then
    if p_stage_id is null then
      raise exception 'ظٹط¬ط¨ ط§ط®طھظٹط§ط± ط§ظ„ظ…ط±ط­ظ„ط©';
    end if;

    update public.profiles
       set role = 'student',
           full_name = trim(p_full_name),
           phone = coalesce(nullif(trim(p_phone), ''), phone),
           stage_id = p_stage_id,
           section = nullif(trim(p_section), ''),
           teacher_status = null,
           onboarded = true
     where id = v_uid;

    insert into public.enrollments (student_id, subject_id)
    select v_uid, s.id from public.subjects s where s.stage_id = p_stage_id
    on conflict do nothing;

  else
    if jsonb_array_length(coalesce(p_subjects, '[]'::jsonb)) = 0 then
      raise exception 'ظٹط¬ط¨ ط¥ط¶ط§ظپط© ظ…ط§ط¯ط© ظˆط§ط­ط¯ط© ط¹ظ„ظ‰ ط§ظ„ط£ظ‚ظ„';
    end if;

    update public.profiles
       set role = 'teacher',
           full_name = trim(p_full_name),
           phone = coalesce(nullif(trim(p_phone), ''), phone),
           academic_title = nullif(trim(p_academic_title), ''),
           teacher_status = 'pending',
           stage_id = null,
           section = null,
           onboarded = true
     where id = v_uid;

    for v_item in select * from jsonb_array_elements(p_subjects) loop
      v_name  := trim(v_item->>'name');
      v_stage := (v_item->>'stage_id')::smallint;
      if char_length(coalesce(v_name, '')) < 2 or v_stage is null then
        continue;
      end if;

      insert into public.subjects (stage_id, name, created_by)
      values (v_stage, v_name, v_uid)
      on conflict (stage_id, name) do update set name = excluded.name
      returning id into v_subject_id;

      insert into public.teacher_subjects (teacher_id, subject_id)
      values (v_uid, v_subject_id)
      on conflict do nothing;
    end loop;

    insert into public.notifications (user_id, title, body, link)
    select p.id, 'ط·ظ„ط¨ طھظˆط«ظٹظ‚ ط£ط³طھط§ط° ط¬ط¯ظٹط¯ (ط¨ط§ظ†طھط¸ط§ط± ظ…ظˆط§ظپظ‚ط© ط§ظ„ط¹ظ…ط§ط¯ط©)', trim(p_full_name) || ' ط¨ط§ظ†طھط¸ط§ط± ط§ظ„طھظˆط«ظٹظ‚', '/admin'
    from public.profiles p where p.role = 'admin';
  end if;
end;
$$;

revoke execute on function public.complete_onboarding(public.user_role, text, text, smallint, text, jsonb, text) from public, anon;
grant execute on function public.complete_onboarding(public.user_role, text, text, smallint, text, jsonb, text) to authenticated;
-- =====================================================================
--  ظ…ظ†طµط© ط·ط¨ظٹط© â€” ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ† / ط¬ط§ظ…ط¹ط© ط£ظ‡ظ„ ط§ظ„ط¨ظٹطھ â€” ظ…ظ‚ط¯ظ…ط© ظ…ظ† ط´ط±ظƒط© FRD
--  Migration 0004: ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط­ط³ط§ط¨ ط§ظ„ظ…طھظƒط§ظ…ظ„ط© + ط§ظ„طµظˆط±ط© ط§ظ„ط´ط®طµظٹط© + ظ…ط²ط§ظ…ظ†ط© ط§ظ„ظ‡ط§طھظپ
-- =====================================================================

alter table public.profiles
  add column if not exists bio text,
  add column if not exists notification_prefs jsonb not null default '{"announcements": true, "grades": true, "attendance": true}'::jsonb;

grant update (academic_title, bio, notification_prefs) on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- 1) طھط­ط¯ظٹط« ط§ظ„ظ…ظ„ظپ ط§ظ„ط´ط®طµظٹ ظˆظ…ط²ط§ظ…ظ†ط© ط±ظ‚ظ… ط§ظ„ظ‡ط§طھظپ ظ…ط¹ ظ…ط¹ط±ظ‘ظپ ط§ظ„ط¯ط®ظˆظ„ ط§ظ„ظ‡ط§طھظپظٹ
-- ---------------------------------------------------------------------
create or replace function public.update_my_profile(
  p_full_name          text,
  p_phone              text default null,
  p_academic_title     text default null,
  p_section            text default null,
  p_stage_id           smallint default null,
  p_bio                text default null,
  p_notification_prefs jsonb default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        uuid := (select auth.uid());
  v_role       public.user_role;
  v_old_stage  smallint;
  v_auth_email text;
  v_clean_ph   text := nullif(trim(coalesce(p_phone, '')), '');
  v_digits     text;
  v_new_email  text;
begin
  if v_uid is null then
    raise exception 'ط؛ظٹط± ظ…ط³ط¬ظ„ ط§ظ„ط¯ط®ظˆظ„' using errcode = '28000';
  end if;

  if char_length(coalesce(trim(p_full_name), '')) < 3 then
    raise exception 'ط§ظ„ط§ط³ظ… ط§ظ„ظƒط§ظ…ظ„ ظٹط¬ط¨ ط£ظ† ظٹظƒظˆظ† 3 ط£ط­ط±ظپ ط¹ظ„ظ‰ ط§ظ„ط£ظ‚ظ„';
  end if;

  select role, stage_id into v_role, v_old_stage
    from public.profiles
   where id = v_uid;

  -- ط¥ط°ط§ ظƒط§ظ† ط§ظ„ط­ط³ط§ط¨ ظ…ط³ط¬ظ„ط§ظ‹ ط¨ط±ظ‚ظ… ط§ظ„ظ‡ط§طھظپطŒ ظ†ط²ظژط§ظ…ظ† ط§ظ„ط¨ط±ظٹط¯ ط§ظ„ط¯ط§ط®ظ„ظٹ ط§ظ„ظ…ظˆظ„ظ‘ط¯ ظ…ط¹ ط§ظ„ط±ظ‚ظ… ط§ظ„ط¬ط¯ظٹط¯
  if v_clean_ph is not null then
    select email into v_auth_email from auth.users where id = v_uid;
    if v_auth_email like 'p%@phone.tibbiya.app' then
      v_digits := regexp_replace(v_clean_ph, '\D', '', 'g');
      if char_length(v_digits) between 10 and 15 then
        v_new_email := 'p' || v_digits || '@phone.tibbiya.app';
        if v_new_email <> v_auth_email then
          if exists (select 1 from auth.users where email = v_new_email and id <> v_uid) then
            raise exception 'ط±ظ‚ظ… ط§ظ„ظ‡ط§طھظپ ظ‡ط°ط§ ظ…ط±طھط¨ط· ط¨ط­ط³ط§ط¨ ط¢ط®ط± ط¨ط§ظ„ظپط¹ظ„';
          end if;
          update auth.users
             set email = v_new_email,
                 raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('phone', v_clean_ph),
                 updated_at = now()
           where id = v_uid;
        end if;
      end if;
    end if;
  end if;

  update public.profiles
     set full_name          = trim(p_full_name),
         phone              = v_clean_ph,
         academic_title     = case when v_role in ('teacher', 'admin') then nullif(trim(coalesce(p_academic_title, '')), '') else academic_title end,
         section            = case when v_role = 'student' then nullif(trim(coalesce(p_section, '')), '') else section end,
         stage_id           = case when v_role = 'student' and p_stage_id between 1 and 5 then p_stage_id else stage_id end,
         bio                = nullif(trim(coalesce(p_bio, '')), ''),
         notification_prefs = coalesce(p_notification_prefs, notification_prefs),
         updated_at         = now()
   where id = v_uid;

  -- ط¹ظ†ط¯ طھط؛ظٹظٹط± ط§ظ„ط·ط§ظ„ط¨ ظ„ظ…ط±ط­ظ„طھظ‡ ط§ظ„ط¯ط±ط§ط³ظٹط©طŒ ظ†ط³ط¬ظ‘ظ„ظ‡ ظپظٹ ظ…ظˆط§ط¯ ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط¬ط¯ظٹط¯ط© طھظ„ظ‚ط§ط¦ظٹط§ظ‹
  if v_role = 'student' and p_stage_id between 1 and 5 and p_stage_id is distinct from v_old_stage then
    delete from public.enrollments where student_id = v_uid;
    insert into public.enrollments (student_id, subject_id)
    select v_uid, s.id from public.subjects s where s.stage_id = p_stage_id
    on conflict do nothing;
  end if;
end;
$$;

revoke execute on function public.update_my_profile(text, text, text, text, smallint, text, jsonb) from public, anon;
grant execute on function public.update_my_profile(text, text, text, text, smallint, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- 2) ط­ط§ظˆظٹط© ط§ظ„طµظˆط± ط§ظ„ط´ط®طµظٹط© (avatars)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('avatars', 'avatars', true, 5242880) -- 5MB
on conflict (id) do nothing;

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'avatars');

drop policy if exists "avatars_own_insert" on storage.objects;
create policy "avatars_own_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars_own_update" on storage.objects;
create policy "avatars_own_update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars_own_delete" on storage.objects;
create policy "avatars_own_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- =====================================================================
--  ظ…ظ†طµط© ط·ط¨ظٹط© â€” ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ† / ط¬ط§ظ…ط¹ط© ط£ظ‡ظ„ ط§ظ„ط¨ظٹطھ â€” ظ…ظ‚ط¯ظ…ط© ظ…ظ† ط´ط±ظƒط© FRD
--  Migration 0005: ط¯ط¹ظ… ط±ظˆط§ط¨ط· طھظٹظ„ظٹط؛ط±ط§ظ…/ط§ظ„ط±ظˆط§ط¨ط· ط§ظ„ط®ط§ط±ط¬ظٹط© + طµظ„ط§ط­ظٹط© ط§ظ„ط¹ظ…ط§ط¯ط© ظ„ط±ظپط¹ ط§ظ„ظ…ظ„ط§ط²ظ…
-- =====================================================================

-- 1) ط¯ط¹ظ… ط§ظ„ط±ظˆط§ط¨ط· ط§ظ„ط®ط§ط±ط¬ظٹط© (ظ…ط«ظ„ ط±ظˆط§ط¨ط· طھظٹظ„ظٹط؛ط±ط§ظ… ط£ظˆ Google Drive) ط¯ط§ط®ظ„ lecture_files
alter table public.lecture_files
  alter column storage_path drop not null;

alter table public.lecture_files
  add column if not exists external_url text;

alter table public.lecture_files
  drop constraint if exists lecture_files_path_or_url;

alter table public.lecture_files
  add constraint lecture_files_path_or_url
  check (storage_path is not null or external_url is not null);

-- 2) ط§ظ„ط³ظ…ط§ط­ ظ„ظ„ط¹ظ…ط§ط¯ط© (admin) ط¨ط±ظپط¹ ظˆط¥ط¯ط§ط±ط© ط§ظ„ظ…ط­ط§ط¶ط±ط§طھ ظˆظ…ظ„ظپط§طھظ‡ط§ ظ„ط£ظٹ ظ…ط§ط¯ط© (ظ„ظ„ط§ط³طھظٹط±ط§ط¯ ط§ظ„ط¬ظ…ط§ط¹ظٹ ظ„ظ„ظ…ظ„ط§ط²ظ…)
drop policy if exists "lectures_insert" on public.lectures;
create policy "lectures_insert" on public.lectures for insert to authenticated
  with check (
    (select private.is_admin())
    or (teacher_id = (select auth.uid()) and private.teaches_subject(subject_id))
  );

drop policy if exists "lectures_bucket_insert" on storage.objects;
create policy "lectures_bucket_insert" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'lectures'
    and (
      (select private.is_admin())
      or private.teaches_subject(((storage.foldername(name))[1])::uuid)
    )
  );

drop policy if exists "lectures_bucket_update" on storage.objects;
create policy "lectures_bucket_update" on storage.objects for update to authenticated
  using (
    bucket_id = 'lectures'
    and (
      (select private.is_admin())
      or private.teaches_subject(((storage.foldername(name))[1])::uuid)
    )
  );

drop policy if exists "lectures_bucket_delete" on storage.objects;
create policy "lectures_bucket_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'lectures'
    and (
      (select private.is_admin())
      or private.teaches_subject(((storage.foldername(name))[1])::uuid)
    )
  );
-- =====================================================================
--  ظ…ظ†طµط© ط·ط¨ظٹط© â€” ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ† / ط¬ط§ظ…ط¹ط© ط£ظ‡ظ„ ط§ظ„ط¨ظٹطھ â€” ظ…ظ‚ط¯ظ…ط© ظ…ظ† ط´ط±ظƒط© FRD
--  Migration 0006: ط¥ط­طµط§ط¦ظٹط§طھ ط§ظ„ظ…ظ†طµط© ط§ظ„ط¹ط§ظ…ط© (ط¹ط¯ط¯ ط§ظ„ط·ظ„ط§ط¨طŒ ط§ظ„ط£ط³ط§طھط°ط©طŒ ط§ظ„ظ…ظˆط§ط¯طŒ ط§ظ„ظ…ط­ط§ط¶ط±ط§طھ)
-- =====================================================================

create or replace function public.get_platform_stats()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'students', (select count(*)::int from public.profiles where role = 'student'),
    'teachers', (select count(*)::int from public.profiles where role = 'teacher' and teacher_status = 'approved'),
    'subjects', (select count(*)::int from public.subjects),
    'lectures', (select count(*)::int from public.lectures where published = true)
  );
$$;

revoke execute on function public.get_platform_stats() from public;
grant execute on function public.get_platform_stats() to anon, authenticated;

-- طھظˆط²ظٹط¹ ط§ظ„ط·ظ„ط§ط¨ ط­ط³ط¨ ط§ظ„ظ…ط±ط§ط­ظ„ ط§ظ„ط¯ط±ط§ط³ظٹط© (ظ„ظ„ط¹ظ…ط§ط¯ط© ظپظ‚ط·)
create or replace function public.get_students_by_stage()
returns table (stage_id smallint, stage_name text, students_count integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'ط؛ظٹط± ظ…طµط±ط­' using errcode = '42501';
  end if;

  return query
  select s.id as stage_id,
         s.name as stage_name,
         count(p.id)::integer as students_count
    from public.stages s
    left join public.profiles p on p.stage_id = s.id and p.role = 'student'
   group by s.id, s.name
   order by s.id;
end;
$$;

revoke execute on function public.get_students_by_stage() from public, anon;
grant execute on function public.get_students_by_stage() to authenticated;
-- =====================================================================
--  ظ…ظ†طµط© ط·ط¨ظٹط© â€” ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ† / ط¬ط§ظ…ط¹ط© ط£ظ‡ظ„ ط§ظ„ط¨ظٹطھ â€” ظ…ظ‚ط¯ظ…ط© ظ…ظ† ط´ط±ظƒط© FRD
--  Migration 0007: ط§ظ„طھظˆط§طµظ„ ط§ظ„ظ…ط¨ط§ط´ط± ط¨ظٹظ† ط§ظ„ط·ط§ظ„ط¨ ظˆط¯ظƒطھظˆط± ط§ظ„ظ…ط§ط¯ط© + ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ
-- =====================================================================

create table if not exists public.subject_messages (
  id         uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  sender_id  uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists subject_messages_thread_idx
  on public.subject_messages(subject_id, student_id, created_at);

alter table public.subject_messages enable row level security;

revoke all on public.subject_messages from anon;
grant select, insert on public.subject_messages to authenticated;

drop policy if exists "subject_messages_read" on public.subject_messages;
create policy "subject_messages_read" on public.subject_messages for select to authenticated using (
  student_id = (select auth.uid())
  or private.teaches_subject(subject_id)
  or (select private.is_admin())
);

drop policy if exists "subject_messages_insert" on public.subject_messages;
create policy "subject_messages_insert" on public.subject_messages for insert to authenticated with check (
  sender_id = (select auth.uid())
  and (
    (student_id = (select auth.uid()) and private.is_enrolled(subject_id))
    or private.teaches_subject(subject_id)
  )
);

-- ط¥ط´ط¹ط§ط± طھظ„ظ‚ط§ط¦ظٹ ط¹ظ†ط¯ ط¥ط±ط³ط§ظ„ ط±ط³ط§ظ„ط© ط¨ظٹظ† ط§ظ„ط·ط§ظ„ط¨ ظˆط¯ظƒطھظˆط± ط§ظ„ظ…ط§ط¯ط©
create or replace function private.notify_on_subject_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub_name    text;
  v_sender_name text;
begin
  select name into v_sub_name from public.subjects where id = new.subject_id;
  select full_name into v_sender_name from public.profiles where id = new.sender_id;

  if new.sender_id = new.student_id then
    -- ط§ظ„ط·ط§ظ„ط¨ ط±ط§ط³ظ„ ط¯ظƒطھظˆط± ط§ظ„ظ…ط§ط¯ط©
    insert into public.notifications (user_id, title, body, link)
    select ts.teacher_id,
           'ط±ط³ط§ظ„ط© ط¬ط¯ظٹط¯ط© ظ…ظ† ط·ط§ظ„ط¨ ظپظٹ ' || coalesce(v_sub_name, 'ط§ظ„ظ…ط§ط¯ط©'),
           coalesce(v_sender_name, 'ط·ط§ظ„ط¨') || ': ' || left(new.body, 100),
           '/teacher/subjects/' || new.subject_id::text || '/messages'
      from public.teacher_subjects ts
      join public.profiles p on p.id = ts.teacher_id
     where ts.subject_id = new.subject_id
       and p.role = 'teacher'
       and p.teacher_status = 'approved';
  else
    -- ط¯ظƒطھظˆط± ط§ظ„ظ…ط§ط¯ط© ط±ط¯ظ‘ ط¹ظ„ظ‰ ط§ظ„ط·ط§ظ„ط¨
    insert into public.notifications (user_id, title, body, link)
    values (
      new.student_id,
      'ط±ط¯ ط¬ط¯ظٹط¯ ظ…ظ† ط¯ظƒطھظˆط± ' || coalesce(v_sub_name, 'ط§ظ„ظ…ط§ط¯ط©'),
      coalesce(v_sender_name, 'ط§ظ„ط£ط³طھط§ط°') || ': ' || left(new.body, 100),
      '/student/subjects/' || new.subject_id::text
    );
  end if;

  return new;
end;
$$;

drop trigger if exists subject_messages_notify on public.subject_messages;
create trigger subject_messages_notify
  after insert on public.subject_messages
  for each row execute function private.notify_on_subject_message();
-- =====================================================================
--  ظ…ظ†طµط© ط·ط¨ظٹط© â€” ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ† / ط¬ط§ظ…ط¹ط© ط£ظ‡ظ„ ط§ظ„ط¨ظٹطھ â€” ظ…ظ‚ط¯ظ…ط© ظ…ظ† ط´ط±ظƒط© FRD
--  Migration 0008: ظپظ‡ط§ط±ط³ ط§ظ„ط£ط¯ط§ط، ط§ظ„ط¹ط§ظ„ظٹ + طھط­ط¯ظٹط« ط¥طµط¯ط§ط± ط§ظ„ظ…ظ†طµط© (v2.0.0)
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
-- =====================================================================
--  ظ…ظ†طµط© ط·ط¨ظٹط© â€” ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ† / ط¬ط§ظ…ط¹ط© ط£ظ‡ظ„ ط§ظ„ط¨ظٹطھ â€” ظ…ظ‚ط¯ظ…ط© ظ…ظ† ط´ط±ظƒط© FRD
--  Migration 0009: ط¥ط¶ط§ظپط© ط§ظ„ط£ط³ظ…ط§ط، ط§ظ„ط¥ظ†ظƒظ„ظٹط²ظٹط© ظ„ط¬ظ…ظٹط¹ ط§ظ„ظ…ظˆط§ط¯ ط§ظ„ط¯ط±ط§ط³ظٹط© (34 ظ…ط§ط¯ط©)
-- =====================================================================

alter table public.subjects
  add column if not exists name_en text;

-- ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط£ظˆظ„ظ‰
update public.subjects set name_en = 'General Anatomy'               where stage_id = 1 and name = 'ط§ظ„طھط´ط±ظٹط­ ط§ظ„ط¹ط§ظ…';
update public.subjects set name_en = 'Medical Biology'               where stage_id = 1 and name = 'ط¹ظ„ظ… ط§ظ„ط£ط­ظٹط§ط،';
update public.subjects set name_en = 'Medical Chemistry'             where stage_id = 1 and name = 'ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط·ط¨ظٹط©';
update public.subjects set name_en = 'Medical Physics'               where stage_id = 1 and name = 'ط§ظ„ظپظٹط²ظٹط§ط، ط§ظ„ط·ط¨ظٹط©';
update public.subjects set name_en = 'Dental Anatomy'                where stage_id = 1 and name = 'طھط´ط±ظٹط­ ط§ظ„ط£ط³ظ†ط§ظ†';

-- ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ†ظٹط©
update public.subjects set name_en = 'General Histology'             where stage_id = 2 and name = 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ط¹ط§ظ…';
update public.subjects set name_en = 'Oral Histology & Embryology'   where stage_id = 2 and name = 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ظپظ…ظˆظٹط©';
update public.subjects set name_en = 'Human Physiology'              where stage_id = 2 and name = 'ط§ظ„ظپط³ظ„ط¬ط©';
update public.subjects set name_en = 'Biochemistry'                  where stage_id = 2 and name = 'ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط­ظٹط§طھظٹط©';
update public.subjects set name_en = 'Dental Materials'              where stage_id = 2 and name = 'ط§ظ„ظ…ظˆط§ط¯ ط§ظ„ط³ظ†ظٹط©';
update public.subjects set name_en = 'Preclinical Prosthodontics'    where stage_id = 2 and name = 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ (ظ…ط§ ظ‚ط¨ظ„ ط§ظ„ط³ط±ظٹط±ظٹ)';

-- ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ„ط«ط©
update public.subjects set name_en = 'General Pathology'             where stage_id = 3 and name = 'ط¹ظ„ظ… ط§ظ„ط£ظ…ط±ط§ط¶ ط§ظ„ط¹ط§ظ…';
update public.subjects set name_en = 'Medical Microbiology'          where stage_id = 3 and name = 'ط§ظ„ط£ط­ظٹط§ط، ط§ظ„ظ…ط¬ظ‡ط±ظٹط©';
update public.subjects set name_en = 'Pharmacology'                  where stage_id = 3 and name = 'ط¹ظ„ظ… ط§ظ„ط£ط¯ظˆظٹط©';
update public.subjects set name_en = 'Preclinical Operative Dentistry' where stage_id = 3 and name = 'ط§ظ„ط­ط´ظˆط§طھ (ظ…ط§ ظ‚ط¨ظ„ ط§ظ„ط³ط±ظٹط±ظٹ)';
update public.subjects set name_en = 'Prosthodontics'                where stage_id = 3 and name = 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ';
update public.subjects set name_en = 'Oral Radiology'                where stage_id = 3 and name = 'ط§ظ„ط£ط´ط¹ط© ط§ظ„ظپظ…ظˆظٹط©';

-- ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط±ط§ط¨ط¹ط©
update public.subjects set name_en = 'Oral & Maxillofacial Surgery'  where stage_id = 4 and name = 'ط¬ط±ط§ط­ط© ط§ظ„ظپظ…';
update public.subjects set name_en = 'Oral Pathology'                where stage_id = 4 and name = 'ط£ظ…ط±ط§ط¶ ط§ظ„ظپظ…';
update public.subjects set name_en = 'Orthodontics'                  where stage_id = 4 and name = 'طھظ‚ظˆظٹظ… ط§ظ„ط£ط³ظ†ط§ظ†';
update public.subjects set name_en = 'Pediatric Dentistry'           where stage_id = 4 and name = 'ط·ط¨ ط£ط³ظ†ط§ظ† ط§ظ„ط£ط·ظپط§ظ„';
update public.subjects set name_en = 'Periodontology'                where stage_id = 4 and name = 'ط£ظ…ط±ط§ط¶ ط§ظ„ظ„ط«ط©';
update public.subjects set name_en = 'Prosthodontics'                where stage_id = 4 and name = 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ';
update public.subjects set name_en = 'Operative & Endodontics'       where stage_id = 4 and name = 'ط§ظ„ط­ط´ظˆط§طھ ظˆط¹ظ„ط§ط¬ ط§ظ„ط¬ط°ظˆط±';
update public.subjects set name_en = 'General Medicine'              where stage_id = 4 and name = 'ط§ظ„ط·ط¨ ط§ظ„ط¹ط§ظ…';
update public.subjects set name_en = 'General Surgery'               where stage_id = 4 and name = 'ط§ظ„ط¬ط±ط§ط­ط© ط§ظ„ط¹ط§ظ…ط©';

-- ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط®ط§ظ…ط³ط©
update public.subjects set name_en = 'Oral & Maxillofacial Surgery'  where stage_id = 5 and name = 'ط¬ط±ط§ط­ط© ط§ظ„ظپظ…';
update public.subjects set name_en = 'Orthodontics'                  where stage_id = 5 and name = 'طھظ‚ظˆظٹظ… ط§ظ„ط£ط³ظ†ط§ظ†';
update public.subjects set name_en = 'Pediatric Dentistry'           where stage_id = 5 and name = 'ط·ط¨ ط£ط³ظ†ط§ظ† ط§ظ„ط£ط·ظپط§ظ„';
update public.subjects set name_en = 'Preventive Dentistry'          where stage_id = 5 and name = 'ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ† ط§ظ„ظˆظ‚ط§ط¦ظٹ';
update public.subjects set name_en = 'Periodontology'                where stage_id = 5 and name = 'ط£ظ…ط±ط§ط¶ ط§ظ„ظ„ط«ط©';
update public.subjects set name_en = 'Prosthodontics'                where stage_id = 5 and name = 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ';
update public.subjects set name_en = 'Operative & Endodontics'       where stage_id = 5 and name = 'ط§ظ„ط­ط´ظˆط§طھ ظˆط¹ظ„ط§ط¬ ط§ظ„ط¬ط°ظˆط±';
update public.subjects set name_en = 'Oral Medicine'                 where stage_id = 5 and name = 'ط·ط¨ ط§ظ„ظپظ…';
grant select on public.stages to anon;
grant select on public.subjects to anon;

drop policy if exists "stages_read" on public.stages;
create policy "stages_read" on public.stages for select to anon, authenticated using (true);

drop policy if exists "subjects_read" on public.subjects;
create policy "subjects_read" on public.subjects for select to anon, authenticated using (true);
-- =====================================================================
--  ظ…ظ†طµط© ط·ط¨ظٹط© â€” ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ† / ط¬ط§ظ…ط¹ط© ط£ظ‡ظ„ ط§ظ„ط¨ظٹطھ â€” ظ…ظ‚ط¯ظ…ط© ظ…ظ† ط´ط±ظƒط© FRD
--  Migration 0011:
--   1) ط¹ط²ظ„ ط§ظ„ظ†ط¸ط±ظٹ ط¹ظ† ط§ظ„ط¹ظ…ظ„ظٹ ظƒظ…ظˆط§ط¯ ظ…ط³طھظ‚ظ„ط© ط¨ط§ظ„ظƒط§ظ…ظ„ (Theory / Practical)
--   2) ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ظپط¶ظ„ط© (Favorites) ظ„ظ„ظ…ط­ط§ط¶ط±ط§طھ ظˆط§ظ„ظ…ظˆط§ط¯
--   3) طھط®طµظٹطµط§طھ ط§ظ„ط¹ظ…ط§ط¯ط© ط§ظ„ط¶ط®ظ…ط© + ط§ظ„ط¬ط¯ظˆظ„ ط§ظ„ط±ط³ظ…ظٹ + ط¥ط¯ط§ط±ط© ط§ظ„ط·ظ„ط§ط¨ ظˆط§ظ„ط£ط³ط§طھط°ط©
--   4) طھط®طµظٹطµط§طھ ط§ظ„ط¯ظƒطھظˆط± ط¹ظ„ظ‰ ط§ظ„ط·ظ„ط§ط¨ (ط£ظˆط³ظ…ط©طŒ ط¨ظˆظ†طµطŒ ظ…ظ„ط§ط­ط¸ط§طھطŒ طھظƒظ„ظٹظپط§طھ ط³ط±ظٹط±ظٹط©)
--   5) ط­ط³ط§ط¨ ط§ظ„ط¹ظ…ط§ط¯ط© ط§ظ„ظ…ط¨ط§ط´ط± (vdovvt4)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) ط¹ط²ظ„ ط§ظ„ظ†ط¸ط±ظٹ ط¹ظ† ط§ظ„ط¹ظ…ظ„ظٹ ط¨ط­ظٹط« ظٹطµط¨ط­ ظƒظ„ ظ…ظ†ظ‡ظ…ط§ ظ…ط§ط¯ط© ظ…ط³طھظ‚ظ„ط©
-- ---------------------------------------------------------------------
alter table public.subjects
  add column if not exists course_type text not null default 'theory'
    check (course_type in ('theory', 'practical')),
  add column if not exists parent_subject_id uuid references public.subjects(id) on delete set null;

alter table public.subjects
  drop constraint if exists subjects_stage_id_name_key;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'subjects_stage_name_type_key'
  ) then
    alter table public.subjects
      add constraint subjects_stage_name_type_key unique (stage_id, name, course_type);
  end if;
end $$;

create index if not exists subjects_course_type_idx
  on public.subjects(stage_id, course_type);

do $$
declare
  r record;
  v_prac_name text;
  v_prac_en   text;
  v_theo_name text;
  v_theo_en   text;
begin
  for r in
    select id, stage_id, name, name_en, created_by
      from public.subjects
     where has_practical = true
       and course_type = 'theory'
  loop
    v_prac_name := case
      when r.name like '%(ط¹ظ…ظ„ظٹ)%' then r.name
      else r.name || ' (ط¹ظ…ظ„ظٹ)'
    end;

    v_prac_en := case
      when nullif(trim(coalesce(r.name_en, '')), '') is not null then
        case
          when r.name_en ilike '%(Practical)%' then r.name_en
          else r.name_en || ' (Practical)'
        end
      else null
    end;

    v_theo_name := case
      when r.name like '%(ظ†ط¸ط±ظٹ)%' then r.name
      else r.name || ' (ظ†ط¸ط±ظٹ)'
    end;

    v_theo_en := case
      when nullif(trim(coalesce(r.name_en, '')), '') is not null then
        case
          when r.name_en ilike '%(Theory)%' then r.name_en
          else r.name_en || ' (Theory)'
        end
      else null
    end;

    -- ط¥ظ†ط´ط§ط، ظ…ط§ط¯ط© ط¹ظ…ظ„ظٹ ظ…ط³طھظ‚ظ„ط© (ظˆط³ظٹظ‚ظˆظ… ط§ظ„ظ…ط´ط؛ظ„ ط¨طھط³ط¬ظٹظ„ ط·ظ„ط§ط¨ ط§ظ„ظ…ط±ط­ظ„ط© طھظ„ظ‚ط§ط¦ظٹط§ظ‹)
    insert into public.subjects (
      stage_id, name, name_en, has_practical, course_type, parent_subject_id, created_by
    )
    values (
      r.stage_id, v_prac_name, v_prac_en, false, 'practical', r.id, r.created_by
    )
    on conflict (stage_id, name, course_type) do nothing;

    -- طھط­ظˆظٹظ„ ط§ظ„ظ…ط§ط¯ط© ط§ظ„ط£طµظ„ظٹط© ط¥ظ„ظ‰ ظ†ط¸ط±ظٹ ظ…ط³طھظ‚ظ„ ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ ظ…ط¹ط±ظپظ‡ط§ ظˆط¨ظٹط§ظ†ط§طھظ‡ط§ ط§ظ„ط­ط§ظ„ظٹط©
    update public.subjects
       set name          = v_theo_name,
           name_en       = v_theo_en,
           has_practical = false,
           course_type   = 'theory'
     where id = r.id;
  end loop;
end $$;

-- طھط­ط¯ظٹط« ط¯ط§ظ„طھظٹ ط§ظ„طھط³ط¬ظٹظ„ ظˆط¥ط¶ط§ظپط© ط§ظ„ظ…ط§ط¯ط© ظ„طھطھظˆط§ظپظ‚ط§ ظ…ط¹ ط§ظ„ظ‚ظٹط¯ ط§ظ„ط¬ط¯ظٹط¯ ظˆط¹ط²ظ„ ط§ظ„ظ†ط¸ط±ظٹ ط¹ظ† ط§ظ„ط¹ظ…ظ„ظٹ
drop function if exists public.teacher_add_subject(smallint, text);
create or replace function public.teacher_add_subject(
  p_stage_id    smallint,
  p_name        text,
  p_course_type text default 'theory',
  p_name_en     text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        uuid := (select auth.uid());
  v_subject_id uuid;
  v_type       text := case when p_course_type = 'practical' then 'practical' else 'theory' end;
begin
  if not exists (select 1 from public.profiles where id = v_uid and role = 'teacher') then
    raise exception 'ط؛ظٹط± ظ…طµط±ط­' using errcode = '42501';
  end if;
  if char_length(coalesce(trim(p_name), '')) < 2 then
    raise exception 'ط§ط³ظ… ط§ظ„ظ…ط§ط¯ط© ظ‚طµظٹط± ط¬ط¯ط§ظ‹';
  end if;

  insert into public.subjects (stage_id, name, name_en, has_practical, course_type, created_by)
  values (p_stage_id, trim(p_name), nullif(trim(coalesce(p_name_en, '')), ''), false, v_type, v_uid)
  on conflict (stage_id, name, course_type) do update
    set name_en = coalesce(excluded.name_en, public.subjects.name_en)
  returning id into v_subject_id;

  insert into public.teacher_subjects (teacher_id, subject_id)
  values (v_uid, v_subject_id)
  on conflict do nothing;

  return v_subject_id;
end;
$$;

revoke execute on function public.teacher_add_subject(smallint, text, text, text) from public, anon;
grant execute on function public.teacher_add_subject(smallint, text, text, text) to authenticated;

drop function if exists public.complete_onboarding(public.user_role, text, text, smallint, text, jsonb, text);
create or replace function public.complete_onboarding(
  p_role           public.user_role,
  p_full_name      text,
  p_academic_title text default null,
  p_stage_id       smallint default null,
  p_section        text default null,
  p_subjects       jsonb default '[]'::jsonb,
  p_phone          text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid         uuid := (select auth.uid());
  v_item        jsonb;
  v_subject_id  uuid;
  v_name        text;
  v_stage       smallint;
  v_course_type text;
begin
  if v_uid is null then
    raise exception 'ط؛ظٹط± ظ…ط³ط¬ظ„ ط§ظ„ط¯ط®ظˆظ„' using errcode = '28000';
  end if;

  if exists (select 1 from public.profiles where id = v_uid and onboarded) then
    raise exception 'طھظ… ط¥ظƒظ…ط§ظ„ ط§ظ„ط­ط³ط§ط¨ ظ…ط³ط¨ظ‚ط§ظ‹';
  end if;

  if p_role = 'admin' then
    raise exception 'ظ„ط§ ظٹظ…ظƒظ† ط§ط®طھظٹط§ط± ط¯ظˆط± ط§ظ„ط¥ط¯ط§ط±ط©';
  end if;

  if char_length(coalesce(trim(p_full_name), '')) < 3 then
    raise exception 'ط§ظ„ط§ط³ظ… ظ‚طµظٹط± ط¬ط¯ط§ظ‹';
  end if;

  if p_role = 'student' then
    if p_stage_id is null then
      raise exception 'ظٹط¬ط¨ ط§ط®طھظٹط§ط± ط§ظ„ظ…ط±ط­ظ„ط©';
    end if;

    update public.profiles
       set role           = 'student',
           full_name      = trim(p_full_name),
           phone          = coalesce(nullif(trim(p_phone), ''), phone),
           stage_id       = p_stage_id,
           section        = nullif(trim(p_section), ''),
           teacher_status = null,
           onboarded      = true
     where id = v_uid;

    insert into public.enrollments (student_id, subject_id)
    select v_uid, s.id from public.subjects s where s.stage_id = p_stage_id
    on conflict do nothing;

  else
    if jsonb_array_length(coalesce(p_subjects, '[]'::jsonb)) = 0 then
      raise exception 'ظٹط¬ط¨ ط¥ط¶ط§ظپط© ظ…ط§ط¯ط© ظˆط§ط­ط¯ط© ط¹ظ„ظ‰ ط§ظ„ط£ظ‚ظ„';
    end if;

    update public.profiles
       set role           = 'teacher',
           full_name      = trim(p_full_name),
           phone          = coalesce(nullif(trim(p_phone), ''), phone),
           academic_title = nullif(trim(p_academic_title), ''),
           teacher_status = case
             when coalesce((select (value->>'auto_approve_teachers')::boolean from public.app_settings where key = 'college_config'), false)
             then 'approved'::public.teacher_status
             else 'pending'::public.teacher_status
           end,
           stage_id       = null,
           section        = null,
           onboarded      = true
     where id = v_uid;

    for v_item in select * from jsonb_array_elements(p_subjects) loop
      v_name        := trim(v_item->>'name');
      v_stage       := (v_item->>'stage_id')::smallint;
      v_course_type := case when v_item->>'course_type' = 'practical' then 'practical' else 'theory' end;
      if char_length(coalesce(v_name, '')) < 2 or v_stage is null then
        continue;
      end if;

      insert into public.subjects (stage_id, name, has_practical, course_type, created_by)
      values (v_stage, v_name, false, v_course_type, v_uid)
      on conflict (stage_id, name, course_type) do update set name = excluded.name
      returning id into v_subject_id;

      insert into public.teacher_subjects (teacher_id, subject_id)
      values (v_uid, v_subject_id)
      on conflict do nothing;
    end loop;

    insert into public.notifications (user_id, title, body, link)
    select p.id, 'ط·ظ„ط¨ طھظˆط«ظٹظ‚ ط£ط³طھط§ط° ط¬ط¯ظٹط¯ (ط¨ط§ظ†طھط¸ط§ط± ظ…ظˆط§ظپظ‚ط© ط§ظ„ط¹ظ…ط§ط¯ط©)', trim(p_full_name) || ' ط¨ط§ظ†طھط¸ط§ط± ط§ظ„طھظˆط«ظٹظ‚', '/admin'
      from public.profiles p where p.role = 'admin';
  end if;
end;
$$;

revoke execute on function public.complete_onboarding(public.user_role, text, text, smallint, text, jsonb, text) from public, anon;
grant execute on function public.complete_onboarding(public.user_role, text, text, smallint, text, jsonb, text) to authenticated;

-- ---------------------------------------------------------------------
-- 2) ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ظپط¶ظ„ط© (Favorites) ظ„ظ„ظ…ظˆط§ط¯ ظˆط§ظ„ظ…ط­ط§ط¶ط±ط§طھ
-- ---------------------------------------------------------------------
create table if not exists public.favorites (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  item_type  text not null check (item_type in ('subject', 'lecture')),
  subject_id uuid references public.subjects(id) on delete cascade,
  lecture_id uuid references public.lectures(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (
    (item_type = 'subject' and subject_id is not null and lecture_id is null) or
    (item_type = 'lecture' and lecture_id is not null and subject_id is null)
  )
);

create unique index if not exists favorites_subject_uidx
  on public.favorites(user_id, subject_id) where item_type = 'subject';
create unique index if not exists favorites_lecture_uidx
  on public.favorites(user_id, lecture_id) where item_type = 'lecture';
create index if not exists favorites_user_idx
  on public.favorites(user_id, created_at desc);

alter table public.favorites enable row level security;
revoke all on public.favorites from anon;
grant select, insert, delete on public.favorites to authenticated;

drop policy if exists "favorites_own" on public.favorites;
create policy "favorites_own" on public.favorites for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 3) طھط®طµظٹطµط§طھ ط§ظ„ط¹ظ…ط§ط¯ط© ط§ظ„ط¶ط®ظ…ط© + ط§ظ„ط¬ط¯ظˆظ„ ط§ظ„ط£ط³ط¨ظˆط¹ظٹ ط§ظ„ط±ط³ظ…ظٹ
-- ---------------------------------------------------------------------
alter table public.profiles
  add column if not exists account_status text not null default 'active'
    check (account_status in ('active', 'warned', 'suspended', 'excused')),
  add column if not exists dean_note text;

create table if not exists private.admin_config (
  key        text primary key,
  value      text,
  updated_at timestamptz not null default now()
);

create table if not exists public.college_schedules (
  id              uuid primary key default gen_random_uuid(),
  stage_id        smallint not null references public.stages(id) on delete cascade,
  subject_id      uuid references public.subjects(id) on delete cascade,
  subject_name    text not null,
  course_type     text not null default 'theory' check (course_type in ('theory', 'practical')),
  section         text,
  day_of_week     text not null check (day_of_week in ('ط§ظ„ط£ط­ط¯', 'ط§ظ„ط¥ط«ظ†ظٹظ†', 'ط§ظ„ط«ظ„ط§ط«ط§ط،', 'ط§ظ„ط£ط±ط¨ط¹ط§ط،', 'ط§ظ„ط®ظ…ظٹط³')),
  time_slot       text not null,
  room            text not null,
  instructor_name text,
  created_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now()
);

create index if not exists college_schedules_stage_idx
  on public.college_schedules(stage_id, day_of_week);

alter table public.college_schedules enable row level security;
revoke all on public.college_schedules from anon;
grant select, insert, update, delete on public.college_schedules to authenticated;

drop policy if exists "college_schedules_read" on public.college_schedules;
create policy "college_schedules_read" on public.college_schedules for select to authenticated using (true);

drop policy if exists "college_schedules_admin" on public.college_schedules;
create policy "college_schedules_admin" on public.college_schedules for all to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- ط§ظ„ط³ظ…ط§ط­ ط¨ظ‚ط±ط§ط،ط© ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط¹ط§ظ…ط© ظ„ظ„ظƒظ„ظٹط© ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط§طھ ط§ظ„ط¹ط§ظ…ط© ظˆط§ظ„ط®ط§طµط©
grant select on public.app_settings to anon, authenticated;
drop policy if exists "app_settings_read" on public.app_settings;
create policy "app_settings_read" on public.app_settings for select to anon, authenticated using (true);

insert into public.app_settings (key, value) values
  ('college_config', '{
    "academic_year": "2026 - 2027",
    "semester": "ط§ظ„ط¹ط§ظ… ط§ظ„ط¯ط±ط§ط³ظٹ ط§ظ„ظƒط§ظ…ظ„",
    "allow_registration": true,
    "auto_approve_teachers": false,
    "allow_student_messages": true,
    "allow_downloads": true,
    "pass_grade": 50,
    "maintenance_banner": "",
    "dean_message": "ظ…ط±ط­ط¨ط§ظ‹ ط¨ظƒظ… ظپظٹ ط§ظ„ظ…ظ†طµط© ط§ظ„طھط¹ظ„ظٹظ…ظٹط© ط§ظ„ط±ط³ظ…ظٹط© ظ„ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ† â€” ط¬ط§ظ…ط¹ط© ط£ظ‡ظ„ ط§ظ„ط¨ظٹطھ."
  }'::jsonb),
  ('dean_quick_login', '{"enabled": true, "requires_pin": false}'::jsonb)
on conflict (key) do nothing;

-- ط¯ظˆط§ظ„ طھط­ظƒظ… ط§ظ„ط¹ظ…ط§ط¯ط©
create or replace function public.admin_update_student(
  p_student        uuid,
  p_stage_id       smallint,
  p_section        text,
  p_account_status text,
  p_dean_note      text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_stage smallint;
begin
  if not private.is_admin() then
    raise exception 'ط؛ظٹط± ظ…طµط±ط­' using errcode = '42501';
  end if;

  select stage_id into v_old_stage
    from public.profiles
   where id = p_student and role = 'student';

  if not found then
    raise exception 'ط§ظ„ط·ط§ظ„ط¨ ط؛ظٹط± ظ…ظˆط¬ظˆط¯';
  end if;

  update public.profiles
     set stage_id       = p_stage_id,
         section        = nullif(trim(coalesce(p_section, '')), ''),
         account_status = case when p_account_status in ('active','warned','suspended','excused') then p_account_status else 'active' end,
         dean_note      = nullif(trim(coalesce(p_dean_note, '')), ''),
         updated_at     = now()
   where id = p_student;

  if p_stage_id is distinct from v_old_stage and p_stage_id between 1 and 5 then
    delete from public.enrollments where student_id = p_student;
    insert into public.enrollments (student_id, subject_id)
    select p_student, s.id from public.subjects s where s.stage_id = p_stage_id
    on conflict do nothing;
  end if;

  insert into public.notifications (user_id, title, body, link)
  values (
    p_student,
    'طھط­ط¯ظٹط« ط¥ط¯ط§ط±ظٹ ظ…ظ† ط¹ظ…ط§ط¯ط© ط§ظ„ظƒظ„ظٹط©',
    coalesce(nullif(trim(coalesce(p_dean_note, '')), ''), 'طھظ… طھط­ط¯ظٹط« ط¨ظٹط§ظ†ط§طھ ظ…ط±ط­ظ„طھظƒ ط£ظˆ ط­ط§ظ„طھظƒ ط§ظ„ط£ظƒط§ط¯ظٹظ…ظٹط© ظ…ظ† ظ‚ط¨ظ„ ط§ظ„ط¹ظ…ط§ط¯ط©'),
    '/student'
  );
end;
$$;

create or replace function public.admin_manage_teacher(
  p_teacher        uuid,
  p_status         public.teacher_status,
  p_academic_title text default null,
  p_subject_ids    uuid[] default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sid uuid;
begin
  if not private.is_admin() then
    raise exception 'ط؛ظٹط± ظ…طµط±ط­' using errcode = '42501';
  end if;

  update public.profiles
     set teacher_status = p_status,
         academic_title = case
           when p_academic_title is not null then nullif(trim(p_academic_title), '')
           else academic_title
         end,
         updated_at     = now()
   where id = p_teacher and role = 'teacher';

  if p_subject_ids is not null then
    delete from public.teacher_subjects where teacher_id = p_teacher;
    foreach v_sid in array p_subject_ids loop
      insert into public.teacher_subjects (teacher_id, subject_id)
      values (p_teacher, v_sid)
      on conflict do nothing;
    end loop;
  end if;

  insert into public.notifications (user_id, title, body, link)
  values (
    p_teacher,
    case when p_status = 'approved' then 'طھط­ط¯ظٹط« طµظ„ط§ط­ظٹط§طھظƒ ظ…ظ† ط§ظ„ط¹ظ…ط§ط¯ط© âœ“' else 'ط¥ط´ط¹ط§ط± ط¥ط¯ط§ط±ظٹ ظ…ظ† ط§ظ„ط¹ظ…ط§ط¯ط©' end,
    case when p_status = 'approved' then 'طھظ… ط§ط¹طھظ…ط§ط¯ ط­ط³ط§ط¨ظƒ ظˆطھط­ط¯ظٹط« ط§ظ„ظ…ظˆط§ط¯ ط§ظ„ظ…ط³ظ†ط¯ط© ط¥ظ„ظٹظƒ' else 'ظٹط±ط¬ظ‰ ظ…ط±ط§ط¬ط¹ط© ط¹ظ…ط§ط¯ط© ط§ظ„ظƒظ„ظٹط©' end,
    '/teacher'
  );
end;
$$;

create or replace function public.admin_send_student_notice(
  p_student uuid,
  p_title   text,
  p_body    text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'ط؛ظٹط± ظ…طµط±ط­' using errcode = '42501';
  end if;

  insert into public.notifications (user_id, title, body, link)
  values (p_student, trim(p_title), trim(p_body), '/student');
end;
$$;

create or replace function public.admin_set_dean_pin(p_pin text default null)
returns void
language plpgsql
security definer
set search_path = public, extensions, private
as $$
declare
  v_clean text := nullif(trim(coalesce(p_pin, '')), '');
begin
  if not private.is_admin() then
    raise exception 'ط؛ظٹط± ظ…طµط±ط­' using errcode = '42501';
  end if;

  if v_clean is null then
    delete from private.admin_config where key = 'dean_pin_hash';
    insert into public.app_settings (key, value)
    values ('dean_quick_login', '{"enabled": true, "requires_pin": false}'::jsonb)
    on conflict (key) do update set value = '{"enabled": true, "requires_pin": false}'::jsonb;
  else
    insert into private.admin_config (key, value, updated_at)
    values ('dean_pin_hash', crypt(v_clean, gen_salt('bf')), now())
    on conflict (key) do update set value = excluded.value, updated_at = now();

    insert into public.app_settings (key, value)
    values ('dean_quick_login', '{"enabled": true, "requires_pin": true}'::jsonb)
    on conflict (key) do update set value = '{"enabled": true, "requires_pin": true}'::jsonb;
  end if;
end;
$$;

create or replace function public.verify_dean_quick_pin(p_pin text)
returns boolean
language plpgsql
security definer
set search_path = public, extensions, private
as $$
declare
  v_hash text;
begin
  select value into v_hash from private.admin_config where key = 'dean_pin_hash';
  if v_hash is null then
    return true;
  end if;
  if nullif(trim(coalesce(p_pin, '')), '') is null then
    return false;
  end if;
  return (crypt(trim(p_pin), v_hash) = v_hash);
end;
$$;

revoke execute on function public.admin_update_student(uuid, smallint, text, text, text) from public, anon;
revoke execute on function public.admin_manage_teacher(uuid, public.teacher_status, text, uuid[]) from public, anon;
revoke execute on function public.admin_send_student_notice(uuid, text, text) from public, anon;
revoke execute on function public.admin_set_dean_pin(text) from public, anon;
revoke execute on function public.verify_dean_quick_pin(text) from public, anon, authenticated;

grant execute on function public.admin_update_student(uuid, smallint, text, text, text) to authenticated;
grant execute on function public.admin_manage_teacher(uuid, public.teacher_status, text, uuid[]) to authenticated;
grant execute on function public.admin_send_student_notice(uuid, text, text) to authenticated;
grant execute on function public.admin_set_dean_pin(text) to authenticated;
grant execute on function public.verify_dean_quick_pin(text) to service_role;

-- ---------------------------------------------------------------------
-- 4) طھط®طµظٹطµط§طھ ط§ظ„ط¯ظƒطھظˆط± ط¹ظ„ظ‰ ط§ظ„ط·ظ„ط§ط¨ (ط£ظˆط³ظ…ط©طŒ ط¨ظˆظ†طµطŒ ظ…ظ„ط§ط­ط¸ط§طھطŒ طھظƒظ„ظٹظپط§طھ ط®ط§طµط©)
-- ---------------------------------------------------------------------
create table if not exists public.teacher_student_notes (
  id                 uuid primary key default gen_random_uuid(),
  subject_id         uuid not null references public.subjects(id) on delete cascade,
  teacher_id         uuid not null references public.profiles(id) on delete cascade,
  student_id         uuid not null references public.profiles(id) on delete cascade,
  badge              text check (badge in ('star', 'clinical', 'attention', 'research') or badge is null),
  bonus_points       numeric(5,2) not null default 0,
  note               text,
  visible_to_student boolean not null default true,
  updated_at         timestamptz not null default now(),
  unique (subject_id, teacher_id, student_id)
);

create index if not exists teacher_student_notes_subject_idx
  on public.teacher_student_notes(subject_id, student_id);

alter table public.teacher_student_notes enable row level security;
revoke all on public.teacher_student_notes from anon;
grant select, insert, update, delete on public.teacher_student_notes to authenticated;

drop policy if exists "teacher_student_notes_read" on public.teacher_student_notes;
create policy "teacher_student_notes_read" on public.teacher_student_notes for select to authenticated using (
  private.teaches_subject(subject_id)
  or (select private.is_admin())
  or (student_id = (select auth.uid()) and visible_to_student = true)
);

drop policy if exists "teacher_student_notes_write" on public.teacher_student_notes;
create policy "teacher_student_notes_write" on public.teacher_student_notes for all to authenticated
  using (private.teaches_subject(subject_id))
  with check (teacher_id = (select auth.uid()) and private.teaches_subject(subject_id));

create table if not exists public.doctor_tasks (
  id                uuid primary key default gen_random_uuid(),
  subject_id        uuid not null references public.subjects(id) on delete cascade,
  teacher_id        uuid not null references public.profiles(id) on delete cascade,
  target_section    text,
  target_student_id uuid references public.profiles(id) on delete cascade,
  title             text not null check (char_length(trim(title)) between 2 and 200),
  description       text,
  due_date          date,
  max_points        numeric(5,2) default 10,
  created_at        timestamptz not null default now()
);

create index if not exists doctor_tasks_subject_idx
  on public.doctor_tasks(subject_id, created_at desc);

alter table public.doctor_tasks enable row level security;
revoke all on public.doctor_tasks from anon;
grant select, insert, update, delete on public.doctor_tasks to authenticated;

drop policy if exists "doctor_tasks_read" on public.doctor_tasks;
create policy "doctor_tasks_read" on public.doctor_tasks for select to authenticated using (
  private.teaches_subject(subject_id)
  or (select private.is_admin())
  or (
    private.is_enrolled(subject_id)
    and (
      target_student_id = (select auth.uid())
      or (
        target_student_id is null
        and (
          target_section is null
          or target_section = (select section from public.profiles where id = (select auth.uid()))
        )
      )
    )
  )
);

drop policy if exists "doctor_tasks_write" on public.doctor_tasks;
create policy "doctor_tasks_write" on public.doctor_tasks for all to authenticated
  using (private.teaches_subject(subject_id))
  with check (teacher_id = (select auth.uid()) and private.teaches_subject(subject_id));

create table if not exists public.doctor_task_statuses (
  task_id    uuid not null references public.doctor_tasks(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'completed', 'needs_revision', 'excused')),
  feedback   text,
  updated_at timestamptz not null default now(),
  primary key (task_id, student_id)
);

alter table public.doctor_task_statuses enable row level security;
revoke all on public.doctor_task_statuses from anon;
grant select, insert, update, delete on public.doctor_task_statuses to authenticated;

drop policy if exists "doctor_task_statuses_read" on public.doctor_task_statuses;
create policy "doctor_task_statuses_read" on public.doctor_task_statuses for select to authenticated using (
  student_id = (select auth.uid())
  or (select private.is_admin())
  or exists (
    select 1 from public.doctor_tasks dt
     where dt.id = task_id and private.teaches_subject(dt.subject_id)
  )
);

drop policy if exists "doctor_task_statuses_write" on public.doctor_task_statuses;
create policy "doctor_task_statuses_write" on public.doctor_task_statuses for all to authenticated
  using (
    exists (
      select 1 from public.doctor_tasks dt
       where dt.id = task_id and private.teaches_subject(dt.subject_id)
    )
  )
  with check (
    exists (
      select 1 from public.doctor_tasks dt
       where dt.id = task_id and private.teaches_subject(dt.subject_id)
    )
  );

-- ط¥ط´ط¹ط§ط± ط§ظ„ط·ط§ظ„ط¨ طھظ„ظ‚ط§ط¦ظٹط§ظ‹ ط¹ظ†ط¯ ط¥ط¶ط§ظپط© طھظƒظ„ظٹظپ ط£ظˆ طھظ‚ظٹظٹظ… ط®ط§طµ ظ…ظ† ط§ظ„ط¯ظƒطھظˆط±
create or replace function private.notify_on_doctor_note()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub text;
begin
  if new.visible_to_student then
    select name into v_sub from public.subjects where id = new.subject_id;
    insert into public.notifications (user_id, title, body, link)
    values (
      new.student_id,
      'طھط®طµظٹطµ/طھظ‚ظٹظٹظ… ط¬ط¯ظٹط¯ ظپظٹ ' || coalesce(v_sub, 'ط§ظ„ظ…ط§ط¯ط©'),
      coalesce(nullif(trim(coalesce(new.note, '')), ''), 'ط£ط¶ط§ظپ ط¯ظƒطھظˆط± ط§ظ„ظ…ط§ط¯ط© طھظ‚ظٹظٹظ…ط§ظ‹ ط£ظˆ ظ†ظ‚ط§ط· ط¨ظˆظ†طµ ظ„ظƒ'),
      '/student/subjects/' || new.subject_id::text
    );
  end if;
  return new;
end;
$$;

drop trigger if exists teacher_student_notes_notify on public.teacher_student_notes;
create trigger teacher_student_notes_notify
  after insert or update on public.teacher_student_notes
  for each row execute function private.notify_on_doctor_note();

-- ---------------------------------------------------------------------
-- 5) ط­ط³ط§ط¨ ط§ظ„ط¹ظ…ط§ط¯ط© ط§ظ„ظ…ط¨ط§ط´ط± vdovvt4
-- ---------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_is_dean boolean := lower(coalesce(new.email, '')) in ('vdovvt4@gmail.com', 'vdovvt4@dean.tibbiya.app');
begin
  insert into public.profiles (
    id, email, phone, full_name, avatar_url, role, academic_title, onboarded
  )
  values (
    new.id,
    new.email,
    coalesce(new.phone, new.raw_user_meta_data->>'phone'),
    coalesce(
      new.raw_user_meta_data->>'full_name',
      new.raw_user_meta_data->>'name',
      case when v_is_dean then 'ط¹ظ…ط§ط¯ط© ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ†' else null end
    ),
    new.raw_user_meta_data->>'avatar_url',
    case when v_is_dean then 'admin'::public.user_role else null end,
    case when v_is_dean then 'ط¹ظ…ظٹط¯ ط§ظ„ظƒظ„ظٹط©' else null end,
    v_is_dean
  )
  on conflict (id) do update
    set role           = case when v_is_dean then 'admin'::public.user_role else public.profiles.role end,
        academic_title = case when v_is_dean then coalesce(public.profiles.academic_title, 'ط¹ظ…ظٹط¯ ط§ظ„ظƒظ„ظٹط©') else public.profiles.academic_title end,
        onboarded      = case when v_is_dean then true else public.profiles.onboarded end;

  if v_is_dean then
    insert into public.policy_acceptances (user_id, policy_version_id)
    select new.id, id from public.policy_versions where is_current
    on conflict do nothing;
  end if;

  return new;
end;
$$;

-- طھط±ظ‚ظٹط© ط£ظٹ ط­ط³ط§ط¨ ط­ط§ظ„ظٹ ظٹط·ط§ط¨ظ‚ vdovvt4 ط¥ظ„ظ‰ ط§ظ„ط¹ظ…ط§ط¯ط© ظپظˆط±ط§ظ‹
update public.profiles
   set role           = 'admin',
       academic_title = coalesce(academic_title, 'ط¹ظ…ظٹط¯ ط§ظ„ظƒظ„ظٹط©'),
       full_name      = coalesce(nullif(full_name, ''), 'ط¹ظ…ط§ط¯ط© ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ†'),
       onboarded      = true
 where lower(coalesce(email, '')) in ('vdovvt4@gmail.com', 'vdovvt4@dean.tibbiya.app');

insert into public.policy_acceptances (user_id, policy_version_id)
select p.id, pv.id
  from public.profiles p
  cross join public.policy_versions pv
 where pv.is_current
   and lower(coalesce(p.email, '')) in ('vdovvt4@gmail.com', 'vdovvt4@dean.tibbiya.app')
on conflict do nothing;
-- =====================================================================
--  ظ…ظ†طµط© ط·ط¨ظٹط© â€” ظƒظ„ظٹط© ط·ط¨ ط§ظ„ط£ط³ظ†ط§ظ† / ط¬ط§ظ…ط¹ط© ط£ظ‡ظ„ ط§ظ„ط¨ظٹطھ â€” ظ…ظ‚ط¯ظ…ط© ظ…ظ† ط´ط±ظƒط© FRD
--  Migration 0012: ط§ط¹طھظ…ط§ط¯ ط¬ط¯ظˆظ„ ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ†ظٹط© ط§ظ„ط±ط³ظ…ظٹ (2026 - 2027)
--   1) ط¥ط¶ط§ظپط© ظٹظˆظ… ط§ظ„ط³ط¨طھ + ط¯ط¹ظ… ظ†ط¸ط±ظٹ+ط¹ظ…ظ„ظٹ ظپظٹ ط§ظ„ط¬ط¯ظˆظ„ + ظ‚ط±ط§ط،ط© ط§ظ„ط¬ط¯ظˆظ„ ظ„ظ„ط¬ظ…ظٹط¹
--   2) ط¥ط¶ط§ظپط© ظ…ظˆط§ط¯ ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ†ظٹط© ط§ظ„ظ†ط§ظ‚طµط© (ط§ظ„طھط´ط±ظٹط­ ط§ظ„ط¨ط´ط±ظٹ ط§ظ„ط¹ط§ظ… ظ†ط¸ط±ظٹ/ط¹ظ…ظ„ظٹ + ط¬ط±ط§ط¦ظ… ط§ظ„ط¨ط¹ط«)
--   3) طھط­ط¯ظٹط« ط§ظ„ط´ط¹ط¨ ظˆط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ظپط±ط¹ظٹط© (A, B, A1, A2, B1, B2)
--   4) ط¯ط¹ظ… ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ط´ط¹ط¨ط© ط§ظ„ط±ط¦ظٹط³ظٹط© (A ظٹط´ظ…ظ„ A1 ظˆ A2طŒ ظˆ B ظٹط´ظ…ظ„ B1 ظˆ B2) ظپظٹ ط§ظ„ظ…ط­ط§ط¶ط±ط§طھ ظˆط§ظ„ظ€ QR
--   5) طھط¹ط¨ط¦ط© ط¬ط¯ظˆظ„ ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ†ظٹط© ط§ظ„ط±ط³ظ…ظٹ (2026 - 2027) ط¨ط§ظ„ظƒط§ظ…ظ„ ظ…ط¹ ط§ظ„ظ‚ط§ط¹ط§طھ (4 ظˆ 5)
-- =====================================================================

-- 1) طھظˆط³ظٹط¹ ط£ظٹط§ظ… ط§ظ„ط¬ط¯ظˆظ„ ظ„طھط´ظ…ظ„ ظٹظˆظ… ط§ظ„ط³ط¨طھطŒ ظˆطھظˆط³ظٹط¹ course_type ظ„ظٹط´ظ…ظ„ 'both' ظ„ظ€ (LEC.+LAB.)
do $$
declare
  v_con text;
begin
  for v_con in
    select conname
      from pg_constraint
     where conrelid = 'public.college_schedules'::regclass
       and contype = 'c'
       and (pg_get_constraintdef(oid) like '%day_of_week%' or pg_get_constraintdef(oid) like '%course_type%')
  loop
    execute format('alter table public.college_schedules drop constraint if exists %I', v_con);
  end loop;
end $$;

alter table public.college_schedules
  add constraint college_schedules_day_of_week_check
    check (day_of_week in ('ط§ظ„ط³ط¨طھ', 'ط§ظ„ط£ط­ط¯', 'ط§ظ„ط¥ط«ظ†ظٹظ†', 'ط§ظ„ط«ظ„ط§ط«ط§ط،', 'ط§ظ„ط£ط±ط¨ط¹ط§ط،', 'ط§ظ„ط®ظ…ظٹط³')),
  add constraint college_schedules_course_type_check
    check (course_type in ('theory', 'practical', 'both'));

grant select on public.college_schedules to anon, authenticated;
drop policy if exists "college_schedules_read" on public.college_schedules;
create policy "college_schedules_read" on public.college_schedules for select to anon, authenticated using (true);

-- 2) طھط­ط¯ظٹط« ط§ظ„ط´ط¹ط¨ ظˆط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ظپط±ط¹ظٹط© ط§ظ„ظ…ط¹طھظ…ط¯ط©
insert into public.app_settings (key, value)
values ('sections', '["A1", "A2", "B1", "B2", "A", "B", "C", "D"]'::jsonb)
on conflict (key) do update set value = excluded.value;

-- 3) ط¥ظƒظ…ط§ظ„ ظ…ظˆط§ط¯ ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ†ظٹط© ط§ظ„ظ…ط·ط§ط¨ظ‚ط© ظ„ظ„ط¬ط¯ظˆظ„ ط§ظ„ط±ط³ظ…ظٹ 2026-2027
do $$
declare
  v_anat_theory_id uuid;
begin
  -- ط§ظ„طھط´ط±ظٹط­ ط§ظ„ط¨ط´ط±ظٹ ط§ظ„ط¹ط§ظ… (ظ†ط¸ط±ظٹ + ط¹ظ…ظ„ظٹ ظ…ط³طھظ‚ظ„ط§ظ†)
  insert into public.subjects (stage_id, name, name_en, has_practical, course_type)
  values (2, 'ط§ظ„طھط´ط±ظٹط­ ط§ظ„ط¨ط´ط±ظٹ ط§ظ„ط¹ط§ظ… (ظ†ط¸ط±ظٹ)', 'Human Anatomy (Theory)', false, 'theory')
  on conflict (stage_id, name, course_type) do update
    set name_en = excluded.name_en
  returning id into v_anat_theory_id;

  insert into public.subjects (stage_id, name, name_en, has_practical, course_type, parent_subject_id)
  values (2, 'ط§ظ„طھط´ط±ظٹط­ ط§ظ„ط¨ط´ط±ظٹ ط§ظ„ط¹ط§ظ… (ط¹ظ…ظ„ظٹ)', 'Human Anatomy (Practical)', false, 'practical', v_anat_theory_id)
  on conflict (stage_id, name, course_type) do update
    set name_en = excluded.name_en,
        parent_subject_id = coalesce(public.subjects.parent_subject_id, v_anat_theory_id);

  -- ط¬ط±ط§ط¦ظ… ط§ظ„ط¨ط¹ط« (ظ†ط¸ط±ظٹ ظپظ‚ط· ط­ط³ط¨ ط§ظ„ط¬ط¯ظˆظ„)
  insert into public.subjects (stage_id, name, name_en, has_practical, course_type)
  values (2, 'ط¬ط±ط§ط¦ظ… ط§ظ„ط¨ط¹ط«', 'Crimes of the Ba''ath Regime', false, 'theory')
  on conflict (stage_id, name, course_type) do update
    set name_en = excluded.name_en;
end $$;

-- 4) ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ظ…ط¬ظ…ظˆط¹ط© ط§ظ„ط±ط¦ظٹط³ظٹط© (A طھط¶ظ… A1/A2طŒ ظˆ B طھط¶ظ… B1/B2) ظپظٹ ط±ط¤ظٹط© ط§ظ„ظ…ط­ط§ط¶ط±ط§طھ ظˆطھط³ط¬ظٹظ„ ط­ط¶ظˆط± QR
create or replace function private.section_matches(p_target text, p_student text)
returns boolean
language sql
immutable
as $$
  select case
    when p_target is null or trim(p_target) = '' then true
    when p_student is null or trim(p_student) = '' then false
    when upper(trim(p_student)) = upper(trim(p_target)) then true
    when upper(trim(p_target)) = 'A1+A2' and upper(trim(p_student)) in ('A', 'A1', 'A2') then true
    when upper(trim(p_target)) = 'B1+B2' and upper(trim(p_student)) in ('B', 'B1', 'B2') then true
    when char_length(trim(p_target)) = 1 and upper(trim(p_student)) like upper(trim(p_target)) || '%' then true
    else false
  end;
$$;

grant execute on function private.section_matches(text, text) to authenticated;

create or replace function private.can_view_lecture(p_lecture uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.lectures l
    where l.id = p_lecture and (
      private.is_admin()
      or private.teaches_subject(l.subject_id)
      or (
        l.published and private.is_enrolled(l.subject_id) and (
          l.visibility = 'public'
          or exists (
            select 1 from public.lecture_access a
            left join public.profiles me on me.id = (select auth.uid())
            where a.lecture_id = l.id
              and (
                a.student_id = (select auth.uid())
                or (a.section is not null and private.section_matches(a.section, me.section))
              )
          )
        )
      )
    )
  );
$$;

create or replace function public.submit_qr_attendance(p_session uuid, p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid             uuid := (select auth.uid());
  v_subject_id      uuid;
  v_title           text;
  v_session_section text;
  v_is_open         boolean;
  v_secret          text;
  v_subject_name    text;
  v_student_section text;
  v_student_role    public.user_role;
  v_now             bigint;
  v_slot            bigint;
  v_tok_curr        text;
  v_tok_prev        text;
  v_clean           text := lower(trim(coalesce(p_token, '')));
begin
  if v_uid is null then
    raise exception 'ظٹط¬ط¨ طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ط£ظˆظ„ط§ظ‹' using errcode = '28000';
  end if;

  select role, section
    into v_student_role, v_student_section
    from public.profiles
   where id = v_uid;

  if v_student_role is distinct from 'student' then
    raise exception 'طھط³ط¬ظٹظ„ ط§ظ„ط­ط¶ظˆط± ط¨ط§ظ„ط±ظ…ط² ظ…ط®طµطµ ظ„ظ„ط·ظ„ط§ط¨ ظپظ‚ط·';
  end if;

  select s.subject_id, s.title, s.section, s.is_open, s.qr_secret, sub.name
    into v_subject_id, v_title, v_session_section, v_is_open, v_secret, v_subject_name
    from public.attendance_sessions s
    join public.subjects sub on sub.id = s.subject_id
   where s.id = p_session;

  if v_subject_id is null then
    raise exception 'ط¬ظ„ط³ط© ط§ظ„ط­ط¶ظˆط± ط؛ظٹط± ظ…ظˆط¬ظˆط¯ط©';
  end if;

  if not v_is_open then
    raise exception 'طھظ… ط¥ط؛ظ„ط§ظ‚ ط¬ظ„ط³ط© ط§ظ„ط­ط¶ظˆط± ظ…ظ† ظ‚ط¨ظ„ ط§ظ„ط£ط³طھط§ط°';
  end if;

  if not private.is_enrolled(v_subject_id) then
    raise exception 'ط£ظ†طھ ط؛ظٹط± ظ…ط³ط¬ظ‘ظ„ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ظ…ط§ط¯ط©';
  end if;

  if v_session_section is not null and not private.section_matches(v_session_section, v_student_section) then
    raise exception 'ظ‡ط°ظ‡ ط§ظ„ط¬ظ„ط³ط© ظ…ط®طµطµط© ظ„ط´ط¹ط¨ط© % ظپظ‚ط·', v_session_section;
  end if;

  v_now      := extract(epoch from now())::bigint;
  v_slot     := v_now / 15;
  v_tok_curr := left(encode(hmac(convert_to(p_session::text || ':' || v_slot::text, 'utf8'), convert_to(v_secret, 'utf8'), 'sha256'), 'hex'), 12);
  v_tok_prev := left(encode(hmac(convert_to(p_session::text || ':' || (v_slot - 1)::text, 'utf8'), convert_to(v_secret, 'utf8'), 'sha256'), 'hex'), 12);

  if v_clean <> v_tok_curr and v_clean <> v_tok_prev then
    raise exception 'ط±ظ…ط² ط§ظ„ط­ط¶ظˆط± ظ…ظ†طھظ‡ظٹ ط§ظ„طµظ„ط§ط­ظٹط© ط£ظˆ ط؛ظٹط± طµط­ظٹط­طŒ ط§ظ…ط³ط­ ط§ظ„ط±ظ…ط² ط§ظ„ط¸ط§ظ‡ط± ط­ط§ظ„ظٹط§ظ‹';
  end if;

  insert into public.attendance_records (session_id, student_id, status, method, recorded_by, recorded_at)
  values (p_session, v_uid, 'present', 'qr', v_uid, now())
  on conflict (session_id, student_id)
  do update set status = 'present', method = 'qr', recorded_by = v_uid, recorded_at = now();

  return jsonb_build_object(
    'ok', true,
    'session_title', v_title,
    'subject_name', v_subject_name
  );
end;
$$;

-- 5) ط¥ط¯ط±ط§ط¬ ط¬ط¯ظˆظ„ ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ†ظٹط© ط§ظ„ط±ط³ظ…ظٹ (2026 - 2027) ط¨ط§ظ„ظƒط§ظ…ظ„
do $$
declare
  v_prostho_th uuid;
  v_prostho_pr uuid;
  v_biochem_th uuid;
  v_biochem_pr uuid;
  v_anat_th    uuid;
  v_anat_pr    uuid;
  v_physio_th  uuid;
  v_physio_pr  uuid;
  v_dm_th      uuid;
  v_ghist_th   uuid;
  v_ghist_pr   uuid;
  v_ohist_th   uuid;
  v_ohist_pr   uuid;
  v_baath_th   uuid;
begin
  select id into v_prostho_th from public.subjects where stage_id = 2 and course_type = 'theory' and name like 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ%' limit 1;
  select id into v_prostho_pr from public.subjects where stage_id = 2 and course_type = 'practical' and name like 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ%' limit 1;
  select id into v_biochem_th from public.subjects where stage_id = 2 and course_type = 'theory' and name like 'ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط­ظٹط§طھظٹط©%' limit 1;
  select id into v_biochem_pr from public.subjects where stage_id = 2 and course_type = 'practical' and name like 'ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط­ظٹط§طھظٹط©%' limit 1;
  select id into v_anat_th    from public.subjects where stage_id = 2 and course_type = 'theory' and name like 'ط§ظ„طھط´ط±ظٹط­ ط§ظ„ط¨ط´ط±ظٹ ط§ظ„ط¹ط§ظ…%' limit 1;
  select id into v_anat_pr    from public.subjects where stage_id = 2 and course_type = 'practical' and name like 'ط§ظ„طھط´ط±ظٹط­ ط§ظ„ط¨ط´ط±ظٹ ط§ظ„ط¹ط§ظ…%' limit 1;
  select id into v_physio_th  from public.subjects where stage_id = 2 and course_type = 'theory' and name like 'ط§ظ„ظپط³ظ„ط¬ط©%' limit 1;
  select id into v_physio_pr  from public.subjects where stage_id = 2 and course_type = 'practical' and name like 'ط§ظ„ظپط³ظ„ط¬ط©%' limit 1;
  select id into v_dm_th      from public.subjects where stage_id = 2 and course_type = 'theory' and name like 'ط§ظ„ظ…ظˆط§ط¯ ط§ظ„ط³ظ†ظٹط©%' limit 1;
  select id into v_ghist_th   from public.subjects where stage_id = 2 and course_type = 'theory' and name like 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ط¹ط§ظ…%' limit 1;
  select id into v_ghist_pr   from public.subjects where stage_id = 2 and course_type = 'practical' and name like 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ط¹ط§ظ…%' limit 1;
  select id into v_ohist_th   from public.subjects where stage_id = 2 and course_type = 'theory' and name like 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ظپظ…ظˆظٹط©%' limit 1;
  select id into v_ohist_pr   from public.subjects where stage_id = 2 and course_type = 'practical' and name like 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ظپظ…ظˆظٹط©%' limit 1;
  select id into v_baath_th   from public.subjects where stage_id = 2 and course_type = 'theory' and name = 'ط¬ط±ط§ط¦ظ… ط§ظ„ط¨ط¹ط«' limit 1;

  delete from public.college_schedules where stage_id = 2;

  insert into public.college_schedules
    (stage_id, subject_id, subject_name, course_type, section, day_of_week, time_slot, room, instructor_name)
  values
    -- ط§ظ„ط³ط¨طھ (Saturday): ظ…ط®طھط¨ط±ط§طھ ط¹ظ…ظ„ظٹ ظ„ظ„ظ…ط¬ظ…ظˆط¹ط§طھ A1 / A2 / B1 / B2
    (2, v_prostho_pr, 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ (ط¹ظ…ظ„ظٹ) â€” Prosthodontic', 'practical', 'A1', 'ط§ظ„ط³ط¨طھ', '8:30-10:00', 'ظ…ط®طھط¨ط± ط§ظ„طھط¹ظˆظٹط¶ط§طھ', null),
    (2, v_biochem_pr, 'ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط­ظٹط§طھظٹط© (ط¹ظ…ظ„ظٹ) â€” Biochemistry', 'practical', 'B2', 'ط§ظ„ط³ط¨طھ', '8:30-10:00', 'ظ…ط®طھط¨ط± ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط­ظٹط§طھظٹط©', null),
    (2, v_anat_pr,    'ط§ظ„طھط´ط±ظٹط­ ط§ظ„ط¨ط´ط±ظٹ ط§ظ„ط¹ط§ظ… (ط¹ظ…ظ„ظٹ) â€” Human Anatomy', 'practical', 'A2', 'ط§ظ„ط³ط¨طھ', '8:30-10:00', 'ظ…ط®طھط¨ط± ط§ظ„طھط´ط±ظٹط­', null),
    (2, v_physio_pr,  'ط§ظ„ظپط³ظ„ط¬ط© (ط¹ظ…ظ„ظٹ) â€” Physiology', 'practical', 'B1', 'ط§ظ„ط³ط¨طھ', '8:30-10:00', 'ظ…ط®طھط¨ط± ط§ظ„ظپط³ظ„ط¬ط©', null),

    (2, v_prostho_pr, 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ (ط¹ظ…ظ„ظٹ) â€” Prosthodontic', 'practical', 'A2', 'ط§ظ„ط³ط¨طھ', '10:00-11:30', 'ظ…ط®طھط¨ط± ط§ظ„طھط¹ظˆظٹط¶ط§طھ', null),
    (2, v_biochem_pr, 'ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط­ظٹط§طھظٹط© (ط¹ظ…ظ„ظٹ) â€” Biochemistry', 'practical', 'B1', 'ط§ظ„ط³ط¨طھ', '10:00-11:30', 'ظ…ط®طھط¨ط± ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط­ظٹط§طھظٹط©', null),
    (2, v_anat_pr,    'ط§ظ„طھط´ط±ظٹط­ ط§ظ„ط¨ط´ط±ظٹ ط§ظ„ط¹ط§ظ… (ط¹ظ…ظ„ظٹ) â€” Human Anatomy', 'practical', 'A1', 'ط§ظ„ط³ط¨طھ', '10:00-11:30', 'ظ…ط®طھط¨ط± ط§ظ„طھط´ط±ظٹط­', null),
    (2, v_physio_pr,  'ط§ظ„ظپط³ظ„ط¬ط© (ط¹ظ…ظ„ظٹ) â€” Physiology', 'practical', 'B2', 'ط§ظ„ط³ط¨طھ', '10:00-11:30', 'ظ…ط®طھط¨ط± ط§ظ„ظپط³ظ„ط¬ط©', null),

    (2, v_prostho_pr, 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ (ط¹ظ…ظ„ظٹ) â€” Prosthodontic', 'practical', 'B2', 'ط§ظ„ط³ط¨طھ', '11:30-1:00', 'ظ…ط®طھط¨ط± ط§ظ„طھط¹ظˆظٹط¶ط§طھ', null),
    (2, v_biochem_pr, 'ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط­ظٹط§طھظٹط© (ط¹ظ…ظ„ظٹ) â€” Biochemistry', 'practical', 'A1', 'ط§ظ„ط³ط¨طھ', '11:30-1:00', 'ظ…ط®طھط¨ط± ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط­ظٹط§طھظٹط©', null),
    (2, v_anat_pr,    'ط§ظ„طھط´ط±ظٹط­ ط§ظ„ط¨ط´ط±ظٹ ط§ظ„ط¹ط§ظ… (ط¹ظ…ظ„ظٹ) â€” Human Anatomy', 'practical', 'B1', 'ط§ظ„ط³ط¨طھ', '11:30-1:00', 'ظ…ط®طھط¨ط± ط§ظ„طھط´ط±ظٹط­', null),
    (2, v_physio_pr,  'ط§ظ„ظپط³ظ„ط¬ط© (ط¹ظ…ظ„ظٹ) â€” Physiology', 'practical', 'A2', 'ط§ظ„ط³ط¨طھ', '11:30-1:00', 'ظ…ط®طھط¨ط± ط§ظ„ظپط³ظ„ط¬ط©', null),

    (2, v_prostho_pr, 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ (ط¹ظ…ظ„ظٹ) â€” Prosthodontic', 'practical', 'B1', 'ط§ظ„ط³ط¨طھ', '1:00-2:30', 'ظ…ط®طھط¨ط± ط§ظ„طھط¹ظˆظٹط¶ط§طھ', null),
    (2, v_biochem_pr, 'ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط­ظٹط§طھظٹط© (ط¹ظ…ظ„ظٹ) â€” Biochemistry', 'practical', 'A2', 'ط§ظ„ط³ط¨طھ', '1:00-2:30', 'ظ…ط®طھط¨ط± ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط­ظٹط§طھظٹط©', null),
    (2, v_anat_pr,    'ط§ظ„طھط´ط±ظٹط­ ط§ظ„ط¨ط´ط±ظٹ ط§ظ„ط¹ط§ظ… (ط¹ظ…ظ„ظٹ) â€” Human Anatomy', 'practical', 'B2', 'ط§ظ„ط³ط¨طھ', '1:00-2:30', 'ظ…ط®طھط¨ط± ط§ظ„طھط´ط±ظٹط­', null),
    (2, v_physio_pr,  'ط§ظ„ظپط³ظ„ط¬ط© (ط¹ظ…ظ„ظٹ) â€” Physiology', 'practical', 'A1', 'ط§ظ„ط³ط¨طھ', '1:00-2:30', 'ظ…ط®طھط¨ط± ط§ظ„ظپط³ظ„ط¬ط©', null),

    -- ط§ظ„ط£ط­ط¯ (Sunday): ظ…ط­ط§ط¶ط±ط§طھ ظ†ط¸ط±ظٹ (LEC.) â€” ط§ظ„ظ…ط¬ظ…ظˆط¹ط© A ظ‚ط§ط¹ط© 4 / ط§ظ„ظ…ط¬ظ…ظˆط¹ط© B ظ‚ط§ط¹ط© 5
    (2, v_prostho_th, 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ (ظ†ط¸ط±ظٹ) â€” Prosthodontic (LEC.)', 'theory', 'A', 'ط§ظ„ط£ط­ط¯', '8:30-10:00', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 4', null),
    (2, v_baath_th,   'ط¬ط±ط§ط¦ظ… ط§ظ„ط¨ط¹ط« (LEC.)', 'theory', 'B', 'ط§ظ„ط£ط­ط¯', '8:30-10:00', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 5', null),
    (2, v_prostho_th, 'ط§ظ„طھط¹ظˆظٹط¶ط§طھ (ظ†ط¸ط±ظٹ) â€” Prosthodontic (LEC.)', 'theory', 'B', 'ط§ظ„ط£ط­ط¯', '10:00-11:30', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 5', null),
    (2, v_biochem_th, 'ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط­ظٹط§طھظٹط© (ظ†ط¸ط±ظٹ) â€” Biochemistry (LEC.)', 'theory', 'A', 'ط§ظ„ط£ط­ط¯', '10:00-11:30', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 4', null),
    (2, v_biochem_th, 'ط§ظ„ظƒظٹظ…ظٹط§ط، ط§ظ„ط­ظٹط§طھظٹط© (ظ†ط¸ط±ظٹ) â€” Biochemistry (LEC.)', 'theory', 'B', 'ط§ظ„ط£ط­ط¯', '11:30-1:00', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 5', null),
    (2, v_baath_th,   'ط¬ط±ط§ط¦ظ… ط§ظ„ط¨ط¹ط« (LEC.)', 'theory', 'A', 'ط§ظ„ط£ط­ط¯', '11:30-1:00', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 4', null),

    -- ط§ظ„ط¥ط«ظ†ظٹظ† (Monday): ط§ظ„ظ…ظˆط§ط¯ ط§ظ„ط³ظ†ظٹط© (LEC.+LAB.) + ط§ظ„طھط´ط±ظٹط­ (LEC.) + ط§ظ„ظپط³ظ„ط¬ط© (LEC.)
    (2, v_dm_th,     'ط§ظ„ظ…ظˆط§ط¯ ط§ظ„ط³ظ†ظٹط© â€” Dental Material (LEC.+LAB.)', 'both', 'A', 'ط§ظ„ط¥ط«ظ†ظٹظ†', '8:30-10:00', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 4 + ط§ظ„ظ…ط®طھط¨ط±', null),
    (2, v_anat_th,   'ط§ظ„طھط´ط±ظٹط­ ط§ظ„ط¨ط´ط±ظٹ ط§ظ„ط¹ط§ظ… â€” Human Anatomy (LEC.)', 'theory', 'B', 'ط§ظ„ط¥ط«ظ†ظٹظ†', '8:30-10:00', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 5', null),
    (2, v_dm_th,     'ط§ظ„ظ…ظˆط§ط¯ ط§ظ„ط³ظ†ظٹط© â€” Dental Material (LEC.+LAB.)', 'both', 'B', 'ط§ظ„ط¥ط«ظ†ظٹظ†', '10:00-11:30', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 5 + ط§ظ„ظ…ط®طھط¨ط±', null),
    (2, v_anat_th,   'ط§ظ„طھط´ط±ظٹط­ ط§ظ„ط¨ط´ط±ظٹ ط§ظ„ط¹ط§ظ… â€” Human Anatomy (LEC.)', 'theory', 'A', 'ط§ظ„ط¥ط«ظ†ظٹظ†', '10:00-11:30', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 4', null),
    (2, v_physio_th, 'ط§ظ„ظپط³ظ„ط¬ط© â€” Physiology (LEC.)', 'theory', 'A', 'ط§ظ„ط¥ط«ظ†ظٹظ†', '11:30-1:00', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 4', null),
    (2, v_physio_th, 'ط§ظ„ظپط³ظ„ط¬ط© â€” Physiology (LEC.)', 'theory', 'B', 'ط§ظ„ط¥ط«ظ†ظٹظ†', '1:00-2:30', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 5', null),

    -- ط§ظ„ط«ظ„ط§ط«ط§ط، (Tuesday): ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ظپظ…ظˆظٹط© ظˆط§ظ„ط¹ط§ظ…ط© ظ†ط¸ط±ظٹ (LEC.) ظˆط¹ظ…ظ„ظٹ (A1+A2 / B1+B2)
    (2, v_ohist_th, 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ظپظ…ظˆظٹط© â€” Oral Histology (LEC.)', 'theory', 'A', 'ط§ظ„ط«ظ„ط§ط«ط§ط،', '8:30-10:00', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 4', null),
    (2, v_ghist_th, 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ط¹ط§ظ… â€” General Histology (LEC.)', 'theory', 'B', 'ط§ظ„ط«ظ„ط§ط«ط§ط،', '8:30-10:00', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 5', null),
    (2, v_ohist_th, 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ظپظ…ظˆظٹط© â€” Oral Histology (LEC.)', 'theory', 'B', 'ط§ظ„ط«ظ„ط§ط«ط§ط،', '10:00-11:30', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 5', null),
    (2, v_ghist_th, 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ط¹ط§ظ… â€” General Histology (LEC.)', 'theory', 'A', 'ط§ظ„ط«ظ„ط§ط«ط§ط،', '10:00-11:30', 'ظ‚ط§ط¹ط© ط±ظ‚ظ… 4', null),
    (2, v_ghist_pr, 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ط¹ط§ظ… (ط¹ظ…ظ„ظٹ) â€” General Histology', 'practical', 'B1+B2', 'ط§ظ„ط«ظ„ط§ط«ط§ط،', '11:30-1:00', 'ظ…ط®طھط¨ط± ط§ظ„ط£ظ†ط³ط¬ط©', null),
    (2, v_ohist_pr, 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ظپظ…ظˆظٹط© (ط¹ظ…ظ„ظٹ) â€” Oral Histology', 'practical', 'A1+A2', 'ط§ظ„ط«ظ„ط§ط«ط§ط،', '11:30-1:00', 'ظ…ط®طھط¨ط± ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ظپظ…ظˆظٹط©', null),
    (2, v_ghist_pr, 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ط¹ط§ظ… (ط¹ظ…ظ„ظٹ) â€” General Histology', 'practical', 'A1+A2', 'ط§ظ„ط«ظ„ط§ط«ط§ط،', '1:00-2:30', 'ظ…ط®طھط¨ط± ط§ظ„ط£ظ†ط³ط¬ط©', null),
    (2, v_ohist_pr, 'ط¹ظ„ظ… ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ظپظ…ظˆظٹط© (ط¹ظ…ظ„ظٹ) â€” Oral Histology', 'practical', 'B1+B2', 'ط§ظ„ط«ظ„ط§ط«ط§ط،', '1:00-2:30', 'ظ…ط®طھط¨ط± ط§ظ„ط£ظ†ط³ط¬ط© ط§ظ„ظپظ…ظˆظٹط©', null);
end $$;
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
