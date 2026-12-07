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
