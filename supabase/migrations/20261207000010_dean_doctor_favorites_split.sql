-- =====================================================================
--  منصة طبية — كلية طب الأسنان / جامعة أهل البيت — مقدمة من شركة FRD
--  Migration 0011:
--   1) عزل النظري عن العملي كمواد مستقلة بالكامل (Theory / Practical)
--   2) قائمة المفضلة (Favorites) للمحاضرات والمواد
--   3) تخصيصات العمادة الضخمة + الجدول الرسمي + إدارة الطلاب والأساتذة
--   4) تخصيصات الدكتور على الطلاب (أوسمة، بونص، ملاحظات، تكليفات سريرية)
--   5) حساب العمادة المباشر (vdovvt4)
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
create policy "app_settings_read" on public.app_settings for select to anon, authenticated using (true);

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
  }'::jsonb),
  ('dean_quick_login', '{"enabled": true, "requires_pin": false}'::jsonb)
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
    raise exception 'غير مصرح' using errcode = '42501';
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
-- 5) حساب العمادة المباشر vdovvt4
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
      case when v_is_dean then 'عمادة كلية طب الأسنان' else null end
    ),
    new.raw_user_meta_data->>'avatar_url',
    case when v_is_dean then 'admin'::public.user_role else null end,
    case when v_is_dean then 'عميد الكلية' else null end,
    v_is_dean
  )
  on conflict (id) do update
    set role           = case when v_is_dean then 'admin'::public.user_role else public.profiles.role end,
        academic_title = case when v_is_dean then coalesce(public.profiles.academic_title, 'عميد الكلية') else public.profiles.academic_title end,
        onboarded      = case when v_is_dean then true else public.profiles.onboarded end;

  if v_is_dean then
    insert into public.policy_acceptances (user_id, policy_version_id)
    select new.id, id from public.policy_versions where is_current
    on conflict do nothing;
  end if;

  return new;
end;
$$;

-- ترقية أي حساب حالي يطابق vdovvt4 إلى العمادة فوراً
update public.profiles
   set role           = 'admin',
       academic_title = coalesce(academic_title, 'عميد الكلية'),
       full_name      = coalesce(nullif(full_name, ''), 'عمادة كلية طب الأسنان'),
       onboarded      = true
 where lower(coalesce(email, '')) in ('vdovvt4@gmail.com', 'vdovvt4@dean.tibbiya.app');

insert into public.policy_acceptances (user_id, policy_version_id)
select p.id, pv.id
  from public.profiles p
  cross join public.policy_versions pv
 where pv.is_current
   and lower(coalesce(p.email, '')) in ('vdovvt4@gmail.com', 'vdovvt4@dean.tibbiya.app')
on conflict do nothing;
