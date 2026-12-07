-- =====================================================================
--  منصة طبية — كلية طب الأسنان / جامعة أهل البيت — مقدمة من شركة FRD
--  Migration 0001: الهيكل الأساسي + الحماية (RLS) + الدوال + البيانات الأولية
-- =====================================================================

create extension if not exists pgcrypto;

-- مخطط خاص (غير مكشوف عبر الـ API) لدوال الصلاحيات
create schema if not exists private;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------------
-- الأنواع
-- ---------------------------------------------------------------------
create type public.user_role         as enum ('student', 'teacher', 'admin');
create type public.teacher_status    as enum ('pending', 'approved', 'rejected');
create type public.lecture_visibility as enum ('public', 'private');
create type public.attendance_status as enum ('present', 'absent', 'excused', 'late');
create type public.grade_category    as enum ('daily', 'monthly', 'practical', 'midterm', 'final');

-- ---------------------------------------------------------------------
-- الجداول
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

-- من يستطيع رؤية المحاضرة الخاصة: طالب محدد أو شعبة كاملة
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
-- دوال الصلاحيات (في المخطط الخاص، تُستخدم داخل سياسات RLS)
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
-- المشغلات (Triggers)
-- ---------------------------------------------------------------------

-- إنشاء ملف تعريف تلقائياً عند أول دخول بحساب Google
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

-- تحديث updated_at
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

-- تسجيل الطلاب تلقائياً في أي مادة جديدة تضاف لمرحلتهم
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

-- سجل التدقيق: كل تعديل على الدرجات والحضور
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
-- دوال RPC عامة (تستدعى من التطبيق) — كلها تتحقق من auth.uid()
-- ---------------------------------------------------------------------

-- إكمال الحساب لأول مرة (طالب أو أستاذ)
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
    raise exception 'غير مسجل الدخول' using errcode = '28000';
  end if;

  if exists (select 1 from public.profiles where id = v_uid and onboarded) then
    raise exception 'تم إكمال الحساب مسبقاً';
  end if;

  if p_role = 'admin' then
    raise exception 'لا يمكن اختيار دور الإدارة';
  end if;

  if char_length(coalesce(trim(p_full_name), '')) < 3 then
    raise exception 'الاسم قصير جداً';
  end if;

  if p_role = 'student' then
    if p_stage_id is null then
      raise exception 'يجب اختيار المرحلة';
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
      raise exception 'يجب إضافة مادة واحدة على الأقل';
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

    -- إشعار للإدارة
    insert into public.notifications (user_id, title, body, link)
    select p.id, 'طلب توثيق أستاذ جديد (بانتظار موافقة العمادة)', trim(p_full_name) || ' بانتظار التوثيق', '/admin'
    from public.profiles p where p.role = 'admin';
  end if;
end;
$$;

-- الموافقة على النسخة الحالية من سياسة الاستخدام
create or replace function public.accept_current_policy()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'غير مسجل الدخول' using errcode = '28000';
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

-- توثيق / رفض أستاذ (للإدارة فقط)
create or replace function public.set_teacher_status(p_teacher uuid, p_status public.teacher_status)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception 'غير مصرح' using errcode = '42501';
  end if;

  update public.profiles set teacher_status = p_status
   where id = p_teacher and role = 'teacher';

  insert into public.notifications (user_id, title, body, link)
  values (
    p_teacher,
    case when p_status = 'approved' then 'تم توثيق حسابك 🎉' else 'تم رفض طلب التوثيق' end,
    case when p_status = 'approved' then 'يمكنك الآن رفع المحاضرات وإدارة الحضور والدرجات' else 'يرجى مراجعة عمادة الكلية' end,
    '/teacher'
  );
end;
$$;

-- إضافة مادة جديدة للأستاذ بعد التسجيل
create or replace function public.teacher_add_subject(p_stage_id smallint, p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_subject_id uuid;
begin
  if not exists (select 1 from public.profiles where id = v_uid and role = 'teacher') then
    raise exception 'غير مصرح' using errcode = '42501';
  end if;
  if char_length(coalesce(trim(p_name), '')) < 2 then
    raise exception 'اسم المادة قصير جداً';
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
-- الصلاحيات على الجداول (Grants) + تفعيل RLS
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

-- profiles: المستخدم يعدّل اسمه وصورته وشعبته فقط — الدور والتوثيق عبر دوال RPC
grant select on public.profiles to authenticated;
grant update (full_name, avatar_url, section) on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- سياسات RLS
-- ---------------------------------------------------------------------

-- stages / policy_versions: قراءة للجميع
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

-- attendance_sessions (الطالب لا يرى qr_secret عبر عمود محمي — انظر الملاحظة أدناه)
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

-- audit_logs: الإدارة فقط
create policy "audit_logs_admin" on public.audit_logs for select to authenticated
  using ((select private.is_admin()));

-- إخفاء رمز QR عن الطلاب: صلاحية على مستوى الأعمدة
revoke select on public.attendance_sessions from authenticated;
grant select (id, subject_id, teacher_id, title, is_practical, section, session_date, is_open, opened_at, closed_at)
  on public.attendance_sessions to authenticated;

-- ---------------------------------------------------------------------
-- التخزين: حاوية خاصة لملفات المحاضرات — المسار: {subject_id}/{lecture_id}/{file}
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
-- البيانات الأولية
-- ---------------------------------------------------------------------
insert into public.stages (id, name) values
  (1, 'المرحلة الأولى'),
  (2, 'المرحلة الثانية'),
  (3, 'المرحلة الثالثة'),
  (4, 'المرحلة الرابعة'),
  (5, 'المرحلة الخامسة');

insert into public.subjects (stage_id, name, has_practical) values
  (1, 'التشريح العام', true),
  (1, 'علم الأحياء', true),
  (1, 'الكيمياء الطبية', true),
  (1, 'الفيزياء الطبية', true),
  (1, 'تشريح الأسنان', true),
  (2, 'علم الأنسجة العام', true),
  (2, 'علم الأنسجة الفموية', true),
  (2, 'الفسلجة', true),
  (2, 'الكيمياء الحياتية', true),
  (2, 'المواد السنية', true),
  (2, 'التعويضات (ما قبل السريري)', true),
  (3, 'علم الأمراض العام', true),
  (3, 'الأحياء المجهرية', true),
  (3, 'علم الأدوية', true),
  (3, 'الحشوات (ما قبل السريري)', true),
  (3, 'التعويضات', true),
  (3, 'الأشعة الفموية', true),
  (4, 'جراحة الفم', true),
  (4, 'أمراض الفم', true),
  (4, 'تقويم الأسنان', true),
  (4, 'طب أسنان الأطفال', true),
  (4, 'أمراض اللثة', true),
  (4, 'التعويضات', true),
  (4, 'الحشوات وعلاج الجذور', true),
  (4, 'الطب العام', false),
  (4, 'الجراحة العامة', false),
  (5, 'جراحة الفم', true),
  (5, 'تقويم الأسنان', true),
  (5, 'طب أسنان الأطفال', true),
  (5, 'طب الأسنان الوقائي', true),
  (5, 'أمراض اللثة', true),
  (5, 'التعويضات', true),
  (5, 'الحشوات وعلاج الجذور', true),
  (5, 'طب الفم', true);

insert into public.policy_versions (version, summary, is_current) values
  ('1.0', 'الإصدار الأول من سياسة الاستخدام والخصوصية لمنصة طب الأسنان', true);

insert into public.app_settings (key, value) values
  -- عدد الغيابات في المادة: 3 = إنذار أولي، 6 = إنذار نهائي
  ('absence_thresholds', '{"first_warning": 3, "final_warning": 6}'::jsonb),
  ('institution', '{"university": "جامعة أهل البيت", "college": "كلية طب الأسنان", "platform": "طبية"}'::jsonb),
  ('sections', '["A", "B", "C", "D"]'::jsonb);



-- =====================================================================
--  منصة طبية — كلية طب الأسنان / جامعة أهل البيت — مقدمة من شركة FRD
--  Migration 0002: دوال QR للحضور + إشعارات الإعلانات وإنذارات الغياب
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) توليد رمز QR متغيّر كل 15 ثانية للأستاذ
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
    raise exception 'غير مسجل الدخول' using errcode = '28000';
  end if;

  select subject_id, is_open, qr_secret
    into v_subject_id, v_is_open, v_secret
    from public.attendance_sessions
   where id = p_session;

  if v_subject_id is null then
    raise exception 'جلسة الحضور غير موجودة';
  end if;

  if not private.teaches_subject(v_subject_id) and not private.is_admin() then
    raise exception 'غير مصرح لك بعرض رمز هذه الجلسة' using errcode = '42501';
  end if;

  if not v_is_open then
    raise exception 'جلسة الحضور مغلقة حالياً';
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
-- 2) تسجيل حضور الطالب عبر رابط/مسح QR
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
    raise exception 'يجب تسجيل الدخول أولاً' using errcode = '28000';
  end if;

  select role, section
    into v_student_role, v_student_section
    from public.profiles
   where id = v_uid;

  if v_student_role is distinct from 'student' then
    raise exception 'تسجيل الحضور بالرمز مخصص للطلاب فقط';
  end if;

  select s.subject_id, s.title, s.section, s.is_open, s.qr_secret, sub.name
    into v_subject_id, v_title, v_session_section, v_is_open, v_secret, v_subject_name
    from public.attendance_sessions s
    join public.subjects sub on sub.id = s.subject_id
   where s.id = p_session;

  if v_subject_id is null then
    raise exception 'جلسة الحضور غير موجودة';
  end if;

  if not v_is_open then
    raise exception 'تم إغلاق جلسة الحضور من قبل الأستاذ';
  end if;

  if not private.is_enrolled(v_subject_id) then
    raise exception 'أنت غير مسجّل في هذه المادة';
  end if;

  if v_session_section is not null and v_student_section is distinct from v_session_section then
    raise exception 'هذه الجلسة مخصصة لشعبة % فقط', v_session_section;
  end if;

  v_now      := extract(epoch from now())::bigint;
  v_slot     := v_now / 15;
  v_tok_curr := left(encode(hmac(convert_to(p_session::text || ':' || v_slot::text, 'utf8'), convert_to(v_secret, 'utf8'), 'sha256'), 'hex'), 12);
  v_tok_prev := left(encode(hmac(convert_to(p_session::text || ':' || (v_slot - 1)::text, 'utf8'), convert_to(v_secret, 'utf8'), 'sha256'), 'hex'), 12);

  if v_clean <> v_tok_curr and v_clean <> v_tok_prev then
    raise exception 'رمز الحضور منتهي الصلاحية أو غير صحيح، امسح الرمز الظاهر حالياً';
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
-- 3) تسجيل حضور الطالب بكتابة الرمز مباشرة (12 حرفاً)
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
    raise exception 'يجب تسجيل الدخول أولاً' using errcode = '28000';
  end if;

  if char_length(v_clean) < 6 then
    raise exception 'يرجى إدخال رمز الحضور كاملاً';
  end if;

  select role, section
    into v_student_role, v_student_section
    from public.profiles
   where id = v_uid;

  if v_student_role is distinct from 'student' then
    raise exception 'تسجيل الحضور بالرمز مخصص للطلاب فقط';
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
        raise exception 'هذه الجلسة مخصصة لشعبة % فقط', rec.section;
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

  raise exception 'رمز الحضور غير صحيح أو منتهي الصلاحية أو لا توجد جلسة مفتوحة';
end;
$$;

revoke execute on function public.get_session_qr_token(uuid) from public, anon;
revoke execute on function public.submit_qr_attendance(uuid, text) from public, anon;
revoke execute on function public.submit_code_attendance(text) from public, anon;
grant execute on function public.get_session_qr_token(uuid) to authenticated;
grant execute on function public.submit_qr_attendance(uuid, text) to authenticated;
grant execute on function public.submit_code_attendance(text) to authenticated;

-- ---------------------------------------------------------------------
-- 4) إشعارات تلقائية عند نشر إعلان جديد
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
           coalesce(v_sub_name, 'إعلان مادة') || ': ' || new.title,
           left(new.body, 140),
           '/student/subjects/' || new.subject_id::text
      from public.enrollments e
     where e.subject_id = new.subject_id;
  elsif new.stage_id is not null then
    insert into public.notifications (user_id, title, body, link)
    select p.id,
           'إعلان مرحلة: ' || new.title,
           left(new.body, 140),
           '/student'
      from public.profiles p
     where p.role = 'student' and p.stage_id = new.stage_id;
  else
    insert into public.notifications (user_id, title, body, link)
    select p.id,
           'إعلان من العمادة: ' || new.title,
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
-- 5) إشعارات تلقائية عند بلوغ حد الإنذار الأولي أو النهائي للغياب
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
      '⚠️ إنذار نهائي بالغياب',
      'بلغ عدد غياباتك في مادة ' || v_subject_name || ' (' || v_absent_count || ') غيابات (الحد النهائي ' || v_final || ').',
      '/student/absences'
    );
  elsif v_absent_count = v_first then
    insert into public.notifications (user_id, title, body, link)
    values (
      new.student_id,
      '⚠️ إنذار أولي بالغياب',
      'بلغ عدد غياباتك في مادة ' || v_subject_name || ' (' || v_absent_count || ') غيابات (الإنذار الأولي ' || v_first || ').',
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
--  منصة طبية — كلية طب الأسنان / جامعة أهل البيت — مقدمة من شركة FRD
--  Migration 0003: دعم رقم الهاتف (حفظه في الملف الشخصي + الدخول برمز SMS)
-- =====================================================================

alter table public.profiles
  add column if not exists phone text;

create index if not exists profiles_phone_idx on public.profiles(phone);

grant update (phone) on public.profiles to authenticated;

-- تحديث دالة إنشاء المستخدم لتدعم تسجيل الدخول برقم الهاتف أيضاً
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

-- تحديث دالة إكمال الحساب لقبول رقم الهاتف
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
    raise exception 'غير مسجل الدخول' using errcode = '28000';
  end if;

  if exists (select 1 from public.profiles where id = v_uid and onboarded) then
    raise exception 'تم إكمال الحساب مسبقاً';
  end if;

  if p_role = 'admin' then
    raise exception 'لا يمكن اختيار دور الإدارة';
  end if;

  if char_length(coalesce(trim(p_full_name), '')) < 3 then
    raise exception 'الاسم قصير جداً';
  end if;

  if p_role = 'student' then
    if p_stage_id is null then
      raise exception 'يجب اختيار المرحلة';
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
      raise exception 'يجب إضافة مادة واحدة على الأقل';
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
    select p.id, 'طلب توثيق أستاذ جديد (بانتظار موافقة العمادة)', trim(p_full_name) || ' بانتظار التوثيق', '/admin'
    from public.profiles p where p.role = 'admin';
  end if;
end;
$$;

revoke execute on function public.complete_onboarding(public.user_role, text, text, smallint, text, jsonb, text) from public, anon;
grant execute on function public.complete_onboarding(public.user_role, text, text, smallint, text, jsonb, text) to authenticated;


-- =====================================================================
--  منصة طبية — كلية طب الأسنان / جامعة أهل البيت — مقدمة من شركة FRD
--  Migration 0004: إعدادات الحساب المتكاملة + الصورة الشخصية + مزامنة الهاتف
-- =====================================================================

alter table public.profiles
  add column if not exists bio text,
  add column if not exists notification_prefs jsonb not null default '{"announcements": true, "grades": true, "attendance": true}'::jsonb;

grant update (academic_title, bio, notification_prefs) on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- 1) تحديث الملف الشخصي ومزامنة رقم الهاتف مع معرّف الدخول الهاتفي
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
    raise exception 'غير مسجل الدخول' using errcode = '28000';
  end if;

  if char_length(coalesce(trim(p_full_name), '')) < 3 then
    raise exception 'الاسم الكامل يجب أن يكون 3 أحرف على الأقل';
  end if;

  select role, stage_id into v_role, v_old_stage
    from public.profiles
   where id = v_uid;

  -- إذا كان الحساب مسجلاً برقم الهاتف، نزَامن البريد الداخلي المولّد مع الرقم الجديد
  if v_clean_ph is not null then
    select email into v_auth_email from auth.users where id = v_uid;
    if v_auth_email like 'p%@phone.tibbiya.app' then
      v_digits := regexp_replace(v_clean_ph, '\D', '', 'g');
      if char_length(v_digits) between 10 and 15 then
        v_new_email := 'p' || v_digits || '@phone.tibbiya.app';
        if v_new_email <> v_auth_email then
          if exists (select 1 from auth.users where email = v_new_email and id <> v_uid) then
            raise exception 'رقم الهاتف هذا مرتبط بحساب آخر بالفعل';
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

  -- عند تغيير الطالب لمرحلته الدراسية، نسجّله في مواد المرحلة الجديدة تلقائياً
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
-- 2) حاوية الصور الشخصية (avatars)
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
--  منصة طبية — كلية طب الأسنان / جامعة أهل البيت — مقدمة من شركة FRD
--  Migration 0005: دعم روابط تيليغرام/الروابط الخارجية + صلاحية العمادة لرفع الملازم
-- =====================================================================

-- 1) دعم الروابط الخارجية (مثل روابط تيليغرام أو Google Drive) داخل lecture_files
alter table public.lecture_files
  alter column storage_path drop not null;

alter table public.lecture_files
  add column if not exists external_url text;

alter table public.lecture_files
  drop constraint if exists lecture_files_path_or_url;

alter table public.lecture_files
  add constraint lecture_files_path_or_url
  check (storage_path is not null or external_url is not null);

-- 2) السماح للعمادة (admin) برفع وإدارة المحاضرات وملفاتها لأي مادة (للاستيراد الجماعي للملازم)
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
--  منصة طبية — كلية طب الأسنان / جامعة أهل البيت — مقدمة من شركة FRD
--  Migration 0006: إحصائيات المنصة العامة (عدد الطلاب، الأساتذة، المواد، المحاضرات)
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

-- توزيع الطلاب حسب المراحل الدراسية (للعمادة فقط)
create or replace function public.get_students_by_stage()
returns table (stage_id smallint, stage_name text, students_count integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'غير مصرح' using errcode = '42501';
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
--  منصة طبية — كلية طب الأسنان / جامعة أهل البيت — مقدمة من شركة FRD
--  Migration 0007: التواصل المباشر بين الطالب ودكتور المادة + الإشعارات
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

-- إشعار تلقائي عند إرسال رسالة بين الطالب ودكتور المادة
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
    -- الطالب راسل دكتور المادة
    insert into public.notifications (user_id, title, body, link)
    select ts.teacher_id,
           'رسالة جديدة من طالب في ' || coalesce(v_sub_name, 'المادة'),
           coalesce(v_sender_name, 'طالب') || ': ' || left(new.body, 100),
           '/teacher/subjects/' || new.subject_id::text || '/messages'
      from public.teacher_subjects ts
      join public.profiles p on p.id = ts.teacher_id
     where ts.subject_id = new.subject_id
       and p.role = 'teacher'
       and p.teacher_status = 'approved';
  else
    -- دكتور المادة ردّ على الطالب
    insert into public.notifications (user_id, title, body, link)
    values (
      new.student_id,
      'رد جديد من دكتور ' || coalesce(v_sub_name, 'المادة'),
      coalesce(v_sender_name, 'الأستاذ') || ': ' || left(new.body, 100),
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


-- =====================================================================
--  منصة طبية — كلية طب الأسنان / جامعة أهل البيت — مقدمة من شركة FRD
--  Migration 0009: إضافة الأسماء الإنكليزية لجميع المواد الدراسية (34 مادة)
-- =====================================================================

alter table public.subjects
  add column if not exists name_en text;

-- المرحلة الأولى
update public.subjects set name_en = 'General Anatomy'               where stage_id = 1 and name = 'التشريح العام';
update public.subjects set name_en = 'Medical Biology'               where stage_id = 1 and name = 'علم الأحياء';
update public.subjects set name_en = 'Medical Chemistry'             where stage_id = 1 and name = 'الكيمياء الطبية';
update public.subjects set name_en = 'Medical Physics'               where stage_id = 1 and name = 'الفيزياء الطبية';
update public.subjects set name_en = 'Dental Anatomy'                where stage_id = 1 and name = 'تشريح الأسنان';

-- المرحلة الثانية
update public.subjects set name_en = 'General Histology'             where stage_id = 2 and name = 'علم الأنسجة العام';
update public.subjects set name_en = 'Oral Histology & Embryology'   where stage_id = 2 and name = 'علم الأنسجة الفموية';
update public.subjects set name_en = 'Human Physiology'              where stage_id = 2 and name = 'الفسلجة';
update public.subjects set name_en = 'Biochemistry'                  where stage_id = 2 and name = 'الكيمياء الحياتية';
update public.subjects set name_en = 'Dental Materials'              where stage_id = 2 and name = 'المواد السنية';
update public.subjects set name_en = 'Preclinical Prosthodontics'    where stage_id = 2 and name = 'التعويضات (ما قبل السريري)';

-- المرحلة الثالثة
update public.subjects set name_en = 'General Pathology'             where stage_id = 3 and name = 'علم الأمراض العام';
update public.subjects set name_en = 'Medical Microbiology'          where stage_id = 3 and name = 'الأحياء المجهرية';
update public.subjects set name_en = 'Pharmacology'                  where stage_id = 3 and name = 'علم الأدوية';
update public.subjects set name_en = 'Preclinical Operative Dentistry' where stage_id = 3 and name = 'الحشوات (ما قبل السريري)';
update public.subjects set name_en = 'Prosthodontics'                where stage_id = 3 and name = 'التعويضات';
update public.subjects set name_en = 'Oral Radiology'                where stage_id = 3 and name = 'الأشعة الفموية';

-- المرحلة الرابعة
update public.subjects set name_en = 'Oral & Maxillofacial Surgery'  where stage_id = 4 and name = 'جراحة الفم';
update public.subjects set name_en = 'Oral Pathology'                where stage_id = 4 and name = 'أمراض الفم';
update public.subjects set name_en = 'Orthodontics'                  where stage_id = 4 and name = 'تقويم الأسنان';
update public.subjects set name_en = 'Pediatric Dentistry'           where stage_id = 4 and name = 'طب أسنان الأطفال';
update public.subjects set name_en = 'Periodontology'                where stage_id = 4 and name = 'أمراض اللثة';
update public.subjects set name_en = 'Prosthodontics'                where stage_id = 4 and name = 'التعويضات';
update public.subjects set name_en = 'Operative & Endodontics'       where stage_id = 4 and name = 'الحشوات وعلاج الجذور';
update public.subjects set name_en = 'General Medicine'              where stage_id = 4 and name = 'الطب العام';
update public.subjects set name_en = 'General Surgery'               where stage_id = 4 and name = 'الجراحة العامة';

-- المرحلة الخامسة
update public.subjects set name_en = 'Oral & Maxillofacial Surgery'  where stage_id = 5 and name = 'جراحة الفم';
update public.subjects set name_en = 'Orthodontics'                  where stage_id = 5 and name = 'تقويم الأسنان';
update public.subjects set name_en = 'Pediatric Dentistry'           where stage_id = 5 and name = 'طب أسنان الأطفال';
update public.subjects set name_en = 'Preventive Dentistry'          where stage_id = 5 and name = 'طب الأسنان الوقائي';
update public.subjects set name_en = 'Periodontology'                where stage_id = 5 and name = 'أمراض اللثة';
update public.subjects set name_en = 'Prosthodontics'                where stage_id = 5 and name = 'التعويضات';
update public.subjects set name_en = 'Operative & Endodontics'       where stage_id = 5 and name = 'الحشوات وعلاج الجذور';
update public.subjects set name_en = 'Oral Medicine'                 where stage_id = 5 and name = 'طب الفم';
