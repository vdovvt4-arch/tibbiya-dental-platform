-- =====================================================================
-- بنك الأسئلة التنافسي (تحدي 1 ضد 1 + مؤقت سرعة + كؤوس + لوحة صدارة)
-- =====================================================================

-- 1) جدول أسئلة بنك الأسئلة
create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  stage_id int references public.stages(id) on delete set null,
  subject_name text not null,
  question text not null,
  options jsonb not null,
  correct_index int not null check (correct_index between 0 and 3),
  explanation text not null default '',
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 2) جدول تحديات (1 ضد 1)
create table if not exists public.quiz_duels (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  stage_id int references public.stages(id) on delete set null,
  subject_name text not null default 'شامل لكل المواد',
  host_id uuid not null references public.profiles(id) on delete cascade,
  guest_id uuid references public.profiles(id) on delete set null,
  status text not null default 'waiting' check (status in ('waiting', 'active', 'finished', 'cancelled')),
  question_ids jsonb not null default '[]'::jsonb,
  seconds_per_question int not null default 15 check (seconds_per_question between 8 and 45),
  host_score int not null default 0,
  guest_score int not null default 0,
  host_correct int not null default 0,
  guest_correct int not null default 0,
  host_time_ms int not null default 0,
  guest_time_ms int not null default 0,
  host_finished boolean not null default false,
  guest_finished boolean not null default false,
  winner_id uuid references public.profiles(id) on delete set null,
  is_draw boolean not null default false,
  trophies_awarded boolean not null default false,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create index if not exists idx_quiz_duels_status on public.quiz_duels (status, created_at desc);
create index if not exists idx_quiz_duels_host on public.quiz_duels (host_id);
create index if not exists idx_quiz_duels_guest on public.quiz_duels (guest_id);

-- 3) إجابات التحدي وسرعة الاستجابة لكل سؤال
create table if not exists public.quiz_duel_answers (
  id uuid primary key default gen_random_uuid(),
  duel_id uuid not null references public.quiz_duels(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  question_index int not null,
  selected_index int not null,
  is_correct boolean not null,
  response_ms int not null default 15000,
  points_earned int not null default 0,
  created_at timestamptz not null default now(),
  unique (duel_id, player_id, question_index)
);

-- 4) إحصائيات الكؤوس ولوحة الصدارة للطلبة
create table if not exists public.student_quiz_stats (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  trophies int not null default 0,
  wins int not null default 0,
  draws int not null default 0,
  losses int not null default 0,
  total_points int not null default 0,
  duels_played int not null default 0,
  best_streak int not null default 0,
  current_streak int not null default 0,
  avg_response_ms int not null default 0,
  updated_at timestamptz not null default now()
);

-- تفعيل RLS
alter table public.quiz_questions enable row level security;
alter table public.quiz_duels enable row level security;
alter table public.quiz_duel_answers enable row level security;
alter table public.student_quiz_stats enable row level security;

-- سياسات القراءة والكتابة
drop policy if exists "quiz_questions_read" on public.quiz_questions;
create policy "quiz_questions_read" on public.quiz_questions
  for select to authenticated using (true);

drop policy if exists "quiz_questions_manage" on public.quiz_questions;
create policy "quiz_questions_manage" on public.quiz_questions
  for all to authenticated
  using (private.current_role() in ('admin', 'teacher'))
  with check (private.current_role() in ('admin', 'teacher'));

drop policy if exists "quiz_duels_read" on public.quiz_duels;
create policy "quiz_duels_read" on public.quiz_duels
  for select to authenticated
  using (status = 'waiting' or host_id = auth.uid() or guest_id = auth.uid() or private.current_role() = 'admin');

drop policy if exists "quiz_duels_insert" on public.quiz_duels;
create policy "quiz_duels_insert" on public.quiz_duels
  for insert to authenticated
  with check (host_id = auth.uid());

drop policy if exists "quiz_duels_update" on public.quiz_duels;
create policy "quiz_duels_update" on public.quiz_duels
  for update to authenticated
  using (host_id = auth.uid() or guest_id = auth.uid() or (status = 'waiting' and guest_id is null));

drop policy if exists "quiz_duel_answers_read" on public.quiz_duel_answers;
create policy "quiz_duel_answers_read" on public.quiz_duel_answers
  for select to authenticated
  using (exists (
    select 1 from public.quiz_duels d
    where d.id = duel_id and (d.host_id = auth.uid() or d.guest_id = auth.uid())
  ));

drop policy if exists "quiz_duel_answers_insert" on public.quiz_duel_answers;
create policy "quiz_duel_answers_insert" on public.quiz_duel_answers
  for insert to authenticated
  with check (player_id = auth.uid());

drop policy if exists "student_quiz_stats_read" on public.student_quiz_stats;
create policy "student_quiz_stats_read" on public.student_quiz_stats
  for select to authenticated using (true);

-- تفعيل Realtime للجداول التنافسية
do $$
begin
  alter publication supabase_realtime add table public.quiz_duels;
exception when others then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.quiz_duel_answers;
exception when others then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.student_quiz_stats;
exception when others then null;
end $$;

-- بيانات أسئلة أولية شاملة لطب الأسنان (المرحلة الثانية + مواد سريرية)
insert into public.quiz_questions (stage_id, subject_name, question, options, correct_index, explanation, difficulty)
select * from (
  values
    (2, 'التعويضات (ما قبل السريري)', 'أي مادة تُستخدم عادةً في عمل Border Molding للحواف في الطقم الكامل التقليدي؟', '["Green Stick Modeling Compound","Alginate","Plaster of Paris","Zinc Oxide Eugenol فقط"]'::jsonb, 0, 'تُستخدم مادة Green Stick Compound لتسجيل حدود الأنسجة المتحركة بدقة.', 'easy'),
    (2, 'التشريح البشري العام', 'أي ثقب في قاعدة الجمجمة يمر عبره العصب الفكي السفلي (Mandibular Nerve V3)؟', '["Foramen Ovale","Foramen Rotundum","Foramen Spinosum","Stylomastoid Foramen"]'::jsonb, 0, 'يمر الفرع الثالث للعصب الخامس (V3) عبر الثقب البيضوي Foramen Ovale.', 'medium'),
    (2, 'التشريح البشري العام', 'ما هي العضلة المسؤولة عن فتح الفك السفلي (Depressing the Mandible) وسحب اللقمة للأمام؟', '["Lateral Pterygoid","Masseter","Temporalis","Medial Pterygoid"]'::jsonb, 0, 'العضلة الجناحية الوحشية Lateral Pterygoid هي الوحيدة بين عضلات المضغ التي تساعد على فتح الفك.', 'medium'),
    (2, 'الفسلجة', 'ما هي القيمة الطبيعية لدرجة حموضة اللعاب (Salivary pH) في حالة الراحة؟', '["6.2 – 7.4","4.0 – 5.0","8.5 – 9.5","2.0 – 3.5"]'::jsonb, 0, 'يتراوح pH اللعاب الطبيعي بين 6.2 و7.4 ويحمي الميناء عبر نظام الدرء بالبيكربونات.', 'easy'),
    (2, 'الكيمياء الحياتية', 'ما هو الإنزيم الرئيسي الموجود في اللعاب والمسؤول عن بدء هضم النشويات في الفم؟', '["Salivary Alpha-Amylase","Pepsin","Lipase","Trypsin"]'::jsonb, 0, 'يبدأ إنزيم Alpha-Amylase (Ptyalin) بتحليل النشا إلى مالتوز داخل التجويف الفموي.', 'easy'),
    (2, 'مواد طب الأسنان', 'ما هي النسبة المثالية تقريباً للماء إلى المسحوق (W/P Ratio) لجبس النوع الثالث (Dental Stone Type III)؟', '["0.28 – 0.30","0.50 – 0.60","0.10 – 0.15","0.75 – 0.85"]'::jsonb, 0, 'يحتاج جبس النوع الثالث نحو 28–30 مل ماء لكل 100 غم مسحوق لتحقيق قوة وصلابة عالية.', 'medium'),
    (2, 'مواد طب الأسنان', 'لماذا يُنصح بصب طبعة الألجينات (Alginate) خلال 10–15 دقيقة من أخذها؟', '["لتجنب التشوه الناتج عن Imbibition و Syneresis","لأنها تذوب بالهواء","لتسريع تصلب الشمع","لزيادة مرونة الجبس"]'::jsonb, 0, 'تفقد طبعة الألجينات الماء بالتبخر (Syneresis) أو تمتصه (Imbibition) مما يسبب تغيراً في الأبعاد.', 'medium'),
    (2, 'أنسجة الفم', 'أي نوع من الخلايا مسؤول عن تكوين طبقة الميناء (Enamel) أثناء تطور السن؟', '["Ameloblasts","Odontoblasts","Cementoblasts","Osteoclasts"]'::jsonb, 0, 'تقوم خلايا Ameloblasts بإفراز مصفوفة الميناء وتتمعدن لاحقاً لتكوين أصلب نسيج في الجسم.', 'easy'),
    (2, 'أنسجة الفم', 'ما هي الخطوط المجهرية التي تمثل التمعدن الدوري اليومي لميناء الأسنان؟', '["Lines of Retzius و Cross-striations","Sharpey Fibers","Tomes Granular Layer","Howship Lacunae"]'::jsonb, 0, 'تمثل خطوط Retzius فترات الراحة الأسبوعية أثناء تكوين الميناء بينما Cross-striations تمثل النمو اليومي.', 'hard'),
    (2, 'الأنسجة العامة', 'أي نوع من النسيج الضام يحتوي على خلايا غضروفية (Chondrocytes) داخل فجوات Lacunae بدون أوعية دموية؟', '["Cartilage (الغضروف)","Compact Bone","Dense Regular Tissue","Adipose Tissue"]'::jsonb, 0, 'الغضروف نسيج لا وعائي يتغذى بالانتشار وتستقر خلاياه داخل Lacunae.', 'easy'),
    (4, 'الحشوات وعلاج الجذور', 'ما هو الطول القياسي الذي يُترك عند الذروة (Apical Seat) عند حشو القناة الجذرية؟', '["0.5 – 1 ملم قبل الذروة الشعاعية","3 ملم بعد الذروة","4 ملم قبل الذروة","على حافة الحجرة اللبية"]'::jsonb, 0, 'التحضير والحشو بمقدار 0.5 إلى 1 ملم قبل الذروة يحافظ على التضيق الذروي ويمنع تهيج الأنسجة المحيطة.', 'medium'),
    (4, 'جراحة الفم', 'أي عصب يتم تخديره عند إعطاء Inferior Alveolar Nerve Block بالإضافة للعصب السنخي السفلي؟', '["Lingual Nerve","Infraorbital Nerve","Greater Palatine Nerve","Nasopalatine Nerve"]'::jsonb, 0, 'يمر العصب اللساني قريباً جداً من العصب السنخي السفلي، لذا يتخدران معاً في تقنية IANB.', 'easy'),
    (4, 'أمراض اللثة', 'ما هو العمق الطبيعي للميزاب اللثوي (Gingival Sulcus) في اللثة السليمة سريرياً؟', '["1 – 3 ملم","4 – 6 ملم","7 – 9 ملم","أكثر من 10 ملم"]'::jsonb, 0, 'العمق الطبيعي يتراوح بين 1 إلى 3 ملم بدون نزف عند الفحص بالمسبار.', 'easy')
) as seed(stage_id, subject_name, question, options, correct_index, explanation, difficulty)
where not exists (select 1 from public.quiz_questions limit 1);
