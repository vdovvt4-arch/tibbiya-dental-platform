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
