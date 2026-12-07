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
