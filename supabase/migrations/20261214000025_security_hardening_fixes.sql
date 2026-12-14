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
