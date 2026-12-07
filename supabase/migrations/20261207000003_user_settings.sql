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
