-- =====================================================================
--  فصل الحساب الشخصي vdovvt4 نهائياً عن لوحة العمادة
--  واستبدال الدخول السريع بتوكن العمادة المشفر (app_metadata + scrypt + AES-256-GCM)
-- =====================================================================

-- 1) تحديث دالة التسجيل التلقائي لإزالة أي استثناء أو ترقية خاصة بـ vdovvt4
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

-- 2) فصل حسابات vdovvt4@gmail.com في حال كان أي منها ما زال برتبة admin
update public.profiles
set role = null,
    academic_title = null,
    onboarded = false
where lower(coalesce(email, '')) = 'vdovvt4@gmail.com'
  and role = 'admin';

-- 3) تحويل بريد حساب العمادة المعزول من vdovvt4@dean.tibbiya.app إلى dean@office.tibbiya.app
update public.profiles
set email = 'dean@office.tibbiya.app'
where lower(coalesce(email, '')) = 'vdovvt4@dean.tibbiya.app';

-- 4) إزالة إعدادات ودوال الدخول السريع القديمة
delete from public.app_settings where key = 'dean_quick_login';
revoke execute on function public.admin_set_dean_pin(text) from authenticated;
revoke execute on function public.verify_dean_quick_pin(text) from service_role;
drop function if exists public.admin_set_dean_pin(text);
drop function if exists public.verify_dean_quick_pin(text);
delete from private.admin_config where key = 'dean_pin_hash';
