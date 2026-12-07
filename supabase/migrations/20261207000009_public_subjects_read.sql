grant select on public.stages to anon;
grant select on public.subjects to anon;

drop policy if exists "stages_read" on public.stages;
create policy "stages_read" on public.stages for select to anon, authenticated using (true);

drop policy if exists "subjects_read" on public.subjects;
create policy "subjects_read" on public.subjects for select to anon, authenticated using (true);
