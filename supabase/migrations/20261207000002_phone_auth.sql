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
