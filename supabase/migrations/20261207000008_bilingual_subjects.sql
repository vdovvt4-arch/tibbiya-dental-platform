-- =====================================================================
--  منصة طبية — كلية طب الأسنان / جامعة أهل البيت — مقدمة من شركة FRD
--  Migration 0009: إضافة الأسماء الإنكليزية لجميع المواد الدراسية (34 مادة)
-- =====================================================================

alter table public.subjects
  add column if not exists name_en text;

-- المرحلة الأولى
update public.subjects set name_en = 'General Anatomy'               where stage_id = 1 and name = 'التشريح العام';
update public.subjects set name_en = 'Medical Biology'               where stage_id = 1 and name = 'علم الأحياء';
update public.subjects set name_en = 'Medical Chemistry'             where stage_id = 1 and name = 'الكيمياء الطبية';
update public.subjects set name_en = 'Medical Physics'               where stage_id = 1 and name = 'الفيزياء الطبية';
update public.subjects set name_en = 'Dental Anatomy'                where stage_id = 1 and name = 'تشريح الأسنان';

-- المرحلة الثانية
update public.subjects set name_en = 'General Histology'             where stage_id = 2 and name = 'علم الأنسجة العام';
update public.subjects set name_en = 'Oral Histology & Embryology'   where stage_id = 2 and name = 'علم الأنسجة الفموية';
update public.subjects set name_en = 'Human Physiology'              where stage_id = 2 and name = 'الفسلجة';
update public.subjects set name_en = 'Biochemistry'                  where stage_id = 2 and name = 'الكيمياء الحياتية';
update public.subjects set name_en = 'Dental Materials'              where stage_id = 2 and name = 'المواد السنية';
update public.subjects set name_en = 'Preclinical Prosthodontics'    where stage_id = 2 and name = 'التعويضات (ما قبل السريري)';

-- المرحلة الثالثة
update public.subjects set name_en = 'General Pathology'             where stage_id = 3 and name = 'علم الأمراض العام';
update public.subjects set name_en = 'Medical Microbiology'          where stage_id = 3 and name = 'الأحياء المجهرية';
update public.subjects set name_en = 'Pharmacology'                  where stage_id = 3 and name = 'علم الأدوية';
update public.subjects set name_en = 'Preclinical Operative Dentistry' where stage_id = 3 and name = 'الحشوات (ما قبل السريري)';
update public.subjects set name_en = 'Prosthodontics'                where stage_id = 3 and name = 'التعويضات';
update public.subjects set name_en = 'Oral Radiology'                where stage_id = 3 and name = 'الأشعة الفموية';

-- المرحلة الرابعة
update public.subjects set name_en = 'Oral & Maxillofacial Surgery'  where stage_id = 4 and name = 'جراحة الفم';
update public.subjects set name_en = 'Oral Pathology'                where stage_id = 4 and name = 'أمراض الفم';
update public.subjects set name_en = 'Orthodontics'                  where stage_id = 4 and name = 'تقويم الأسنان';
update public.subjects set name_en = 'Pediatric Dentistry'           where stage_id = 4 and name = 'طب أسنان الأطفال';
update public.subjects set name_en = 'Periodontology'                where stage_id = 4 and name = 'أمراض اللثة';
update public.subjects set name_en = 'Prosthodontics'                where stage_id = 4 and name = 'التعويضات';
update public.subjects set name_en = 'Operative & Endodontics'       where stage_id = 4 and name = 'الحشوات وعلاج الجذور';
update public.subjects set name_en = 'General Medicine'              where stage_id = 4 and name = 'الطب العام';
update public.subjects set name_en = 'General Surgery'               where stage_id = 4 and name = 'الجراحة العامة';

-- المرحلة الخامسة
update public.subjects set name_en = 'Oral & Maxillofacial Surgery'  where stage_id = 5 and name = 'جراحة الفم';
update public.subjects set name_en = 'Orthodontics'                  where stage_id = 5 and name = 'تقويم الأسنان';
update public.subjects set name_en = 'Pediatric Dentistry'           where stage_id = 5 and name = 'طب أسنان الأطفال';
update public.subjects set name_en = 'Preventive Dentistry'          where stage_id = 5 and name = 'طب الأسنان الوقائي';
update public.subjects set name_en = 'Periodontology'                where stage_id = 5 and name = 'أمراض اللثة';
update public.subjects set name_en = 'Prosthodontics'                where stage_id = 5 and name = 'التعويضات';
update public.subjects set name_en = 'Operative & Endodontics'       where stage_id = 5 and name = 'الحشوات وعلاج الجذور';
update public.subjects set name_en = 'Oral Medicine'                 where stage_id = 5 and name = 'طب الفم';
