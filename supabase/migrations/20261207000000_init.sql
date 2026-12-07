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

