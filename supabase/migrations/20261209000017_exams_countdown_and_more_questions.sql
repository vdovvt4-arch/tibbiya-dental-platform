-- =====================================================================
-- 1) عدّاد الامتحانات والكوزات والمختبرات (stage_exams)
-- 2) توسيع بنك الأسئلة بأسئلة طبية شاملة للمرحلة الثانية والعيادات
-- =====================================================================

create table if not exists public.stage_exams (
  id uuid primary key default gen_random_uuid(),
  stage_id int not null references public.stages(id) on delete cascade,
  subject_name text not null,
  title text not null,
  exam_type text not null default 'quiz' check (exam_type in ('quiz', 'midterm', 'practical', 'final')),
  exam_at timestamptz not null,
  location text not null default '',
  notes text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_stage_exams_stage_date
  on public.stage_exams (stage_id, exam_at asc);

alter table public.stage_exams enable row level security;

drop policy if exists "stage_exams_read" on public.stage_exams;
create policy "stage_exams_read" on public.stage_exams
  for select to authenticated using (true);

drop policy if exists "stage_exams_manage_staff" on public.stage_exams;
create policy "stage_exams_manage_staff" on public.stage_exams
  for all to authenticated
  using (
    private.is_admin()
    or private.is_approved_teacher()
    or private.is_stage_rep(stage_id)
  )
  with check (
    private.is_admin()
    or private.is_approved_teacher()
    or private.is_stage_rep(stage_id)
  );

-- توسيع بنك الأسئلة بـ 24 سؤالاً طبياً إضافياً دقيقاً للمرحلة الثانية والسريريات
insert into public.quiz_questions (stage_id, subject_name, question, options, correct_index, explanation, difficulty)
select v.stage_id, v.subject_name, v.question, v.options, v.correct_index, v.explanation, v.difficulty
from (
  values
    (2, 'التشريح البشري العام', 'أي عظم من عظام الجمجمة يحتوي على الصماخ السمعي الداخلي (Internal Acoustic Meatus)؟', '["Temporal Bone","Sphenoid Bone","Occipital Bone","Parietal Bone"]'::jsonb, 0, 'يقع الصماخ السمعي الداخلي في الجزء الصخري من العظم الصدغي ويمر منه العصب السابع والثامن.', 'medium'),
    (2, 'التشريح البشري العام', 'ما هو العصب القحفي الذي يغذي جميع عضلات المضغ (Muscles of Mastication) حركياً؟', '["Mandibular Nerve (V3)","Facial Nerve (VII)","Maxillary Nerve (V2)","Glossopharyngeal Nerve (IX)"]'::jsonb, 0, 'العصب الفكي السفلي V3 هو الفرع الحركي الوحيد للعصب ثلاثي التوائم ويغذي عضلات المضغ الأربع.', 'easy'),
    (2, 'التشريح البشري العام', 'أين تصب قناة الغدة النكفية (Stensen Duct) داخل التجويف الفموي؟', '["مقابل الرحى الثانية العلوية","تحت اللسان في Caruncle","مقابل الضاحك السفلي الأول","في الحنك الرخو"]'::jsonb, 0, 'تفتح قناة ستينسن في الغشاء المخاطي للخد مقابل الرحى الثانية العلوية (Upper 2nd Molar).', 'easy'),
    (2, 'التشريح البشري العام', 'أي شريان رئيسي يتفرع مباشرة من External Carotid Artery لتغذية اللسان؟', '["Lingual Artery","Facial Artery","Maxillary Artery","Ascending Pharyngeal Artery"]'::jsonb, 0, 'الشريان اللساني ينشأ من الوجه الأمامي للشريان السباتي الظاهر فوق العظم اللامي.', 'medium'),
    (2, 'التعويضات (ما قبل السريري)', 'ما هو الغرض الرئيسي من عمل Beading & Boxing للطبعة النهائية في الطقم الكامل؟', '["حماية حواف الطبعة وتحديد سمك قاعدة القالب الجبسي","تلميع سطح الأكريليك","زيادة مرونة الألجينات","تسهيل خلع الطقم"]'::jsonb, 0, 'يحافظ الـ Beading على عرض وعمق الـ Sulcus المسجل أثناء الصب بالجبس.', 'medium'),
    (2, 'التعويضات (ما قبل السريري)', 'ما هي المسافة الطبيعية للـ Freeway Space (Interocclusal Distance) في وضع الراحة الفسيولوجي؟', '["2 – 4 ملم","7 – 9 ملم","0 ملم (تلامس تام)","10 – 12 ملم"]'::jsonb, 0, 'تتراوح المسافة الحرة بين الأسنان في وضع الراحة بين 2 و4 ملم في منطقة الضواحك.', 'easy'),
    (2, 'التعويضات (ما قبل السريري)', 'أي خط مرجعي يربط بين حافة الأنف السفلية (Ala) ومركز صيوان الأذن (Tragus)؟', '["Ala-Tragus Line (Camper Line)","Interpupillary Line","Frankfort Horizontal Plane","Canine Line"]'::jsonb, 0, 'يُستخدم خط كامبر لتحديد مستوى الإطباق الخلفي (Occlusal Plane) موازياً له.', 'medium'),
    (2, 'الفسلجة', 'ما هو زمن النزف الطبيعي (Bleeding Time) بطريقة Ivy تقريباً؟', '["2 – 7 دقائق","15 – 25 دقيقة","30 – 45 ثانية","20 – 30 دقيقة"]'::jsonb, 0, 'يقيس زمن النزف كفاءة الصفائح الدموية والأوعية الدقيقة ويتراوح طبيعياً بين 2 و7 دقائق.', 'medium'),
    (2, 'الفسلجة', 'أي أيون يُعدّ العامل الحاسم لتحفيز انقباض العضلات الهيكلية عبر ارتباطه بالـ Troponin C؟', '["الكالسيوم (Ca2+)","البوتاسيوم (K+)","الصوديوم (Na+)","المغنيسيوم (Mg2+)"]'::jsonb, 0, 'يرتبط أيون الكالسيوم بـ Troponin C ليزيح Tropomyosin ويسمح بارتباط الميوسين بالأكتين.', 'easy'),
    (2, 'الفسلجة', 'ما هي السعة الحيوية للرئتين (Vital Capacity) عند الشخص البالغ السليم تقريباً؟', '["نحو 4600 – 4800 مل","نحو 500 مل","نحو 1200 مل","نحو 9000 مل"]'::jsonb, 0, 'السعة الحيوية تساوي مجموع Tidal Volume + IRV + ERV وتبلغ قرابة 4.6 لتر.', 'medium'),
    (2, 'الكيمياء الحياتية', 'ما هي الوحدة البنائية الأساسية التي تتكون منها البروتينات؟', '["الأحماض الأمينية (Amino Acids)","الأحماض الدهنية","السكريات الأحادية","النيوكليوتيدات"]'::jsonb, 0, 'ترتبط الأحماض الأمينية بروابط ببتيدية لتكوين السلاسل البروتينية.', 'easy'),
    (2, 'الكيمياء الحياتية', 'أي فيتامين ضروري لتصنيع الكولاجين ونقصه يسبب داء الاسقربوط (Scurvy) ونزف اللثة؟', '["Vitamin C (Ascorbic Acid)","Vitamin D","Vitamin B12","Vitamin K"]'::jsonb, 0, 'يعمل فيتامين C كعامل مساعد لهيدروكسلة البرولين واللايسين في بناء الكولاجين اللثوي.', 'easy'),
    (2, 'الكيمياء الحياتية', 'ما هو الناتج النهائي لتحلل الجلوكوز اللاهوائي (Anaerobic Glycolysis) في العضلات؟', '["Lactate (حمض اللاكتيك)","Pyruvate فقط","Acetyl-CoA","Citrate"]'::jsonb, 0, 'في غياب الأكسجين يُختزل البيروفات إلى لاكتات لإعادة توليد NAD+.', 'medium'),
    (2, 'مواد طب الأسنان', 'أي نوع من الشمع يُستخدم في نحت تيجان الأسنان الشمعية تمهيداً لعملية الصب المعدني (Lost Wax Technique)؟', '["Inlay Casting Wax (Type I / II)","Baseplate Wax","Boxing Wax","Sticky Wax"]'::jsonb, 0, 'يُستخدم Inlay Wax لأنه يحترق ويتبخر بالكامل دون ترك رماد داخل القالب.', 'medium'),
    (2, 'مواد طب الأسنان', 'ماذا يسبب زيادة نسبة الماء في خلط الجبس (High W/P Ratio)؟', '["ضعف القوة الميكانيكية وزيادة وقت التصلب","زيادة الصلابة وتقصير التصلب","تمدد مفرط جداً","تغير لون الجبس للأصفر"]'::jsonb, 0, 'الماء الزائد يباعد بين بلورات ثنائي هيدرات كبريتات الكالسيوم فيقلل المقاومة الانضغاطية.', 'easy'),
    (2, 'أنسجة الفم', 'ما هي الخلايا المسؤولة عن تكوين العاج السني (Dentin) وتستمر في العمل مدى الحياة؟', '["Odontoblasts","Ameloblasts","Cementocytes","Fibroblasts"]'::jsonb, 0, 'تصطف خلايا Odontoblasts على محيط اللب السني وتفرز العاج الأولي والثانوي والثالثي.', 'easy'),
    (2, 'أنسجة الفم', 'أي طبقة من السن تُعدّ الأعلى نسبة في المحتوى المعدني (نحو 96% هيدروكسي أباتيت)؟', '["Enamel (الميناء)","Dentin (العاج)","Cementum (الملاط)","Dental Pulp"]'::jsonb, 0, 'الميناء أصلب نسيج في جسم الإنسان لاحتوائه على ~96% معادن غير عضوية.', 'easy'),
    (2, 'الأنسجة العامة', 'أي نوع من النسيج الطلائي يبطّن الأوعية الدموية من الداخل ويُعرف بـ Endothelium؟', '["Simple Squamous Epithelium","Stratified Squamous","Pseudostratified Columnar","Transitional Epithelium"]'::jsonb, 0, 'الظهارة الحرشفية البسيطة تسمح بسهولة تبادل الغازات والمواد عبر جدران الشعيرات.', 'medium'),
    (2, 'الأنسجة العامة', 'أي عضية خلوية مسؤولة عن إنتاج الطاقة (ATP) عبر الفسفرة التأكسدية؟', '["Mitochondria","Golgi Apparatus","Lysosome","Ribosome"]'::jsonb, 0, 'تُعدّ الميتوكوندريا مصنع الطاقة في الخلية وتحتوي على أعراف Cristae.', 'easy'),
    (2, 'جرائم البعث', 'ما الهدف الأكاديمي من دراسة مادة جرائم البعث في الجامعات العراقية؟', '["توثيق الانتهاكات وترسيخ ثقافة حقوق الإنسان وحماية المجتمع","دراسة الجراحة العامة","تعلم تركيب الأجهزة السنية","حفظ القوانين التجارية"]'::jsonb, 0, 'تُدرَّس المادة لتعزيز الوعي القانوني والإنساني ومنع تكرار الانتهاكات.', 'easy'),
    (4, 'الحشوات وعلاج الجذور', 'ما هو المحلول الإروائي الذهبي القياسي (Gold Standard Irrigant) لإذابة الأنسجة اللبية المتنخرة وقتل البكتيريا؟', '["Sodium Hypochlorite (NaOCl)","Normal Saline","Distilled Water","Hydrogen Peroxide فقط"]'::jsonb, 0, 'يتميز هيبوكلوريت الصوديوم بقدرته الفائقة على إذابة الأنسجة العضوية والتعقيم داخل القناة.', 'easy'),
    (4, 'جراحة الفم', 'أي ملقط قلع (Dental Forceps) يتميز بوجود منقار Cowhorn مناسب للأرحاء السفلية ذات الجذرين؟', '["Lower Molar Cowhorn Forceps (#23)","Upper Anterior #1","Upper Premolar #150","Lower Root Forceps"]'::jsonb, 0, 'يدخل منقارا ملقط #23 في منطقة تفرع الجذور (Furcation) للأرحاء السفلية.', 'medium'),
    (4, 'أمراض اللثة', 'ما هو البكتيريا الأكثر ارتباطاً بالتهاب دواعم السن العدواني الموضعي (Localized Aggressive Periodontitis)؟', '["Aggregatibacter actinomycetemcomitans","Streptococcus mutans","Lactobacillus acidophilus","Candida albicans"]'::jsonb, 0, 'ترتبط بكتيريا A. actinomycetemcomitans بفقدان العظم العمودي السريع حول القواطع والأرحاء الأولى.', 'hard'),
    (4, 'تقويم الأسنان', 'في تصنيف Angle لسوء الإطباق، أين تقع الحدبة الإنسية الوحشية للرحى الأولى العلوية في الصنف الثاني (Class II)؟', '["أمام (Mesial to) الميزاب الخدي للرحى الأولى السفلية","خلف (Distal to) الميزاب الخدي","داخل الميزاب الخدي مباشرة","في وضع طبيعي تماماً"]'::jsonb, 0, 'في Class II يكون الفك السفلي متراجعاً فتتقدم الرحى العلوية نسبياً أمام الميزاب الخدي السفلي.', 'medium')
) as v(stage_id, subject_name, question, options, correct_index, explanation, difficulty)
where not exists (
  select 1 from public.quiz_questions q where q.question = v.question
);
