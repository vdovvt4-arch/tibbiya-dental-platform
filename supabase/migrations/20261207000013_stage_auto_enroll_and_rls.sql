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
