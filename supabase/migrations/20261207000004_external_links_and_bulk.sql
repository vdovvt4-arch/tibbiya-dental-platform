-- =====================================================================
--  منصة طبية — كلية طب الأسنان / جامعة أهل البيت — مقدمة من شركة FRD
--  Migration 0005: دعم روابط تيليغرام/الروابط الخارجية + صلاحية العمادة لرفع الملازم
-- =====================================================================

-- 1) دعم الروابط الخارجية (مثل روابط تيليغرام أو Google Drive) داخل lecture_files
alter table public.lecture_files
  alter column storage_path drop not null;

alter table public.lecture_files
  add column if not exists external_url text;

alter table public.lecture_files
  drop constraint if exists lecture_files_path_or_url;

alter table public.lecture_files
  add constraint lecture_files_path_or_url
  check (storage_path is not null or external_url is not null);

-- 2) السماح للعمادة (admin) برفع وإدارة المحاضرات وملفاتها لأي مادة (للاستيراد الجماعي للملازم)
drop policy if exists "lectures_insert" on public.lectures;
create policy "lectures_insert" on public.lectures for insert to authenticated
  with check (
    (select private.is_admin())
    or (teacher_id = (select auth.uid()) and private.teaches_subject(subject_id))
  );

drop policy if exists "lectures_bucket_insert" on storage.objects;
create policy "lectures_bucket_insert" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'lectures'
    and (
      (select private.is_admin())
      or private.teaches_subject(((storage.foldername(name))[1])::uuid)
    )
  );

drop policy if exists "lectures_bucket_update" on storage.objects;
create policy "lectures_bucket_update" on storage.objects for update to authenticated
  using (
    bucket_id = 'lectures'
    and (
      (select private.is_admin())
      or private.teaches_subject(((storage.foldername(name))[1])::uuid)
    )
  );

drop policy if exists "lectures_bucket_delete" on storage.objects;
create policy "lectures_bucket_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'lectures'
    and (
      (select private.is_admin())
      or private.teaches_subject(((storage.foldername(name))[1])::uuid)
    )
  );
