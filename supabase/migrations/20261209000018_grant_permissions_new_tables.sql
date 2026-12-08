-- =====================================================================
-- منح صلاحيات Postgres الأساسية للجداول المضافة حديثاً (authenticated / service_role)
-- =====================================================================

grant usage on schema public to anon, authenticated, service_role;

grant select on public.quiz_questions, public.student_quiz_stats, public.stage_exams
  to anon, authenticated;

grant select, insert, update, delete on
  public.quiz_questions,
  public.quiz_duels,
  public.quiz_duel_answers,
  public.student_quiz_stats,
  public.rep_messages,
  public.stage_exams
  to authenticated, service_role;

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
