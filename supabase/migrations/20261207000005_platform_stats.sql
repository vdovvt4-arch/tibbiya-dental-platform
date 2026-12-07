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
