-- =====================================================================
--  منصة طبية — ملف التهيئة الكامل المجمّع (محدّث ومشدّد أمنياً)
--  يشمل جميع ملفات الترحيل بالترتيب من 00 حتى 25 بدون أي استثناءات بريدية
-- =====================================================================

-- ---------------------------------------------------------------------
-- MIGRATION: 20261207000000_init.sql
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- MIGRATION: 20261207000001_features_rpc.sql
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- MIGRATION: 20261207000002_phone_auth.sql
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- MIGRATION: 20261207000003_user_settings.sql
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- MIGRATION: 20261207000004_external_links_and_bulk.sql
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- MIGRATION: 20261207000005_platform_stats.sql
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- MIGRATION: 20261207000006_subject_messages.sql
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- MIGRATION: 20261207000007_perf_indexes_and_version.sql
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- MIGRATION: 20261207000008_bilingual_subjects.sql
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- MIGRATION: 20261207000009_public_subjects_read.sql
-- ---------------------------------------------------------------------
grant select on public.stages to anon;
grant select on public.subjects to anon;

drop policy if exists "stages_read" on public.stages;
create policy "stages_read" on public.stages for select to anon, authenticated using (true);

drop policy if exists "subjects_read" on public.subjects;
create policy "subjects_read" on public.subjects for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------
-- MIGRATION: 20261207000010_dean_doctor_favorites_split.sql
-- ---------------------------------------------------------------------
-- =====================================================================
--  منصة طبية — كلية طب الأسنان / جامعة أهل البيت — مقدمة من شركة FRD
--  Migration 0011:
--   1) عزل النظري عن العملي كمواد مستقلة بالكامل (Theory / Practical)
--   2) قائمة المفضلة (Favorites) للمحاضرات والمواد
--   3) تخصيصات العمادة الضخمة + الجدول الرسمي + إدارة الطلاب والأساتذة
--   4) تخصيصات الدكتور على الطلاب (أوسمة، بونص، ملاحظات، تكليفات سريرية)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) عزل النظري عن العملي بحيث يصبح كل منهما مادة مستقلة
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
      when r.name like '%(عملي)%' then r.name
      else r.name || ' (عملي)'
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
      when r.name like '%(نظري)%' then r.name
      else r.name || ' (نظري)'
    end;

    v_theo_en := case
      when nullif(trim(coalesce(r.name_en, '')), '') is not null then
        case
          when r.name_en ilike '%(Theory)%' then r.name_en
          else r.name_en || ' (Theory)'
        end
      else null
    end;

    -- إنشاء مادة عملي مستقلة (وسيقوم المشغل بتسجيل طلاب المرحلة تلقائياً)
    insert into public.subjects (
      stage_id, name, name_en, has_practical, course_type, parent_subject_id, created_by
    )
    values (
      r.stage_id, v_prac_name, v_prac_en, false, 'practical', r.id, r.created_by
    )
    on conflict (stage_id, name, course_type) do nothing;

    -- تحويل المادة الأصلية إلى نظري مستقل مع الحفاظ على معرفها وبياناتها الحالية
    update public.subjects
       set name          = v_theo_name,
           name_en       = v_theo_en,
           has_practical = false,
           course_type   = 'theory'
     where id = r.id;
  end loop;
end $$;

-- تحديث دالتي التسجيل وإضافة المادة لتتوافقا مع القيد الجديد وعزل النظري عن العملي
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
    raise exception 'غير مصرح' using errcode = '42501';
  end if;
  if char_length(coalesce(trim(p_name), '')) < 2 then
    raise exception 'اسم المادة قصير جداً';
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
      raise exception 'يجب إضافة مادة واحدة على الأقل';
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
    select p.id, 'طلب توثيق أستاذ جديد (بانتظار موافقة العمادة)', trim(p_full_name) || ' بانتظار التوثيق', '/admin'
      from public.profiles p where p.role = 'admin';
  end if;
end;
$$;

revoke execute on function public.complete_onboarding(public.user_role, text, text, smallint, text, jsonb, text) from public, anon;
grant execute on function public.complete_onboarding(public.user_role, text, text, smallint, text, jsonb, text) to authenticated;

-- ---------------------------------------------------------------------
-- 2) قائمة المفضلة (Favorites) للمواد والمحاضرات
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
-- 3) تخصيصات العمادة الضخمة + الجدول الأسبوعي الرسمي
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
  day_of_week     text not null check (day_of_week in ('الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس')),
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

-- السماح بقراءة الإعدادات العامة للكلية في الواجهات العامة والخاصة
grant select on public.app_settings to anon, authenticated;
drop policy if exists "app_settings_read" on public.app_settings;
create policy "app_settings_read_public_safe" on public.app_settings for select to anon, authenticated using (key in ('college_config', 'sections', 'absence_thresholds', 'college_timetable', 'platform_stage_schedule'));

insert into public.app_settings (key, value) values
  ('college_config', '{
    "academic_year": "2026 - 2027",
    "semester": "العام الدراسي الكامل",
    "allow_registration": true,
    "auto_approve_teachers": false,
    "allow_student_messages": true,
    "allow_downloads": true,
    "pass_grade": 50,
    "maintenance_banner": "",
    "dean_message": "مرحباً بكم في المنصة التعليمية الرسمية لكلية طب الأسنان — جامعة أهل البيت."
  }'::jsonb)
on conflict (key) do nothing;

-- دوال تحكم العمادة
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
    raise exception 'غير مصرح' using errcode = '42501';
  end if;

  select stage_id into v_old_stage
    from public.profiles
   where id = p_student and role = 'student';

  if not found then
    raise exception 'الطالب غير موجود';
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
    'تحديث إداري من عمادة الكلية',
    coalesce(nullif(trim(coalesce(p_dean_note, '')), ''), 'تم تحديث بيانات مرحلتك أو حالتك الأكاديمية من قبل العمادة'),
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
    raise exception 'غير مصرح' using errcode = '42501';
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
    case when p_status = 'approved' then 'تحديث صلاحياتك من العمادة ✓' else 'إشعار إداري من العمادة' end,
    case when p_status = 'approved' then 'تم اعتماد حسابك وتحديث المواد المسندة إليك' else 'يرجى مراجعة عمادة الكلية' end,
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
    raise exception 'غير مصرح' using errcode = '42501';
  end if;

  insert into public.notifications (user_id, title, body, link)
  values (p_student, trim(p_title), trim(p_body), '/student');
end;
$$;


-- ---------------------------------------------------------------------
-- 4) تخصيصات الدكتور على الطلاب (أوسمة، بونص، ملاحظات، تكليفات خاصة)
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

-- إشعار الطالب تلقائياً عند إضافة تكليف أو تقييم خاص من الدكتور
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
      'تخصيص/تقييم جديد في ' || coalesce(v_sub, 'المادة'),
      coalesce(nullif(trim(coalesce(new.note, '')), ''), 'أضاف دكتور المادة تقييماً أو نقاط بونص لك'),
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
-- (تم إزالة استثناء البريد الثابت نهائياً — راجع هجرة 23 للتهيئة المحايدة)

-- ---------------------------------------------------------------------
-- MIGRATION: 20261207000011_stage2_timetable_sync.sql
-- ---------------------------------------------------------------------
-- =====================================================================
--  منصة طبية — كلية طب الأسنان / جامعة أهل البيت — مقدمة من شركة FRD
--  Migration 0012: اعتماد جدول المرحلة الثانية الرسمي (2026 - 2027)
--   1) إضافة يوم السبت + دعم نظري+عملي في الجدول + قراءة الجدول للجميع
--   2) إضافة مواد المرحلة الثانية الناقصة (التشريح البشري العام نظري/عملي + جرائم البعث)
--   3) تحديث الشعب والمجموعات الفرعية (A, B, A1, A2, B1, B2)
--   4) دعم مطابقة الشعبة الرئيسية (A يشمل A1 و A2، و B يشمل B1 و B2) في المحاضرات والـ QR
--   5) تعبئة جدول المرحلة الثانية الرسمي (2026 - 2027) بالكامل مع القاعات (4 و 5)
-- =====================================================================

-- 1) توسيع أيام الجدول لتشمل يوم السبت، وتوسيع course_type ليشمل 'both' لـ (LEC.+LAB.)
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
    check (day_of_week in ('السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس')),
  add constraint college_schedules_course_type_check
    check (course_type in ('theory', 'practical', 'both'));

grant select on public.college_schedules to anon, authenticated;
drop policy if exists "college_schedules_read" on public.college_schedules;
create policy "college_schedules_read" on public.college_schedules for select to anon, authenticated using (true);

-- 2) تحديث الشعب والمجموعات الفرعية المعتمدة
insert into public.app_settings (key, value)
values ('sections', '["A1", "A2", "B1", "B2", "A", "B", "C", "D"]'::jsonb)
on conflict (key) do update set value = excluded.value;

-- 3) إكمال مواد المرحلة الثانية المطابقة للجدول الرسمي 2026-2027
do $$
declare
  v_anat_theory_id uuid;
begin
  -- التشريح البشري العام (نظري + عملي مستقلان)
  insert into public.subjects (stage_id, name, name_en, has_practical, course_type)
  values (2, 'التشريح البشري العام (نظري)', 'Human Anatomy (Theory)', false, 'theory')
  on conflict (stage_id, name, course_type) do update
    set name_en = excluded.name_en
  returning id into v_anat_theory_id;

  insert into public.subjects (stage_id, name, name_en, has_practical, course_type, parent_subject_id)
  values (2, 'التشريح البشري العام (عملي)', 'Human Anatomy (Practical)', false, 'practical', v_anat_theory_id)
  on conflict (stage_id, name, course_type) do update
    set name_en = excluded.name_en,
        parent_subject_id = coalesce(public.subjects.parent_subject_id, v_anat_theory_id);

  -- جرائم البعث (نظري فقط حسب الجدول)
  insert into public.subjects (stage_id, name, name_en, has_practical, course_type)
  values (2, 'جرائم البعث', 'Crimes of the Ba''ath Regime', false, 'theory')
  on conflict (stage_id, name, course_type) do update
    set name_en = excluded.name_en;
end $$;

-- 4) مطابقة المجموعة الرئيسية (A تضم A1/A2، و B تضم B1/B2) في رؤية المحاضرات وتسجيل حضور QR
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

  if v_session_section is not null and not private.section_matches(v_session_section, v_student_section) then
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

-- 5) إدراج جدول المرحلة الثانية الرسمي (2026 - 2027) بالكامل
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
  select id into v_prostho_th from public.subjects where stage_id = 2 and course_type = 'theory' and name like 'التعويضات%' limit 1;
  select id into v_prostho_pr from public.subjects where stage_id = 2 and course_type = 'practical' and name like 'التعويضات%' limit 1;
  select id into v_biochem_th from public.subjects where stage_id = 2 and course_type = 'theory' and name like 'الكيمياء الحياتية%' limit 1;
  select id into v_biochem_pr from public.subjects where stage_id = 2 and course_type = 'practical' and name like 'الكيمياء الحياتية%' limit 1;
  select id into v_anat_th    from public.subjects where stage_id = 2 and course_type = 'theory' and name like 'التشريح البشري العام%' limit 1;
  select id into v_anat_pr    from public.subjects where stage_id = 2 and course_type = 'practical' and name like 'التشريح البشري العام%' limit 1;
  select id into v_physio_th  from public.subjects where stage_id = 2 and course_type = 'theory' and name like 'الفسلجة%' limit 1;
  select id into v_physio_pr  from public.subjects where stage_id = 2 and course_type = 'practical' and name like 'الفسلجة%' limit 1;
  select id into v_dm_th      from public.subjects where stage_id = 2 and course_type = 'theory' and name like 'المواد السنية%' limit 1;
  select id into v_ghist_th   from public.subjects where stage_id = 2 and course_type = 'theory' and name like 'علم الأنسجة العام%' limit 1;
  select id into v_ghist_pr   from public.subjects where stage_id = 2 and course_type = 'practical' and name like 'علم الأنسجة العام%' limit 1;
  select id into v_ohist_th   from public.subjects where stage_id = 2 and course_type = 'theory' and name like 'علم الأنسجة الفموية%' limit 1;
  select id into v_ohist_pr   from public.subjects where stage_id = 2 and course_type = 'practical' and name like 'علم الأنسجة الفموية%' limit 1;
  select id into v_baath_th   from public.subjects where stage_id = 2 and course_type = 'theory' and name = 'جرائم البعث' limit 1;

  delete from public.college_schedules where stage_id = 2;

  insert into public.college_schedules
    (stage_id, subject_id, subject_name, course_type, section, day_of_week, time_slot, room, instructor_name)
  values
    -- السبت (Saturday): مختبرات عملي للمجموعات A1 / A2 / B1 / B2
    (2, v_prostho_pr, 'التعويضات (عملي) — Prosthodontic', 'practical', 'A1', 'السبت', '8:30-10:00', 'مختبر التعويضات', null),
    (2, v_biochem_pr, 'الكيمياء الحياتية (عملي) — Biochemistry', 'practical', 'B2', 'السبت', '8:30-10:00', 'مختبر الكيمياء الحياتية', null),
    (2, v_anat_pr,    'التشريح البشري العام (عملي) — Human Anatomy', 'practical', 'A2', 'السبت', '8:30-10:00', 'مختبر التشريح', null),
    (2, v_physio_pr,  'الفسلجة (عملي) — Physiology', 'practical', 'B1', 'السبت', '8:30-10:00', 'مختبر الفسلجة', null),

    (2, v_prostho_pr, 'التعويضات (عملي) — Prosthodontic', 'practical', 'A2', 'السبت', '10:00-11:30', 'مختبر التعويضات', null),
    (2, v_biochem_pr, 'الكيمياء الحياتية (عملي) — Biochemistry', 'practical', 'B1', 'السبت', '10:00-11:30', 'مختبر الكيمياء الحياتية', null),
    (2, v_anat_pr,    'التشريح البشري العام (عملي) — Human Anatomy', 'practical', 'A1', 'السبت', '10:00-11:30', 'مختبر التشريح', null),
    (2, v_physio_pr,  'الفسلجة (عملي) — Physiology', 'practical', 'B2', 'السبت', '10:00-11:30', 'مختبر الفسلجة', null),

    (2, v_prostho_pr, 'التعويضات (عملي) — Prosthodontic', 'practical', 'B2', 'السبت', '11:30-1:00', 'مختبر التعويضات', null),
    (2, v_biochem_pr, 'الكيمياء الحياتية (عملي) — Biochemistry', 'practical', 'A1', 'السبت', '11:30-1:00', 'مختبر الكيمياء الحياتية', null),
    (2, v_anat_pr,    'التشريح البشري العام (عملي) — Human Anatomy', 'practical', 'B1', 'السبت', '11:30-1:00', 'مختبر التشريح', null),
    (2, v_physio_pr,  'الفسلجة (عملي) — Physiology', 'practical', 'A2', 'السبت', '11:30-1:00', 'مختبر الفسلجة', null),

    (2, v_prostho_pr, 'التعويضات (عملي) — Prosthodontic', 'practical', 'B1', 'السبت', '1:00-2:30', 'مختبر التعويضات', null),
    (2, v_biochem_pr, 'الكيمياء الحياتية (عملي) — Biochemistry', 'practical', 'A2', 'السبت', '1:00-2:30', 'مختبر الكيمياء الحياتية', null),
    (2, v_anat_pr,    'التشريح البشري العام (عملي) — Human Anatomy', 'practical', 'B2', 'السبت', '1:00-2:30', 'مختبر التشريح', null),
    (2, v_physio_pr,  'الفسلجة (عملي) — Physiology', 'practical', 'A1', 'السبت', '1:00-2:30', 'مختبر الفسلجة', null),

    -- الأحد (Sunday): محاضرات نظري (LEC.) — المجموعة A قاعة 4 / المجموعة B قاعة 5
    (2, v_prostho_th, 'التعويضات (نظري) — Prosthodontic (LEC.)', 'theory', 'A', 'الأحد', '8:30-10:00', 'قاعة رقم 4', null),
    (2, v_baath_th,   'جرائم البعث (LEC.)', 'theory', 'B', 'الأحد', '8:30-10:00', 'قاعة رقم 5', null),
    (2, v_prostho_th, 'التعويضات (نظري) — Prosthodontic (LEC.)', 'theory', 'B', 'الأحد', '10:00-11:30', 'قاعة رقم 5', null),
    (2, v_biochem_th, 'الكيمياء الحياتية (نظري) — Biochemistry (LEC.)', 'theory', 'A', 'الأحد', '10:00-11:30', 'قاعة رقم 4', null),
    (2, v_biochem_th, 'الكيمياء الحياتية (نظري) — Biochemistry (LEC.)', 'theory', 'B', 'الأحد', '11:30-1:00', 'قاعة رقم 5', null),
    (2, v_baath_th,   'جرائم البعث (LEC.)', 'theory', 'A', 'الأحد', '11:30-1:00', 'قاعة رقم 4', null),

    -- الإثنين (Monday): المواد السنية (LEC.+LAB.) + التشريح (LEC.) + الفسلجة (LEC.)
    (2, v_dm_th,     'المواد السنية — Dental Material (LEC.+LAB.)', 'both', 'A', 'الإثنين', '8:30-10:00', 'قاعة رقم 4 + المختبر', null),
    (2, v_anat_th,   'التشريح البشري العام — Human Anatomy (LEC.)', 'theory', 'B', 'الإثنين', '8:30-10:00', 'قاعة رقم 5', null),
    (2, v_dm_th,     'المواد السنية — Dental Material (LEC.+LAB.)', 'both', 'B', 'الإثنين', '10:00-11:30', 'قاعة رقم 5 + المختبر', null),
    (2, v_anat_th,   'التشريح البشري العام — Human Anatomy (LEC.)', 'theory', 'A', 'الإثنين', '10:00-11:30', 'قاعة رقم 4', null),
    (2, v_physio_th, 'الفسلجة — Physiology (LEC.)', 'theory', 'A', 'الإثنين', '11:30-1:00', 'قاعة رقم 4', null),
    (2, v_physio_th, 'الفسلجة — Physiology (LEC.)', 'theory', 'B', 'الإثنين', '1:00-2:30', 'قاعة رقم 5', null),

    -- الثلاثاء (Tuesday): الأنسجة الفموية والعامة نظري (LEC.) وعملي (A1+A2 / B1+B2)
    (2, v_ohist_th, 'علم الأنسجة الفموية — Oral Histology (LEC.)', 'theory', 'A', 'الثلاثاء', '8:30-10:00', 'قاعة رقم 4', null),
    (2, v_ghist_th, 'علم الأنسجة العام — General Histology (LEC.)', 'theory', 'B', 'الثلاثاء', '8:30-10:00', 'قاعة رقم 5', null),
    (2, v_ohist_th, 'علم الأنسجة الفموية — Oral Histology (LEC.)', 'theory', 'B', 'الثلاثاء', '10:00-11:30', 'قاعة رقم 5', null),
    (2, v_ghist_th, 'علم الأنسجة العام — General Histology (LEC.)', 'theory', 'A', 'الثلاثاء', '10:00-11:30', 'قاعة رقم 4', null),
    (2, v_ghist_pr, 'علم الأنسجة العام (عملي) — General Histology', 'practical', 'B1+B2', 'الثلاثاء', '11:30-1:00', 'مختبر الأنسجة', null),
    (2, v_ohist_pr, 'علم الأنسجة الفموية (عملي) — Oral Histology', 'practical', 'A1+A2', 'الثلاثاء', '11:30-1:00', 'مختبر الأنسجة الفموية', null),
    (2, v_ghist_pr, 'علم الأنسجة العام (عملي) — General Histology', 'practical', 'A1+A2', 'الثلاثاء', '1:00-2:30', 'مختبر الأنسجة', null),
    (2, v_ohist_pr, 'علم الأنسجة الفموية (عملي) — Oral Histology', 'practical', 'B1+B2', 'الثلاثاء', '1:00-2:30', 'مختبر الأنسجة الفموية', null);
end $$;

-- ---------------------------------------------------------------------
-- MIGRATION: 20261207000012_service_role_grants.sql
-- ---------------------------------------------------------------------
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- ---------------------------------------------------------------------
-- MIGRATION: 20261207000013_stage_auto_enroll_and_rls.sql
-- ---------------------------------------------------------------------
-- =====================================================================
-- ضمان ظهور جميع مواد وملازم المرحلة (خاصة المرحلة الثانية) لكل طلبة المرحلة
-- =====================================================================

-- 1) تعبئة الاشتراكات المفقودة لجميع الطلبة المسجلين مسبقاً في مراحلهم (مثل المواد المضافة حديثاً للمرحلة 2)
insert into public.enrollments (student_id, subject_id)
select p.id, s.id
from public.profiles p
join public.subjects s on s.stage_id = p.stage_id
where p.role = 'student'
  and p.stage_id is not null
on conflict (student_id, subject_id) do nothing;

-- 2) تحديث دالة التحقق من اشتراك الطالب لتشمل مطابقة مرحلة الطالب مع مرحلة المادة تلقائياً
create or replace function private.is_enrolled(p_subject uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.enrollments
    where student_id = (select auth.uid()) and subject_id = p_subject
  )
  or exists (
    select 1
    from public.profiles p
    join public.subjects s on s.id = p_subject
    where p.id = (select auth.uid())
      and p.role = 'student'
      and p.stage_id = s.stage_id
  );
$$;

create or replace function private.teacher_sees_student(p_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.enrollments e
    join public.teacher_subjects ts on ts.subject_id = e.subject_id
    where e.student_id = p_student and ts.teacher_id = (select auth.uid())
  )
  or exists (
    select 1
    from public.profiles p
    join public.subjects s on s.stage_id = p.stage_id
    join public.teacher_subjects ts on ts.subject_id = s.id
    where p.id = p_student
      and p.role = 'student'
      and ts.teacher_id = (select auth.uid())
  );
$$;

-- 3) ربط أي مادة جديدة تلقائياً بجميع طلبة مرحلتها عند إضافتها
create or replace function private.auto_enroll_stage_students()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.enrollments (student_id, subject_id)
  select p.id, new.id
  from public.profiles p
  where p.role = 'student' and p.stage_id = new.stage_id
  on conflict (student_id, subject_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_auto_enroll_stage_students on public.subjects;
create trigger trg_auto_enroll_stage_students
  after insert on public.subjects
  for each row execute function private.auto_enroll_stage_students();

-- 4) عند ترقية أو تغيير مرحلة أي طالب يتم تسجيله تلقائياً بمواد مرحلته
create or replace function private.sync_student_stage_enrollments()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role = 'student' and new.stage_id is not null and (old.stage_id is distinct from new.stage_id or old.role is distinct from new.role) then
    insert into public.enrollments (student_id, subject_id)
    select new.id, s.id
    from public.subjects s
    where s.stage_id = new.stage_id
    on conflict (student_id, subject_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_student_stage_enrollments on public.profiles;
create trigger trg_sync_student_stage_enrollments
  after update of stage_id, role on public.profiles
  for each row execute function private.sync_student_stage_enrollments();

-- ---------------------------------------------------------------------
-- MIGRATION: 20261208000014_quiz_duels_and_trophies.sql
-- ---------------------------------------------------------------------
-- =====================================================================
-- بنك الأسئلة التنافسي (تحدي 1 ضد 1 + مؤقت سرعة + كؤوس + لوحة صدارة)
-- =====================================================================

-- 1) جدول أسئلة بنك الأسئلة
create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  stage_id int references public.stages(id) on delete set null,
  subject_name text not null,
  question text not null,
  options jsonb not null,
  correct_index int not null check (correct_index between 0 and 3),
  explanation text not null default '',
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 2) جدول تحديات (1 ضد 1)
create table if not exists public.quiz_duels (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  stage_id int references public.stages(id) on delete set null,
  subject_name text not null default 'شامل لكل المواد',
  host_id uuid not null references public.profiles(id) on delete cascade,
  guest_id uuid references public.profiles(id) on delete set null,
  status text not null default 'waiting' check (status in ('waiting', 'active', 'finished', 'cancelled')),
  question_ids jsonb not null default '[]'::jsonb,
  seconds_per_question int not null default 15 check (seconds_per_question between 8 and 45),
  host_score int not null default 0,
  guest_score int not null default 0,
  host_correct int not null default 0,
  guest_correct int not null default 0,
  host_time_ms int not null default 0,
  guest_time_ms int not null default 0,
  host_finished boolean not null default false,
  guest_finished boolean not null default false,
  winner_id uuid references public.profiles(id) on delete set null,
  is_draw boolean not null default false,
  trophies_awarded boolean not null default false,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create index if not exists idx_quiz_duels_status on public.quiz_duels (status, created_at desc);
create index if not exists idx_quiz_duels_host on public.quiz_duels (host_id);
create index if not exists idx_quiz_duels_guest on public.quiz_duels (guest_id);

-- 3) إجابات التحدي وسرعة الاستجابة لكل سؤال
create table if not exists public.quiz_duel_answers (
  id uuid primary key default gen_random_uuid(),
  duel_id uuid not null references public.quiz_duels(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  question_index int not null,
  selected_index int not null,
  is_correct boolean not null,
  response_ms int not null default 15000,
  points_earned int not null default 0,
  created_at timestamptz not null default now(),
  unique (duel_id, player_id, question_index)
);

-- 4) إحصائيات الكؤوس ولوحة الصدارة للطلبة
create table if not exists public.student_quiz_stats (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  trophies int not null default 0,
  wins int not null default 0,
  draws int not null default 0,
  losses int not null default 0,
  total_points int not null default 0,
  duels_played int not null default 0,
  best_streak int not null default 0,
  current_streak int not null default 0,
  avg_response_ms int not null default 0,
  updated_at timestamptz not null default now()
);

-- تفعيل RLS
alter table public.quiz_questions enable row level security;
alter table public.quiz_duels enable row level security;
alter table public.quiz_duel_answers enable row level security;
alter table public.student_quiz_stats enable row level security;

-- سياسات القراءة والكتابة
drop policy if exists "quiz_questions_read" on public.quiz_questions;
create policy "quiz_questions_read" on public.quiz_questions
  for select to authenticated using (true);

drop policy if exists "quiz_questions_manage" on public.quiz_questions;
create policy "quiz_questions_manage" on public.quiz_questions
  for all to authenticated
  using (private.is_admin() or private.is_approved_teacher())
  with check (private.is_admin() or private.is_approved_teacher());

drop policy if exists "quiz_duels_read" on public.quiz_duels;
create policy "quiz_duels_read" on public.quiz_duels
  for select to authenticated
  using (status = 'waiting' or host_id = auth.uid() or guest_id = auth.uid() or private.is_admin());

drop policy if exists "quiz_duels_insert" on public.quiz_duels;
create policy "quiz_duels_insert" on public.quiz_duels
  for insert to authenticated
  with check (host_id = auth.uid());

drop policy if exists "quiz_duels_update" on public.quiz_duels;
create policy "quiz_duels_update" on public.quiz_duels
  for update to authenticated
  using (host_id = auth.uid() or guest_id = auth.uid() or (status = 'waiting' and guest_id is null));

drop policy if exists "quiz_duel_answers_read" on public.quiz_duel_answers;
create policy "quiz_duel_answers_read" on public.quiz_duel_answers
  for select to authenticated
  using (exists (
    select 1 from public.quiz_duels d
    where d.id = duel_id and (d.host_id = auth.uid() or d.guest_id = auth.uid())
  ));

drop policy if exists "quiz_duel_answers_insert" on public.quiz_duel_answers;
create policy "quiz_duel_answers_insert" on public.quiz_duel_answers
  for insert to authenticated
  with check (player_id = auth.uid());

drop policy if exists "student_quiz_stats_read" on public.student_quiz_stats;
create policy "student_quiz_stats_read" on public.student_quiz_stats
  for select to authenticated using (true);

-- تفعيل Realtime للجداول التنافسية
do $$
begin
  alter publication supabase_realtime add table public.quiz_duels;
exception when others then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.quiz_duel_answers;
exception when others then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.student_quiz_stats;
exception when others then null;
end $$;

-- بيانات أسئلة أولية شاملة لطب الأسنان (المرحلة الثانية + مواد سريرية)
insert into public.quiz_questions (stage_id, subject_name, question, options, correct_index, explanation, difficulty)
select * from (
  values
    (2, 'التعويضات (ما قبل السريري)', 'أي مادة تُستخدم عادةً في عمل Border Molding للحواف في الطقم الكامل التقليدي؟', '["Green Stick Modeling Compound","Alginate","Plaster of Paris","Zinc Oxide Eugenol فقط"]'::jsonb, 0, 'تُستخدم مادة Green Stick Compound لتسجيل حدود الأنسجة المتحركة بدقة.', 'easy'),
    (2, 'التشريح البشري العام', 'أي ثقب في قاعدة الجمجمة يمر عبره العصب الفكي السفلي (Mandibular Nerve V3)؟', '["Foramen Ovale","Foramen Rotundum","Foramen Spinosum","Stylomastoid Foramen"]'::jsonb, 0, 'يمر الفرع الثالث للعصب الخامس (V3) عبر الثقب البيضوي Foramen Ovale.', 'medium'),
    (2, 'التشريح البشري العام', 'ما هي العضلة المسؤولة عن فتح الفك السفلي (Depressing the Mandible) وسحب اللقمة للأمام؟', '["Lateral Pterygoid","Masseter","Temporalis","Medial Pterygoid"]'::jsonb, 0, 'العضلة الجناحية الوحشية Lateral Pterygoid هي الوحيدة بين عضلات المضغ التي تساعد على فتح الفك.', 'medium'),
    (2, 'الفسلجة', 'ما هي القيمة الطبيعية لدرجة حموضة اللعاب (Salivary pH) في حالة الراحة؟', '["6.2 – 7.4","4.0 – 5.0","8.5 – 9.5","2.0 – 3.5"]'::jsonb, 0, 'يتراوح pH اللعاب الطبيعي بين 6.2 و7.4 ويحمي الميناء عبر نظام الدرء بالبيكربونات.', 'easy'),
    (2, 'الكيمياء الحياتية', 'ما هو الإنزيم الرئيسي الموجود في اللعاب والمسؤول عن بدء هضم النشويات في الفم؟', '["Salivary Alpha-Amylase","Pepsin","Lipase","Trypsin"]'::jsonb, 0, 'يبدأ إنزيم Alpha-Amylase (Ptyalin) بتحليل النشا إلى مالتوز داخل التجويف الفموي.', 'easy'),
    (2, 'مواد طب الأسنان', 'ما هي النسبة المثالية تقريباً للماء إلى المسحوق (W/P Ratio) لجبس النوع الثالث (Dental Stone Type III)؟', '["0.28 – 0.30","0.50 – 0.60","0.10 – 0.15","0.75 – 0.85"]'::jsonb, 0, 'يحتاج جبس النوع الثالث نحو 28–30 مل ماء لكل 100 غم مسحوق لتحقيق قوة وصلابة عالية.', 'medium'),
    (2, 'مواد طب الأسنان', 'لماذا يُنصح بصب طبعة الألجينات (Alginate) خلال 10–15 دقيقة من أخذها؟', '["لتجنب التشوه الناتج عن Imbibition و Syneresis","لأنها تذوب بالهواء","لتسريع تصلب الشمع","لزيادة مرونة الجبس"]'::jsonb, 0, 'تفقد طبعة الألجينات الماء بالتبخر (Syneresis) أو تمتصه (Imbibition) مما يسبب تغيراً في الأبعاد.', 'medium'),
    (2, 'أنسجة الفم', 'أي نوع من الخلايا مسؤول عن تكوين طبقة الميناء (Enamel) أثناء تطور السن؟', '["Ameloblasts","Odontoblasts","Cementoblasts","Osteoclasts"]'::jsonb, 0, 'تقوم خلايا Ameloblasts بإفراز مصفوفة الميناء وتتمعدن لاحقاً لتكوين أصلب نسيج في الجسم.', 'easy'),
    (2, 'أنسجة الفم', 'ما هي الخطوط المجهرية التي تمثل التمعدن الدوري اليومي لميناء الأسنان؟', '["Lines of Retzius و Cross-striations","Sharpey Fibers","Tomes Granular Layer","Howship Lacunae"]'::jsonb, 0, 'تمثل خطوط Retzius فترات الراحة الأسبوعية أثناء تكوين الميناء بينما Cross-striations تمثل النمو اليومي.', 'hard'),
    (2, 'الأنسجة العامة', 'أي نوع من النسيج الضام يحتوي على خلايا غضروفية (Chondrocytes) داخل فجوات Lacunae بدون أوعية دموية؟', '["Cartilage (الغضروف)","Compact Bone","Dense Regular Tissue","Adipose Tissue"]'::jsonb, 0, 'الغضروف نسيج لا وعائي يتغذى بالانتشار وتستقر خلاياه داخل Lacunae.', 'easy'),
    (4, 'الحشوات وعلاج الجذور', 'ما هو الطول القياسي الذي يُترك عند الذروة (Apical Seat) عند حشو القناة الجذرية؟', '["0.5 – 1 ملم قبل الذروة الشعاعية","3 ملم بعد الذروة","4 ملم قبل الذروة","على حافة الحجرة اللبية"]'::jsonb, 0, 'التحضير والحشو بمقدار 0.5 إلى 1 ملم قبل الذروة يحافظ على التضيق الذروي ويمنع تهيج الأنسجة المحيطة.', 'medium'),
    (4, 'جراحة الفم', 'أي عصب يتم تخديره عند إعطاء Inferior Alveolar Nerve Block بالإضافة للعصب السنخي السفلي؟', '["Lingual Nerve","Infraorbital Nerve","Greater Palatine Nerve","Nasopalatine Nerve"]'::jsonb, 0, 'يمر العصب اللساني قريباً جداً من العصب السنخي السفلي، لذا يتخدران معاً في تقنية IANB.', 'easy'),
    (4, 'أمراض اللثة', 'ما هو العمق الطبيعي للميزاب اللثوي (Gingival Sulcus) في اللثة السليمة سريرياً؟', '["1 – 3 ملم","4 – 6 ملم","7 – 9 ملم","أكثر من 10 ملم"]'::jsonb, 0, 'العمق الطبيعي يتراوح بين 1 إلى 3 ملم بدون نزف عند الفحص بالمسبار.', 'easy')
) as seed(stage_id, subject_name, question, options, correct_index, explanation, difficulty)
where not exists (select 1 from public.quiz_questions limit 1);

-- ---------------------------------------------------------------------
-- MIGRATION: 20261208000015_stage_rep_and_messages.sql
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- MIGRATION: 20261208000016_presence_and_announcement_images.sql
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- MIGRATION: 20261209000017_exams_countdown_and_more_questions.sql
-- ---------------------------------------------------------------------
-- =====================================================================
-- 1) عدّاد الامتحانات والكوزات والمختبرات (stage_exams)
-- 2) توسيع بنك الأسئلة بأسئلة طبية شاملة للمرحلة الثانية والعيادات
-- =====================================================================

create table if not exists public.stage_exams (
  id uuid primary key default gen_random_uuid(),
  stage_id int not null references public.stages(id) on delete cascade,
  subject_name text not null,
  title text not null,
  exam_type text not null default 'quiz' check (exam_type in ('quiz', 'midterm', 'practical', 'final')),
  exam_at timestamptz not null,
  location text not null default '',
  notes text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_stage_exams_stage_date
  on public.stage_exams (stage_id, exam_at asc);

alter table public.stage_exams enable row level security;

drop policy if exists "stage_exams_read" on public.stage_exams;
create policy "stage_exams_read" on public.stage_exams
  for select to authenticated using (true);

drop policy if exists "stage_exams_manage_staff" on public.stage_exams;
create policy "stage_exams_manage_staff" on public.stage_exams
  for all to authenticated
  using (
    private.is_admin()
    or private.is_approved_teacher()
    or private.is_stage_rep(stage_id)
  )
  with check (
    private.is_admin()
    or private.is_approved_teacher()
    or private.is_stage_rep(stage_id)
  );

-- توسيع بنك الأسئلة بـ 24 سؤالاً طبياً إضافياً دقيقاً للمرحلة الثانية والسريريات
insert into public.quiz_questions (stage_id, subject_name, question, options, correct_index, explanation, difficulty)
select v.stage_id, v.subject_name, v.question, v.options, v.correct_index, v.explanation, v.difficulty
from (
  values
    (2, 'التشريح البشري العام', 'أي عظم من عظام الجمجمة يحتوي على الصماخ السمعي الداخلي (Internal Acoustic Meatus)؟', '["Temporal Bone","Sphenoid Bone","Occipital Bone","Parietal Bone"]'::jsonb, 0, 'يقع الصماخ السمعي الداخلي في الجزء الصخري من العظم الصدغي ويمر منه العصب السابع والثامن.', 'medium'),
    (2, 'التشريح البشري العام', 'ما هو العصب القحفي الذي يغذي جميع عضلات المضغ (Muscles of Mastication) حركياً؟', '["Mandibular Nerve (V3)","Facial Nerve (VII)","Maxillary Nerve (V2)","Glossopharyngeal Nerve (IX)"]'::jsonb, 0, 'العصب الفكي السفلي V3 هو الفرع الحركي الوحيد للعصب ثلاثي التوائم ويغذي عضلات المضغ الأربع.', 'easy'),
    (2, 'التشريح البشري العام', 'أين تصب قناة الغدة النكفية (Stensen Duct) داخل التجويف الفموي؟', '["مقابل الرحى الثانية العلوية","تحت اللسان في Caruncle","مقابل الضاحك السفلي الأول","في الحنك الرخو"]'::jsonb, 0, 'تفتح قناة ستينسن في الغشاء المخاطي للخد مقابل الرحى الثانية العلوية (Upper 2nd Molar).', 'easy'),
    (2, 'التشريح البشري العام', 'أي شريان رئيسي يتفرع مباشرة من External Carotid Artery لتغذية اللسان؟', '["Lingual Artery","Facial Artery","Maxillary Artery","Ascending Pharyngeal Artery"]'::jsonb, 0, 'الشريان اللساني ينشأ من الوجه الأمامي للشريان السباتي الظاهر فوق العظم اللامي.', 'medium'),
    (2, 'التعويضات (ما قبل السريري)', 'ما هو الغرض الرئيسي من عمل Beading & Boxing للطبعة النهائية في الطقم الكامل؟', '["حماية حواف الطبعة وتحديد سمك قاعدة القالب الجبسي","تلميع سطح الأكريليك","زيادة مرونة الألجينات","تسهيل خلع الطقم"]'::jsonb, 0, 'يحافظ الـ Beading على عرض وعمق الـ Sulcus المسجل أثناء الصب بالجبس.', 'medium'),
    (2, 'التعويضات (ما قبل السريري)', 'ما هي المسافة الطبيعية للـ Freeway Space (Interocclusal Distance) في وضع الراحة الفسيولوجي؟', '["2 – 4 ملم","7 – 9 ملم","0 ملم (تلامس تام)","10 – 12 ملم"]'::jsonb, 0, 'تتراوح المسافة الحرة بين الأسنان في وضع الراحة بين 2 و4 ملم في منطقة الضواحك.', 'easy'),
    (2, 'التعويضات (ما قبل السريري)', 'أي خط مرجعي يربط بين حافة الأنف السفلية (Ala) ومركز صيوان الأذن (Tragus)؟', '["Ala-Tragus Line (Camper Line)","Interpupillary Line","Frankfort Horizontal Plane","Canine Line"]'::jsonb, 0, 'يُستخدم خط كامبر لتحديد مستوى الإطباق الخلفي (Occlusal Plane) موازياً له.', 'medium'),
    (2, 'الفسلجة', 'ما هو زمن النزف الطبيعي (Bleeding Time) بطريقة Ivy تقريباً؟', '["2 – 7 دقائق","15 – 25 دقيقة","30 – 45 ثانية","20 – 30 دقيقة"]'::jsonb, 0, 'يقيس زمن النزف كفاءة الصفائح الدموية والأوعية الدقيقة ويتراوح طبيعياً بين 2 و7 دقائق.', 'medium'),
    (2, 'الفسلجة', 'أي أيون يُعدّ العامل الحاسم لتحفيز انقباض العضلات الهيكلية عبر ارتباطه بالـ Troponin C؟', '["الكالسيوم (Ca2+)","البوتاسيوم (K+)","الصوديوم (Na+)","المغنيسيوم (Mg2+)"]'::jsonb, 0, 'يرتبط أيون الكالسيوم بـ Troponin C ليزيح Tropomyosin ويسمح بارتباط الميوسين بالأكتين.', 'easy'),
    (2, 'الفسلجة', 'ما هي السعة الحيوية للرئتين (Vital Capacity) عند الشخص البالغ السليم تقريباً؟', '["نحو 4600 – 4800 مل","نحو 500 مل","نحو 1200 مل","نحو 9000 مل"]'::jsonb, 0, 'السعة الحيوية تساوي مجموع Tidal Volume + IRV + ERV وتبلغ قرابة 4.6 لتر.', 'medium'),
    (2, 'الكيمياء الحياتية', 'ما هي الوحدة البنائية الأساسية التي تتكون منها البروتينات؟', '["الأحماض الأمينية (Amino Acids)","الأحماض الدهنية","السكريات الأحادية","النيوكليوتيدات"]'::jsonb, 0, 'ترتبط الأحماض الأمينية بروابط ببتيدية لتكوين السلاسل البروتينية.', 'easy'),
    (2, 'الكيمياء الحياتية', 'أي فيتامين ضروري لتصنيع الكولاجين ونقصه يسبب داء الاسقربوط (Scurvy) ونزف اللثة؟', '["Vitamin C (Ascorbic Acid)","Vitamin D","Vitamin B12","Vitamin K"]'::jsonb, 0, 'يعمل فيتامين C كعامل مساعد لهيدروكسلة البرولين واللايسين في بناء الكولاجين اللثوي.', 'easy'),
    (2, 'الكيمياء الحياتية', 'ما هو الناتج النهائي لتحلل الجلوكوز اللاهوائي (Anaerobic Glycolysis) في العضلات؟', '["Lactate (حمض اللاكتيك)","Pyruvate فقط","Acetyl-CoA","Citrate"]'::jsonb, 0, 'في غياب الأكسجين يُختزل البيروفات إلى لاكتات لإعادة توليد NAD+.', 'medium'),
    (2, 'مواد طب الأسنان', 'أي نوع من الشمع يُستخدم في نحت تيجان الأسنان الشمعية تمهيداً لعملية الصب المعدني (Lost Wax Technique)؟', '["Inlay Casting Wax (Type I / II)","Baseplate Wax","Boxing Wax","Sticky Wax"]'::jsonb, 0, 'يُستخدم Inlay Wax لأنه يحترق ويتبخر بالكامل دون ترك رماد داخل القالب.', 'medium'),
    (2, 'مواد طب الأسنان', 'ماذا يسبب زيادة نسبة الماء في خلط الجبس (High W/P Ratio)؟', '["ضعف القوة الميكانيكية وزيادة وقت التصلب","زيادة الصلابة وتقصير التصلب","تمدد مفرط جداً","تغير لون الجبس للأصفر"]'::jsonb, 0, 'الماء الزائد يباعد بين بلورات ثنائي هيدرات كبريتات الكالسيوم فيقلل المقاومة الانضغاطية.', 'easy'),
    (2, 'أنسجة الفم', 'ما هي الخلايا المسؤولة عن تكوين العاج السني (Dentin) وتستمر في العمل مدى الحياة؟', '["Odontoblasts","Ameloblasts","Cementocytes","Fibroblasts"]'::jsonb, 0, 'تصطف خلايا Odontoblasts على محيط اللب السني وتفرز العاج الأولي والثانوي والثالثي.', 'easy'),
    (2, 'أنسجة الفم', 'أي طبقة من السن تُعدّ الأعلى نسبة في المحتوى المعدني (نحو 96% هيدروكسي أباتيت)؟', '["Enamel (الميناء)","Dentin (العاج)","Cementum (الملاط)","Dental Pulp"]'::jsonb, 0, 'الميناء أصلب نسيج في جسم الإنسان لاحتوائه على ~96% معادن غير عضوية.', 'easy'),
    (2, 'الأنسجة العامة', 'أي نوع من النسيج الطلائي يبطّن الأوعية الدموية من الداخل ويُعرف بـ Endothelium؟', '["Simple Squamous Epithelium","Stratified Squamous","Pseudostratified Columnar","Transitional Epithelium"]'::jsonb, 0, 'الظهارة الحرشفية البسيطة تسمح بسهولة تبادل الغازات والمواد عبر جدران الشعيرات.', 'medium'),
    (2, 'الأنسجة العامة', 'أي عضية خلوية مسؤولة عن إنتاج الطاقة (ATP) عبر الفسفرة التأكسدية؟', '["Mitochondria","Golgi Apparatus","Lysosome","Ribosome"]'::jsonb, 0, 'تُعدّ الميتوكوندريا مصنع الطاقة في الخلية وتحتوي على أعراف Cristae.', 'easy'),
    (2, 'جرائم البعث', 'ما الهدف الأكاديمي من دراسة مادة جرائم البعث في الجامعات العراقية؟', '["توثيق الانتهاكات وترسيخ ثقافة حقوق الإنسان وحماية المجتمع","دراسة الجراحة العامة","تعلم تركيب الأجهزة السنية","حفظ القوانين التجارية"]'::jsonb, 0, 'تُدرَّس المادة لتعزيز الوعي القانوني والإنساني ومنع تكرار الانتهاكات.', 'easy'),
    (4, 'الحشوات وعلاج الجذور', 'ما هو المحلول الإروائي الذهبي القياسي (Gold Standard Irrigant) لإذابة الأنسجة اللبية المتنخرة وقتل البكتيريا؟', '["Sodium Hypochlorite (NaOCl)","Normal Saline","Distilled Water","Hydrogen Peroxide فقط"]'::jsonb, 0, 'يتميز هيبوكلوريت الصوديوم بقدرته الفائقة على إذابة الأنسجة العضوية والتعقيم داخل القناة.', 'easy'),
    (4, 'جراحة الفم', 'أي ملقط قلع (Dental Forceps) يتميز بوجود منقار Cowhorn مناسب للأرحاء السفلية ذات الجذرين؟', '["Lower Molar Cowhorn Forceps (#23)","Upper Anterior #1","Upper Premolar #150","Lower Root Forceps"]'::jsonb, 0, 'يدخل منقارا ملقط #23 في منطقة تفرع الجذور (Furcation) للأرحاء السفلية.', 'medium'),
    (4, 'أمراض اللثة', 'ما هو البكتيريا الأكثر ارتباطاً بالتهاب دواعم السن العدواني الموضعي (Localized Aggressive Periodontitis)؟', '["Aggregatibacter actinomycetemcomitans","Streptococcus mutans","Lactobacillus acidophilus","Candida albicans"]'::jsonb, 0, 'ترتبط بكتيريا A. actinomycetemcomitans بفقدان العظم العمودي السريع حول القواطع والأرحاء الأولى.', 'hard'),
    (4, 'تقويم الأسنان', 'في تصنيف Angle لسوء الإطباق، أين تقع الحدبة الإنسية الوحشية للرحى الأولى العلوية في الصنف الثاني (Class II)؟', '["أمام (Mesial to) الميزاب الخدي للرحى الأولى السفلية","خلف (Distal to) الميزاب الخدي","داخل الميزاب الخدي مباشرة","في وضع طبيعي تماماً"]'::jsonb, 0, 'في Class II يكون الفك السفلي متراجعاً فتتقدم الرحى العلوية نسبياً أمام الميزاب الخدي السفلي.', 'medium')
) as v(stage_id, subject_name, question, options, correct_index, explanation, difficulty)
where not exists (
  select 1 from public.quiz_questions q where q.question = v.question
);

-- ---------------------------------------------------------------------
-- MIGRATION: 20261209000018_grant_permissions_new_tables.sql
-- ---------------------------------------------------------------------
-- =====================================================================
-- منح صلاحيات Postgres الأساسية للجداول المضافة حديثاً (authenticated / service_role)
-- =====================================================================

grant usage on schema public to anon, authenticated, service_role;

grant select on public.quiz_questions, public.student_quiz_stats, public.stage_exams
  to anon, authenticated;

grant select, insert, update, delete on
  public.quiz_questions,
  public.quiz_duels,
  public.quiz_duel_answers,
  public.student_quiz_stats,
  public.rep_messages,
  public.stage_exams
  to authenticated, service_role;

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;

-- ---------------------------------------------------------------------
-- MIGRATION: 20261209000019_student_university_id.sql
-- ---------------------------------------------------------------------
-- =====================================================================
-- ربط حساب الطالب برقم الهوية الجامعية ونوع الدراسة (صباحي / مسائي)
-- =====================================================================

alter table public.profiles
  add column if not exists university_id text,
  add column if not exists study_type text default 'صباحي' check (study_type in ('صباحي', 'مسائي'));

create unique index if not exists idx_profiles_university_id_unique
  on public.profiles (university_id)
  where university_id is not null and university_id <> '';

-- ---------------------------------------------------------------------
-- MIGRATION: 20261211000020_speed_engineer_indexes.sql
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- MIGRATION: 20261211000021_card_birth_year.sql
-- ---------------------------------------------------------------------
-- =====================================================================
-- إضافة سنة الولادة (لحساب العمر من البطاقة الجامعية)
-- =====================================================================

alter table public.profiles
  add column if not exists birth_year int;

-- ---------------------------------------------------------------------
-- MIGRATION: 20261211000023_detach_vdovvt4_and_dean_token.sql
-- ---------------------------------------------------------------------
-- =====================================================================
--  فصل الحساب الشخصي legacy-account نهائياً عن لوحة العمادة
--  واستبدال الدخول السريع بتوكن العمادة المشفر (app_metadata + scrypt + AES-256-GCM)
-- =====================================================================

-- 1) تحديث دالة التسجيل التلقائي لإزالة أي استثناء أو ترقية خاصة بـ legacy-account
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_name   text := coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1));
  v_avatar text := new.raw_user_meta_data ->> 'avatar_url';
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (new.id, new.email, v_name, v_avatar)
  on conflict (id) do update
    set email      = excluded.email,
        full_name  = coalesce(public.profiles.full_name, excluded.full_name),
        avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url);
  return new;
end;
$$;

-- 2) فصل حسابات legacy-personal-account@removed.local في حال كان أي منها ما زال برتبة admin
update public.profiles
set role = null,
    academic_title = null,
    onboarded = false
where lower(coalesce(email, '')) = 'legacy-personal-account@removed.local'
  and role = 'admin';

-- 3) تحويل بريد حساب العمادة المعزول من legacy-dean@removed.local إلى dean@office.tibbiya.app
update public.profiles
set email = 'dean@office.tibbiya.app'
where lower(coalesce(email, '')) = 'legacy-dean@removed.local';

-- 4) إزالة إعدادات ودوال الدخول السريع القديمة
delete from public.app_settings where key = 'dean_quick_login';
drop function if exists public.admin_set_dean_pin(text);
drop function if exists public.verify_dean_quick_pin(text);
delete from private.admin_config where key = 'dean_pin_hash';

-- ---------------------------------------------------------------------
-- MIGRATION: 20261214000024_web_push_subscriptions.sql
-- ---------------------------------------------------------------------
-- =====================================================================
--  منصة طبية — اشتراكات إشعارات الهاتف الفورية (Web Push / VAPID)
-- =====================================================================

create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  endpoint   text not null unique check (char_length(endpoint) between 16 and 2048),
  p256dh     text not null check (char_length(p256dh) between 16 and 512),
  auth       text not null check (char_length(auth) between 8 and 256),
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists push_subscriptions_user_idx
  on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

drop policy if exists "push_subs_select_own" on public.push_subscriptions;
create policy "push_subs_select_own"
  on public.push_subscriptions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "push_subs_insert_own" on public.push_subscriptions;
create policy "push_subs_insert_own"
  on public.push_subscriptions
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "push_subs_update_own" on public.push_subscriptions;
create policy "push_subs_update_own"
  on public.push_subscriptions
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "push_subs_delete_own" on public.push_subscriptions;
create policy "push_subs_delete_own"
  on public.push_subscriptions
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------
-- MIGRATION: 20261214000025_security_hardening_fixes.sql
-- ---------------------------------------------------------------------
-- =====================================================================
--  منصة طبية — التشديد الأمني الشامل
--  1) إزالة local_ai_memory من app_settings ومنع وصول anon/authenticated إليه
--  2) قصر قراءة app_settings على الإعدادات العامة الآمنة فقط
--  3) إضافة محدّد معدل طلبات مشترك (Distributed Rate Limiting) في private schema
-- =====================================================================

-- 1) حذف أي ذاكرة ذكاء أو بيانات حساسة كانت في app_settings
delete from public.app_settings where key in ('local_ai_memory', 'dean_quick_login');

-- 2) قصر قراءة app_settings للعامة والمسجلين على مفاتيح الإعدادات العامة فقط
drop policy if exists "app_settings_read" on public.app_settings;
drop policy if exists "app_settings_read_public_safe" on public.app_settings;
create policy "app_settings_read_public_safe"
  on public.app_settings
  for select
  to anon, authenticated
  using (
    key in (
      'college_config',
      'sections',
      'absence_thresholds',
      'college_timetable',
      'platform_stage_schedule'
    )
  );

-- 3) محدّد معدل الطلبات الموزّع بين سيرفرات المنصة داخل private schema
create table if not exists private.auth_rate_limits (
  bucket_key text primary key,
  req_count  integer not null default 1,
  reset_at   timestamptz not null
);

create index if not exists auth_rate_limits_reset_idx
  on private.auth_rate_limits (reset_at);

create or replace function public.consume_rate_limit(
  p_key       text,
  p_limit     integer,
  p_window_ms integer
)
returns jsonb
language plpgsql
security definer
set search_path = private, pg_temp
as $$
declare
  v_now      timestamptz := clock_timestamp();
  v_reset_at timestamptz := v_now + (greatest(1000, p_window_ms) || ' milliseconds')::interval;
  v_row      private.auth_rate_limits%rowtype;
  v_retry    integer;
begin
  if p_key is null or char_length(p_key) = 0 then
    return jsonb_build_object('allowed', false, 'remaining', 0, 'retryAfterSec', 60);
  end if;

  -- تنظيف دوري خفيف للمفاتيح المنتهية
  delete from private.auth_rate_limits
   where reset_at < v_now - interval '1 hour'
     and bucket_key <> p_key;

  insert into private.auth_rate_limits (bucket_key, req_count, reset_at)
  values (p_key, 1, v_reset_at)
  on conflict (bucket_key) do update
    set req_count = case
      when private.auth_rate_limits.reset_at <= v_now then 1
      else private.auth_rate_limits.req_count + 1
    end,
    reset_at = case
      when private.auth_rate_limits.reset_at <= v_now then v_reset_at
      else private.auth_rate_limits.reset_at
    end
  returning * into v_row;

  v_retry := greatest(1, ceil(extract(epoch from (v_row.reset_at - v_now)))::integer);

  if v_row.req_count > greatest(1, p_limit) then
    return jsonb_build_object(
      'allowed', false,
      'remaining', 0,
      'retryAfterSec', v_retry
    );
  end if;

  return jsonb_build_object(
    'allowed', true,
    'remaining', greatest(0, p_limit - v_row.req_count),
    'retryAfterSec', v_retry
  );
end;
$$;

revoke all on table private.auth_rate_limits from public, anon, authenticated;
revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

