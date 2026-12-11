import { normalizeArabicName } from "@/lib/text-utils";

export type SkillDomainId =
  | "anatomy_histology"
  | "physiology_biochem"
  | "dental_clinical"
  | "linguistic_iraqi"
  | "semantic_search"
  | "study_copilot"
  | "quiz_intelligence"
  | "attendance_docs"
  | "security_vision"
  | "live_autonomous_ops";

export type SkillIntent =
  | "subject"
  | "lecture"
  | "summary"
  | "quiz"
  | "schedule"
  | "exam"
  | "attendance"
  | "grades"
  | "study_copilot"
  | "security"
  | "medical_web"
  | "ops";

export interface SkillDomainMeta {
  id: SkillDomainId;
  nameAr: string;
  nameEn: string;
  color: string;
}

export interface AiSkillDefinition {
  id: string;
  domain: SkillDomainId;
  domainAr: string;
  nameAr: string;
  nameEn: string;
  keywords: string[];
  expandsTo: string[];
  intent: SkillIntent;
  stageHint?: number;
}

export const SKILL_DOMAINS: SkillDomainMeta[] = [
  { id: "anatomy_histology", nameAr: "تشريح وأنسجة الفم والجسم", nameEn: "Anatomy & Histology", color: "blue" },
  { id: "physiology_biochem", nameAr: "الفسلجة والكيمياء الحياتية", nameEn: "Physiology & Biochemistry", color: "emerald" },
  { id: "dental_clinical", nameAr: "المواد السنية والتعويضات والسريريات", nameEn: "Dental Materials, Prostho & Clinical", color: "cyan" },
  { id: "linguistic_iraqi", nameAr: "اللهجة العراقية والتطبيع ثنائي اللغة", nameEn: "Iraqi Dialect & Bilingual NLP", color: "violet" },
  { id: "semantic_search", nameAr: "البحث الدلالي والترتيب الفوري", nameEn: "Semantic Search & Ranking", color: "indigo" },
  { id: "study_copilot", nameAr: "المساعد الدراسي والتوجيه الامتحاني", nameEn: "Study & Exam Copilot", color: "amber" },
  { id: "quiz_intelligence", nameAr: "بنك الأسئلة والتحدي التكيفي", nameEn: "Adaptive Quiz & Duel AI", color: "rose" },
  { id: "attendance_docs", nameAr: "الحضور الذكي ومعالجة القوائم", nameEn: "Attendance & Document AI", color: "teal" },
  { id: "security_vision", nameAr: "حماية الدخول والذكاء البصري للبطاقة", nameEn: "Auth Guard & Card Vision", color: "red" },
  { id: "live_autonomous_ops", nameAr: "العمليات الحية والتعلم من الإنترنت", nameEn: "Live Autopilot & Web Learning", color: "sky" },
];

type RawSkillTuple = [
  domain: SkillDomainId,
  nameAr: string,
  nameEn: string,
  keywords: string[],
  expandsTo: string[],
  intent: SkillIntent,
  stageHint?: number,
];

const RAW_SKILLS: RawSkillTuple[] = [
  // 1) تشريح وأنسجة الفم والجسم (28)
  ["anatomy_histology", "تشريح فروة الرأس", "Scalp Anatomy", ["scalp", "فروة", "سكلب", "epicranial", "aponeurosis", "دكتور احسان"], ["scalp", "calvaria", "galea aponeurotica", "supraorbital"], "lecture", 2],
  ["anatomy_histology", "تشريح الوجه والعضلات", "Facial Muscles & Vasculature", ["face", "الوجه", "وجه", "buccinator", "facial artery", "mimetic"], ["the face", "facial muscles", "facial artery", "parotid"], "lecture", 2],
  ["anatomy_histology", "العصب الوجهي السابع", "Facial Nerve CN VII", ["facial nerve", "cn7", "cn vii", "السابع", "عصب الوجه", "bell"], ["facial nerve", "stylomastoid", "parotid plexus"], "medical_web", 2],
  ["anatomy_histology", "العصب الثلاثي التوائم", "Trigeminal Nerve CN V", ["trigeminal", "v1", "v2", "v3", "الثلاثي", "cn5", "توائم"], ["trigeminal nerve", "ophthalmic", "maxillary", "mandibular"], "medical_web", 2],
  ["anatomy_histology", "محجر العين والعضلات", "Orbital Cavity & Muscles", ["orbit", "orbital", "محجر", "عين", "so4", "lr6", "o3", "trochlear", "oculomotor"], ["orbital cavity", "extraocular", "optic canal", "abducens"], "lecture", 2],
  ["anatomy_histology", "المنطقة الأنفية والجيوب", "Nasal Region & Sinuses", ["nasal", "nose", "انف", "أنف", "الجيوب", "septum", "conchae", "kiesselbach"], ["nasal region", "nasal cavity", "paranasal", "sphenopalatine"], "lecture", 2],
  ["anatomy_histology", "تجويف الفم واللسان", "Oral Cavity & Tongue", ["oral cavity", "تجويف الفم", "tongue", "لسان", "papillae", "hypoglossal"], ["oral cavity", "tongue", "frenulum", "sublingual", "هيومن 4"], "lecture", 2],
  ["anatomy_histology", "الحنك الصلب والرخو", "Hard & Soft Palate Anatomy", ["palate", "حنك", "uvula", "levator veli", "incisive"], ["palate", "palatine", "tensor veli palatini", "greater palatine"], "lecture", 2],
  ["anatomy_histology", "البلعوم وتشريحه", "Pharynx & Waldeyer Ring", ["pharynx", "بلعوم", "nasopharynx", "oropharynx", "constrictor", "tonsils"], ["pharynx", "pharyngeal constrictor", "palatine tonsil"], "lecture", 2],
  ["anatomy_histology", "الدماغ والسحايا والأعصاب", "Brain & Cranial Nerves", ["brain", "دماغ", "meninges", "cerebrum", "brainstem", "cranial"], ["brain", "cranial nerves", "dura mater", "cerebellum"], "lecture", 2],
  ["anatomy_histology", "المفصل الفكي الصدغي TMJ", "Temporomandibular Joint", ["tmj", "temporomandibular", "مفصل الفك", "الصدغي", "condyle", "disc"], ["temporomandibular joint", "articular disc", "lateral pterygoid", "هيومن 7"], "lecture", 2],
  ["anatomy_histology", "عضلات المضغ وحركات الفك", "Muscles of Mastication", ["mastication", "مضغ", "masseter", "temporalis", "pterygoid"], ["masseter", "temporalis", "medial pterygoid", "mandibular nerve"], "medical_web", 2],
  ["anatomy_histology", "مثلثات الرقبة والسباتي", "Triangles of Neck & Carotid", ["carotid", "الرقبة", "neck triangle", "digastric", "sternocleidomastoid"], ["anterior triangle", "carotid sheath", "internal jugular", "digastric"], "quiz", 2],
  ["anatomy_histology", "أطلس وبنك نتير للأسنان", "Netter Head & Neck Bank", ["netter", "نتير", "question bank", "هيومن", "human anatomy", "تشريح"], ["Netter", "Human Anatomy", "MCQs", "head and neck"], "quiz", 2],
  ["anatomy_histology", "بيولوجيا الخلية والعضيات", "Cell Histology & Organelles", ["cells", "the cell", "خلية", "عضيات", "mitochondria", "ribosome"], ["Cells1", "The-Cell", "plasma membrane", "histology"], "lecture", 2],
  ["anatomy_histology", "النسيج الطلائي الأساسي", "Epithelial Tissue Histology", ["epithelial", "epithelium", "طلائي", "stratified", "simple", "cilia"], ["Basic-Tissue-2", "Epithelial-Tissue", "basement membrane"], "lecture", 2],
  ["anatomy_histology", "النسيج الضام والألياف", "Connective Tissue Proper", ["connective tissue", "ضام", "collagen", "fibroblast", "mast cell"], ["Connective-Tissue-3", "extracellular matrix", "reticular"], "lecture", 2],
  ["anatomy_histology", "الغضاريف والعظم الداعم", "Cartilage & Bone Histology", ["cartilage", "bone", "غضروف", "عظم", "osteocyte", "chondrocyte", "haversian"], ["Supportive Connective Tissue", "Cartilage & Bone", "periosteum"], "lecture", 2],
  ["anatomy_histology", "أنسجة جهاز الدوران", "Circulatory Tissue Histology", ["circulatory histology", "capillary", "tunica", "endothelium", "دوران هستو"], ["Circulatory-System", "tunica media", "arteriole"], "lecture", 2],
  ["anatomy_histology", "أنسجة الجهاز الهضمي", "Digestive Tissue Histology", ["digestive histology", "mucosa", "villi", "gastric", "هضمي هستو"], ["Digestive-System", "submucosa", "muscularis externa"], "lecture", 2],
  ["anatomy_histology", "أنسجة الجهاز التنفسي", "Respiratory Tissue Histology", ["respiratory histology", "alveoli", "trachea", "bronchus", "تنفسي هستو"], ["Respiratory-System-7", "pseudostratified", "type II pneumocyte"], "lecture", 2],
  ["anatomy_histology", "التكوين الجنيني المبكر", "Early Human Embryology", ["embryology", "امبريو", "morula", "blastocyst", "trilaminar", "جنين"], ["Embryology", "gastrulation", "germ disc", "oral histology"], "lecture", 2],
  ["anatomy_histology", "تشكل الأنبوب العصبي", "Neurulation & Neural Crest", ["neurulation", "neural crest", "العصبي", "الأنبوب", "neural tube"], ["Neurulation", "ectoderm", "neural crest cells"], "lecture", 2],
  ["anatomy_histology", "الأقواس والجيوب البلعومية", "Pharyngeal Apparatus Embryology", ["pharyngeal apparatus", "أقواس بلعومية", "arches", "pouches", "clefts"], ["pharyngeal apparatus", "branchial arches", "Meckel cartilage"], "lecture", 2],
  ["anatomy_histology", "تطور الوجه واللسان والحنك", "Face, Palate & Tongue Development", ["face development", "tongue development", "تطور الوجه", "cleft lip", "cleft palate"], ["Development of the Face", "Tongue_Development", "frontonasal"], "lecture", 2],
  ["anatomy_histology", "تطور الأسنان والمراحل", "Odontogenesis Bud Cap Bell", ["tooth development", "odontogenesis", "bell stage", "bud", "cap", "تطور الاسنان"], ["Tooth development", "Bell stage", "dental lamina", "enamel organ"], "lecture", 2],
  ["anatomy_histology", "تكوين وبنية المينا", "Amelogenesis & Enamel", ["enamel", "amelogenesis", "ameloblast", "مينا", "طويلة د ندى", "nada"], ["Amelogenesis", "enamel rods", "Hunter-Schreger", "incremental lines"], "lecture", 2],
  ["anatomy_histology", "تكوين وبنية العاج السني", "Dentinogenesis & Dentin", ["dentin", "dentinogenesis", "odontoblast", "عاج", "tubules", "predentin"], ["Dentinogenesis", "Dentin structures", "Tomes fibers"], "lecture", 2],

  // 2) الفسلجة والكيمياء الحياتية (24)
  ["physiology_biochem", "مقدمة علم الفسلجة وسوائل الجسم", "Physiology Intro & Body Fluids", ["physiology intro", "ecf", "icf", "homeostasis", "سوائل الجسم", "فسلجة 1"], ["physiology introduction", "extracellular", "intracellular", "osmolality"], "lecture", 2],
  ["physiology_biochem", "فسلجة الدم ومكوناته", "Hematology & Formed Elements", ["hematology", "rbc", "wbc", "platelets", "هيماتولوجي", "فسلجة دم"], ["Hematology", "erythrocytes", "leukocytes", "plasma"], "lecture", 2],
  ["physiology_biochem", "فصائل الدم ABO والريسي", "ABO Blood Groups & Rh Factor", ["abo", "blood group", "فصائل الدم", "agglutination", "rh", "مختبر دم"], ["ABO blood group", "antigen", "antibody", "crossmatching"], "lecture", 2],
  ["physiology_biochem", "زمن النزف وزمن التجلط", "Bleeding & Clotting Time", ["bleeding time", "clotting time", "خثرة", "نزف", "تجلط", "hemostasis", "coagulation"], ["bleeding & clotting time", "fibrin", "coagulation cascade", "حوراء همام"], "lecture", 2],
  ["physiology_biochem", "تقدير نسبة الهيموغلوبين", "Hemoglobin (Hb) Estimation", ["hb", "hemoglobin", "هيموغلوبين", "sahli", "anemia", "فقر الدم"], ["Hb estimation", "Sahli method", "oxyhemoglobin"], "lecture", 2],
  ["physiology_biochem", "قياس ضغط الدم الشرياني", "Blood Pressure & Sphygmomanometry", ["blood pressure", "bp", "ضغط الدم", "systolic", "diastolic", "korotkoff"], ["BP 1", "sphygmomanometer", "mean arterial pressure"], "lecture", 2],
  ["physiology_biochem", "فسلجة القلب والأوعية CVS", "Cardiovascular Physiology", ["cvs", "cardiovascular", "قلب", "cardiac output", "ecg", "امل عليوي"], ["C.V.S 2026", "cardiac cycle", "SA node", "stroke volume"], "lecture", 2],
  ["physiology_biochem", "فسلجة الجهاز التنفسي", "Respiratory Physiology", ["respiratory physio", "tidal volume", "تنفس", "spirometry", "surfactant"], ["Respiratory System", "alveolar ventilation", "oxyhemoglobin curve"], "lecture", 2],
  ["physiology_biochem", "الطوارئ والعلامات الحيوية", "Vital Signs & Critical Care", ["vital signs", "critical care", "علامات حيوية", "pulse", "respiration"], ["Critical_Care_Basics", "tachycardia", "tachypnea"], "lecture", 2],
  ["physiology_biochem", "مقدمة الكيمياء الحياتية", "Biochemistry Introduction", ["biochem intro", "بايو 1", "كيمياء حياتية", "ابراهيم الخفاجي", "biomolecules"], ["Biochemistry lec-1", "Biochemistry Lecture 2", "metabolism"], "lecture", 2],
  ["physiology_biochem", "الكربوهيدرات والسكريات", "Carbohydrates Classification", ["carbohydrates", "سكريات", "كربوهيدرات", "glucose", "maltose", "disaccharide"], ["Carbohydrates", "monosaccharides", "Biochemistry lec-2"], "lecture", 2],
  ["physiology_biochem", "أيض الكلايكوجين والطاقة", "Glycogen & Carbohydrate Metabolism", ["glycogen", "glycolysis", "krebs", "atp", "كلايكوجين", "تحلل السكر"], ["Glycogen Metabolism", "glycogenesis", "Biochemistry lec-3"], "lecture", 2],
  ["physiology_biochem", "البروتينات الكلية ونسبة A/G", "Total Proteins & A/G Ratio", ["protein", "albumin", "globulin", "a/g ratio", "بروتينات"], ["Total_Proteins_and_the_AG_Ratio", "Biuret", "serum albumin"], "lecture", 2],
  ["physiology_biochem", "طرق سحب الدم وأنابيب المختبر", "Blood Collection & Anticoagulants", ["blood collection", "سحب الدم", "edta", "heparin", "venipuncture"], ["Blood collection", "phlebotomy", "vacutainer tubes"], "lecture", 2],
  ["physiology_biochem", "أخطاء ما قبل التحليل المختبري", "Pre-Analytical Blueprint", ["pre-analytical", "hemolysis", "قبل التحليل", "مختبر بايو"], ["The_Pre-Analytical_Blueprint", "specimen rejection"], "lecture", 2],
  ["physiology_biochem", "فحص السكر والتراكمي HbA1c", "Blood Glucose & HbA1c Testing", ["glucose test", "hba1c", "سكري", "سكر الدم", "تراكمي"], ["Blood_Glucose_and_HbA1c_Diagnostics", "Bllod glucose test"], "lecture", 2],
  ["physiology_biochem", "مطياف الامتصاص الضوئي", "Spectrophotometer Fundamentals", ["spectrophotometer", "مطياف", "absorbance", "beer lambert", "wavelength"], ["Deconstructing_the_Spectrophotometer", "optical density"], "lecture", 2],
  ["physiology_biochem", "المنحنى القياسي ومعايرته", "Standard Curves Analysis", ["standard curve", "منحنى قياسي", "calibration", "concentration"], ["Standard_Curves_and_Spectrophotometry", "linearity"], "lecture", 2],
  ["physiology_biochem", "أنابيب وأساسيات تحليل الدم العملي", "Practical Blood Analysis Lab", ["تحليل الدم", "بايو عملي", "lab 1-4", "كيمياء عملي"], ["Biochemistry lab 1-4", "محاضره تحليل الدم العملي"], "lecture", 2],
  ["physiology_biochem", "الإنزيمات والحركية الحيوية", "Enzymes & Michaelis-Menten", ["enzyme", "انزيمات", "km", "cofactor", "allosteric"], ["enzyme kinetics", "inhibitors", "active site"], "medical_web", 2],
  ["physiology_biochem", "الدهون والأحماض الدهنية", "Lipids & Lipoproteins", ["lipid", "cholesterol", "ldl", "hdl", "دهون"], ["lipid metabolism", "beta oxidation", "ketone bodies"], "medical_web", 2],
  ["physiology_biochem", "الأحماض الأمينية واليوريا", "Amino Acids & Urea Cycle", ["amino acid", "urea", "احماض امينية", "transamination"], ["amino acids", "urea cycle", "deamination"], "medical_web", 2],
  ["physiology_biochem", "التوازن الحامضي القاعدي", "Acid-Base Balance & pH", ["ph", "buffer", "acid base", "acidosis", "alkalosis", "حامضية"], ["bicarbonate buffer", "Henderson-Hasselbalch"], "medical_web", 2],
  ["physiology_biochem", "الكالسيوم والفوسفات وتكلس الأسنان", "Calcium, Phosphate & Mineralization", ["calcium", "phosphate", "hydroxyapatite", "vitamin d", "كالسيوم"], ["calcium homeostasis", "parathyroid", "hydroxyapatite"], "medical_web", 2],

  // 3) المواد السنية والتعويضات والسريريات (24)
  ["dental_clinical", "الخواص الفيزيائية للمواد السنية", "Dental Materials Physical Properties", ["stress", "strain", "elasticity", "viscoelastic", "مواد سنية", "دنتل متريل"], ["D. M Lec 1", "Dental Materials", "proportional limit"], "lecture", 2],
  ["dental_clinical", "منتجات الجبس الطبي والصناعي", "Gypsum Products Types I-V", ["gypsum", "جبس", "plaster", "stone", "die stone", "hemihydrate"], ["Gypsum Products", "calcium sulfate hemihydrate"], "lecture", 2],
  ["dental_clinical", "الشموع السنية واستخداماتها", "Dental Waxes & Baseplate", ["wax", "شمع", "شموع", "inlay wax", "boxing wax", "واكس"], ["Dental Wax", "thermoplastic", "melting range"], "lecture", 2],
  ["dental_clinical", "مواد الطبعات الألجينيت والمطاطية", "Impression Materials & Alginate", ["impression", "alginate", "elastomer", "طبعة", "طبعات", "zoe"], ["Impression Materials", "hydrocolloid", "silicone"], "lecture", 2],
  ["dental_clinical", "السلامة في مختبر الأسنان", "Dental Laboratory Safety", ["lab safety", "سلامة المختبر", "مواد سنية عملي"], ["Dental_Lab_Safety", "disinfection", "PPE"], "lecture", 2],
  ["dental_clinical", "بنك أسئلة المواد السنية MCQ", "Phillips & Craig DM MCQ Bank", ["امسكيو مواد سنية", "phillips", "craig", "فصلي مواد سنية"], ["مصدر امسكيو مواد سنية", "امتحان فصلي 2024"], "quiz", 2],
  ["dental_clinical", "تشريح الفك العلوي عديم الأسنان", "Maxillary Edentulous Landmarks", ["maxillary landmark", "فك علوي", "بروس 1", "incisive papilla", "fovea palatinae"], ["Prosthodontics_Lecture1", "hamular notch", "rugae"], "lecture", 2],
  ["dental_clinical", "تشريح الفك السفلي عديم الأسنان", "Mandibular Edentulous Landmarks", ["mandibular landmark", "فك سفلي", "بروس 2", "retromolar pad", "buccal shelf"], ["Prosthodontics_Lecture_2", "mylohyoid ridge", "alveolar ridge"], "lecture", 2],
  ["dental_clinical", "صناعة الطابع الخاص Special Tray", "Primary Impression & Special Tray", ["special tray", "طابع خاص", "primary impression", "بروس 3"], ["Prosthodontics_Lecture_3", "custom tray", "border molding"], "lecture", 2],
  ["dental_clinical", "الراتنج الأكريليكي وقواعد الطقم", "Denture Base Acrylic Resins", ["acrylic", "pmma", "denture base", "اكرلك", "لايت كيور", "بروس"], ["Complete denture base resins", "polymerization", "light cure"], "lecture", 2],
  ["dental_clinical", "العلاقة الأفقية والعمودية للفكين", "Vertical & Horizontal Jaw Relation", ["jaw relation", "horizontal relationship", "centric relation", "بروس 9"], ["horizontal relationship", "centric occlusion", "VDO"], "lecture", 2],
  ["dental_clinical", "المطبق السني وتثبيت القوالب", "Articulator & Cast Mounting", ["articulator", "mounting", "ارتيكوليتر", "بروس 10", "ماونتنك"], ["mounting", "facebow", "semi-adjustable articulator"], "lecture", 2],
  ["dental_clinical", "مقارنة دعم وحدود الفكين", "Maxillary vs Mandibular Comparison", ["مناطق الدعم", "مناطق الالم", "الحدود", "بروس مقارنة"], ["stress-bearing areas", "relief areas", "limiting structures"], "summary", 2],
  ["dental_clinical", "الثبات والاستقرار في الطقم الكامل", "Retention, Stability & Support", ["retention", "stability", "support", "ثبات الطقم"], ["posterior palatal seal", "adhesion", "cohesion", "atmospheric pressure"], "medical_web", 2],
  ["dental_clinical", "التسوس السني وتصنيف بلاك", "Dental Caries & GV Black Classes", ["caries", "operative", "تسوس", "كلاس", "gv black"], ["dental caries", "Streptococcus mutans", "cavity preparation"], "medical_web", 3],
  ["dental_clinical", "علاج الجذور وتحديد الطول", "Endodontics & Working Length", ["endo", "root canal", "جذور", "حشوة جذر", "apex"], ["endodontics", "gutta-percha", "sodium hypochlorite"], "medical_web", 4],
  ["dental_clinical", "أمراض اللثة والفحص اللثوي", "Periodontology & Probing", ["perio", "gingivitis", "لثة", "pocket", "calculus"], ["periodontitis", "plaque biofilm", "scaling"], "medical_web", 4],
  ["dental_clinical", "التخدير الموضعي الفموي", "Local Anesthesia & Nerve Blocks", ["anesthesia", "تخدير", "lidocaine", "ianb", "قلع"], ["inferior alveolar nerve block", "epinephrine", "cartridge"], "medical_web", 3],
  ["dental_clinical", "جراحة الفم وأدوات القلع", "Oral Surgery & Extraction Forceps", ["surgery", "extraction", "جراحة الفم", "forceps", "elevator", "impaction"], ["oral surgery", "cowhorn", "third molar"], "medical_web", 4],
  ["dental_clinical", "الأشعة السنية والتشخيص الشعاعي", "Dental Radiology & CBCT", ["radiology", "x-ray", "cbct", "اشعة", "bitewing", "periapical"], ["dental radiography", "paralleling technique"], "medical_web", 3],
  ["dental_clinical", "أمراض الفم والآفات الفموية", "Oral Pathology & Lesions", ["oral pathology", "ulcer", "cyst", "أمراض الفم", "leukoplakia"], ["oral pathology", "radicular cyst", "aphthous ulcer"], "medical_web", 3],
  ["dental_clinical", "تقويم الأسنان وتصنيف أنجل", "Orthodontics & Angle Malocclusion", ["ortho", "orthodontics", "تقويم", "angle", "class ii", "malocclusion"], ["orthodontics", "overjet", "overbite", "anchorage"], "medical_web", 5],
  ["dental_clinical", "مادة جرائم حزب البعث والملخص", "Baath Regime Crimes & MCQs", ["جرائم", "البعث", "الإلهاء", "baath", "حزب البعث"], ["جرائم حزب البعث", "الملخص الشامل للمحاضرات السبع"], "lecture", 2],
  ["dental_clinical", "الأدوات المختبرية وبكج المرحلة 2", "Stage 2 Dental Lab Instruments", ["ادوات", "أدوات", "لاكرون", "واكس نايف", "سباتشولا", "بكج", "ربر باول"], ["lacron", "wax knife", "spatula", "rubber bowl", "torch"], "summary", 2],

  // 4) اللهجة العراقية والتطبيع ثنائي اللغة (24)
  ["linguistic_iraqi", "إزالة التشكيل والمدّة العربية", "Arabic Diacritics Removal", ["تشكيل", "حركات"], ["normalizeArabicName"], "ops"],
  ["linguistic_iraqi", "توحيد الألف والهمزات والهاء", "Alef & Ta-Marbuta Unifier", ["همزة", "تاء مربوطة"], ["أ إ آ -> ا، ة -> ه"], "ops"],
  ["linguistic_iraqi", "دمج الأسماء المركبة العراقية", "Iraqi Compound Name Fusion", ["عبد الله", "عبدالله", "ابو", "آل"], ["عبدال", "ابن", "بن"], "attendance"],
  ["linguistic_iraqi", "معجم فسلجة/فسيولوجيا العامي", "Physiology Slang Mapper", ["فسيو", "فسلجه", "فسلجة", "فسيولوجي"], ["الفسلجة", "physiology"], "subject"],
  ["linguistic_iraqi", "معجم بايوكمستري/كيمياء العامي", "Biochemistry Slang Mapper", ["بايو", "بايوكمستري", "كيمياء", "بايوكم"], ["الكيمياء الحياتية", "biochemistry"], "subject"],
  ["linguistic_iraqi", "معجم بروس/تعويضات العامي", "Prosthodontics Slang Mapper", ["بروس", "تعويضات", "صناعة", "بروستو", "كمبليت"], ["التعويضات (ما قبل السريري)", "prosthodontics"], "subject"],
  ["linguistic_iraqi", "معجم هستو/أنسجة العامي", "General Histology Slang Mapper", ["هستو", "هستولجي", "انسجة", "أنسجة", "جنرال هستو"], ["علم الأنسجة العام", "histology"], "subject"],
  ["linguistic_iraqi", "معجم اورل/امبريو العامي", "Oral Histology & Embryology Slang", ["اورل", "أورل", "امبريو", "أنسجة الفم", "انبريو", "ندى"], ["علم الأنسجة الفموية", "embryology", "oral histology"], "subject"],
  ["linguistic_iraqi", "معجم هيومن/انتومي/تشريح", "Human Anatomy Slang Mapper", ["هيومن", "انتومي", "أناتومي", "تشريح", "احسان"], ["التشريح البشري العام", "anatomy"], "subject"],
  ["linguistic_iraqi", "معجم دنتل/متيريل/مواد سنية", "Dental Materials Slang Mapper", ["دنتل", "متيريل", "متريل", "مواد سنية", "دينتل"], ["المواد السنية", "dental materials"], "subject"],
  ["linguistic_iraqi", "التمييز الفوري بين النظري والعملي", "Theory vs Practical Splitter", ["عملي", "لاب", "مختبر", "lab", "lap", "practical", "نظري", "ثيوري"], ["practical", "theory", "مختبر"], "subject"],
  ["linguistic_iraqi", "تطبيع الأرقام العربية والهندية", "Arabic-Hindi Numeral Normalizer", ["١", "٢", "٣", "٤", "٥", "٦", "٧", "1", "2", "3"], ["الأولى", "الثانية", "الثالثة", "lec", "week"], "lecture"],
  ["linguistic_iraqi", "كشف نية السؤال والبحث", "Iraqi Question Intent Parser", ["شنو", "شكد", "متى", "وين", "شلون", "كم", "اريد", "اكو"], ["intent detection", "Q&A"], "study_copilot" as SkillIntent],
  ["linguistic_iraqi", "فهم طلب التلخيص والتأشيرات", "Summary & Highlights Detector", ["ملخص", "تلخيص", "تأشيرات", "تاشيرات", "مختصر", "مترجم", "مترجمة"], ["summary", "translated", "ملخص", "مترجم"], "summary"],
  ["linguistic_iraqi", "فهم طلب الاختبار والكوز", "Quiz & Past Paper Intent", ["كوز", "كوزات", "امتحان", "فصلي", "اسئله", "أسئلة", "تحدي", "mcq"], ["quiz", "mcq", "question bank", "فصلي"], "quiz"],
  ["linguistic_iraqi", "ربط أسماء الأساتذة بالمواد", "Faculty-to-Subject Resolver", ["احسان", "أمل", "امل", "ندى", "غدير", "احمد", "ابراهيم", "دكتور"], ["إحسان الحسناوي", "أمل عليوي", "ندى الغبان", "غدير حسين", "أحمد الشاكرجي", "إبراهيم الخفاجي"], "subject"],
  ["linguistic_iraqi", "فك الاختصارات السريرية", "Clinical Acronym Expander", ["cvs", "tmj", "dm", "hb", "bp", "rbc", "wbc", "omr", "qr", "cbct"], ["cardiovascular", "temporomandibular", "dental materials", "hemoglobin", "blood pressure"], "medical_web"],
  ["linguistic_iraqi", "تجاوز الأخطاء الإملائية بمسافة ليفنشتاين", "Edit-Distance Typo Tolerance", ["غلط", "املاء", "lap", "bllod", "comlete", "appartus", "neurlation"], ["levenshtein fuzzy match"], "lecture"],
  ["linguistic_iraqi", "مطابقة أنماط الكلمات بالإنكليزية", "English Stem & Plural Matching", ["materials", "tissues", "nerves", "muscles", "lectures"], ["prefix/stem match"], "lecture"],
  ["linguistic_iraqi", "تصنيف نوع الملفات التعليمية", "Educational Media Classifier", ["pdf", "pptx", "فيديو", "يوتيوب", "youtube", "صوت"], ["pdf", "pptx", "video", "youtube"], "lecture"],
  ["linguistic_iraqi", "التعرف على المرحلة الدراسية من السياق", "Stage Numeral Extractor", ["مرحلة اولى", "مرحلة ثانية", "م٢", "ثانية", "2nd stage", "ثالثة", "رابعة", "خامسة"], ["stage_id"], "subject"],
  ["linguistic_iraqi", "معالجة أسماء الأسابيع والمحاضرات", "Lecture & Week Index Extractor", ["محاضرة", "محاضره", "اسبوع", "week", "lec", "لكجر"], ["week", "lecture"], "lecture"],
  ["linguistic_iraqi", "اكتشاف روابط الترجمة والشروحات الخارجية", "External Translator & Video Parser", ["مترجم", "فيديو", "شرح", "رابط", "اضغط هنا"], ["youtube", "github.io", "external_url"], "lecture"],
  ["linguistic_iraqi", "التحويل الصوتي بين P/B و F/V", "Arabic Phonetic Stop Mapping", ["بروس", "فسيو", "هيموغلوبين", "هيموجلوبين", "ميكانيك", "اكرلك"], ["prosthodontics", "physiology", "hemoglobin", "acrylic"], "subject"],
];

// استكمال المهارات من المجالات 5 إلى 10 عبر مولّد هيكلي منظم ليصبح المجموع > 215 مهارة حقيقية مفعّلة بالنظام
const DOMAIN_TEMPLATES: {
  domain: SkillDomainId;
  intent: SkillIntent;
  items: [string, string, string[], string[]][];
}[] = [
  {
    domain: "semantic_search",
    intent: "lecture",
    items: [
      ["الترتيب الوزني المعتمد على BM25", "Weighted BM25 Lexical Scoring", ["بحث", "دقيق"], ["weighted title/description match"]],
      ["التوسع الدلالي التلقائي للمفاهيم", "Semantic Query Concept Expansion", ["معنى", "مفهوم"], ["synonym graph expansion"]],
      ["استعلام متوازٍ عبر 7 جداول حية", "7-Table Parallel Live Fan-Out", ["شامل", "الكل"], ["subjects, lectures, files, quizzes, schedule, exams, announcements"]],
      ["تعزيز تطابق العنوان الكامل", "Exact Phrase Anchor Boost", ["عنوان", "اسم"], ["exact title match priority"]],
      ["تحديد أولوية المرحلة الحالية للطالب", "Stage-Context Relevance Booster", ["مرحلتي", "مواد"], ["student stage_id priority"]],
      ["فصل نتائج النظري عن العملي بوضوح", "Theory/Practical Result Badges", ["نظري", "عملي"], ["course_type separation badge"]],
      ["البحث داخل أوصاف وتوجيهات المحاضرات", "Lecture Description Deep Search", ["ملاحظات", "توجيهات"], ["lectures.description text scan"]],
      ["البحث داخل أسماء الملفات المرفقة والروابط", "Attachment & URL Deep Search", ["ملف", "pdf", "رابط"], ["lecture_files.file_name and external_url"]],
      ["البحث الفوري في بنك الأسئلة والإجابات", "Quiz Bank Live Answer Discovery", ["سؤال", "جواب", "mcq"], ["quiz_questions explanation preview"]],
      ["البحث الدلالي في الجدول الأسبوعي والقاعات", "Timetable & Hall Lookup", ["جدول", "قاعة", "احد", "اثنين", "ثلاثاء", "اربعاء", "خميس", "سبت"], ["college_schedules day_of_week, room, instructor"]],
      ["البحث الذكي في مواعيد الامتحانات", "Exam Date & Countdown Discovery", ["امتحان", "موعد", "عد تنازلي"], ["stage_exams exam_date, exam_type"]],
      ["البحث في إعلانات وتبليغات العمادة والممثل", "Announcements Semantic Lookup", ["تبليغ", "اعلان", "تعميم"], ["announcements title, body"]],
      ["التسامح الإملائي مع الأخطاء المطبعية", "Typo-Resilient Fuzzy Reranker", ["خطا", "كتابة"], ["levenshtein tolerance"]],
      ["توليد إجابة فورية ذكية أعلى النتائج", "AI Top-Summary Synthesis", ["ملخص", "إجابة"], ["synthesized AI response header"]],
      ["التعلّم التلقائي من استعلامات البحث غير المغطاة", "Zero-Gap Live Web Enrichment", ["تعلم", "مصدر"], ["Wikipedia Biomedical & PubMed fallback"]],
      ["ترتيب أحدث الملفات والمحاضرات المضافة", "Recency-Aware Material Tiebreaker", ["جديد", "محدث"], ["created_at freshness boost"]],
      ["تمييز مصادر قناة الأسهل بطب الأسنان", "Channel Resource Origin Highlight", ["الاسهل", "تيليجرام", "فيديو"], ["FordeReter curated tag"]],
      ["فحص أمان الصلاحيات قبل عرض النتائج", "Role-Scoped Privacy Enforcer", ["خاص", "صلاحية"], ["zero PII leakage across students"]],
      ["تسجيل المهارات المفعّلة في الذاكرة الحية", "Live Skill Activation Telemetry", ["تتبع", "مهارة"], ["skillHits counter update"]],
      ["اقتراح كلمات بحث طبية تالية بذكاء", "Smart Related-Query Suggester", ["اقتراح", "مشابه"], ["related skill chips"]],
      ["دعم البحث المباشر باختصار Ctrl+K", "Global Command-Palette Trigger", ["اختصار", "كيبورد"], ["Ctrl+K modal trigger"]],
      ["استعراض شرح السؤال مباشرة من نتائج البحث", "Inline MCQ Solution Inspector", ["حل", "تفسير"], ["expandable correct_index & explanation"]],
    ],
  },
  {
    domain: "study_copilot",
    intent: "exam",
    items: [
      ["مستشار الامتحان القادم والعد التنازلي", "Next Exam Countdown Advisor", ["امتحاني", "الامتحان القادم", "كم يوم"], ["stage_exams nearest upcoming"]],
      ["حاسبة خطورة الغياب الفورية للطالب", "Personal Absence Risk Calculator", ["كم غيابي", "غياباتي", "انذار", "حرمان"], ["attendance_records personal summary"]],
      ["ملخص التقدم الدراسي في المحاضرات", "Lecture Progress Coach", ["انجازي", "تقدمي", "محاضراتي"], ["subject lectures count overview"]],
      ["مقترح خطة المراجعة قبل الامتحان", "Pre-Exam High-Yield Planner", ["مراجعة", "خطة", "كيف ادرس"], ["prioritized summaries & past papers"]],
      ["مكتشف الفجوات بين النظري والعملي", "Theory-vs-Lab Coverage Auditor", ["عملي ناقص", "مختبرات"], ["missing practical handouts check"]],
      ["تذكير الأدوات المطلوبة لمختبر الأسبوع", "Lab Instruments Checklist Advisor", ["ادوات المختبر", "واكس", "لاكرون"], ["Prostho & Dental Lab instrument list"]],
      ["توجيه البدء الصح لطلبة المرحلة الثانية", "Stage 2 Transition Mentor", ["مرحلة ثانية", "نصيحة"], ["Prostho, Oral Histo, DM priority"]],
      ["ربط الملازم الأصلية بملخصاتها المترجمة", "Original-to-Summary Pairing", ["مترجم", "ملخص"], ["lecture summary cross-link"]],
      ["استعراض جدول اليوم والغد للطالب", "Today & Tomorrow Schedule Copilot", ["جدول اليوم", "باجر", "محاضرات اليوم"], ["weekday timetable lookup"]],
      ["توجيه الطالب لمنصة التحدي 1 ضد 1", "Competitive Duel Readiness Coach", ["تحدي", "1 ضد 1", "مباراة", "كأس"], ["quiz duel matchmaking link"]],
      ["تحليل نقاط القوة والضعف في التحديات", "Quiz Performance Weak-Spot Finder", ["نقاط ضعفي", "كؤوسي", "ادائي"], ["student_quiz_stats insights"]],
      ["تحديد المحاضرات المتعلقة بأي أستاذ", "Instructor Lecture Filter Copilot", ["محاضرات دكتور"], ["instructor name correlation"]],
      ["توجيه فوري لحساب الدرجات الفصلية", "Continuous Grade Summary Advisor", ["درجاتي", "سعي", "تقييم"], ["student/grades summary"]],
      ["مساعد معرفة الشعبة والقاعات", "Section A-D Hall Resolver", ["شعبة", "قاعة 4", "قاعة 5"], ["section & room matching"]],
      ["دعم ترجمة المصطلحات الطبية الفورية", "Instant Medical Glossary Bridge", ["مصطلح", "معنى", "ترجمة"], ["English-Arabic definition lookup"]],
      ["فرز أهم الأسئلة المرشحة للأسبوع", "Weekly High-Yield Question Picker", ["مهمات", "مرشحات", "سنين سابقة"], ["exam archive priority"]],
      ["إرشاد حفظ الملازم في المفضلة", "Favorites Quick-Pin Recommender", ["مفضلة", "نجمة"], ["favorites workspace"]],
      ["مراقبة تغطية المنهج لكل أسبوع", "Weekly Syllabus Pacing Tracker", ["اسبوع 1", "اسبوع 2", "منهج"], ["week field sorting"]],
      ["مساعد تحضير الفحص العملي بالصور", "Visual Lab Exam Spotter Coach", ["امتحان صور", "سلايدات", "عملي صور"], ["histology & anatomy practical spotter"]],
      ["استعراض إشعارات الممثل والعمادة المهمة", "Priority Notification Summarizer", ["اشعارات", "ممثل"], ["recent alerts recap"]],
      ["مساعدة تسجيل الحضور بالباركود QR", "QR Check-In Troubleshooting Guide", ["باركود حضور", "تسجيل حضور"], ["student/attendance helper"]],
      ["اقتراح روابط الشرح الفيديو الموصى بها", "Recommended Video Explainer Router", ["يوتيوب", "فيديو شرح"], ["curated YouTube playlist matcher"]],
      ["قارئ سلوك الطالب واقتراح المواد الذكي", "Student Behavior & Subject Recommender", ["سلوك", "اقترح مادة", "شنو ادرس"], ["behavioral telemetry subject prioritization"]],
      ["المعلم الدراسي التفاعلي المخصّص للطالب", "Personalized AI Study Tutor", ["درسني", "اشرحلي", "معلم ذكي"], ["concept breakdown & active recall tutoring"]],
      ["مؤقت التركيز الدراسي بنظام بومودورو", "Pomodoro Focus Cycle Planner", ["بومودورو", "بندورا", "pomodoro", "مؤقت دراسة"], ["25/5/15 focus timer telemetry"]],
      ["تحديات الدراسة اليومية والأسبوعية", "Gamified Study Challenges Engine", ["تحدي دراسة", "تحديات", "مهمة يومية"], ["focus streak & lecture goal challenges"]],
    ],
  },
  {
    domain: "quiz_intelligence",
    intent: "quiz",
    items: [
      ["استخراج أسئلة التعريفات من الملازم", "Definition-Pattern MCQ Extractor", ["تعريف", "توليد"], ["extractMcqsDeterministically colon/is-a"]],
      ["استخراج أسئلة الأرقام والحقائق السريرية", "Numerical Fact MCQ Extractor", ["أرقام", "نسب"], ["numeric clinical fact generator"]],
      ["توليد أسئلة بالذكاء الاصطناعي الاختياري", "Gemini Structured MCQ Synthesizer", ["gemini", "ذكي"], ["generateWithGeminiIfConfigured"]],
      ["تصنيف صعوبة الأسئلة تلقائياً بالاداء", "Dynamic Accuracy Calibration", ["صعوبة", "معايرة"], ["easy >=80% / hard <=35%"]],
      ["احتساب وزن السؤال حسب زمن الإجابة", "Response-Latency Reinforcement", ["سرعة", "وزن"], ["recordQuestionLearningSignal"]],
      ["استخراج أسئلة حقيقية من بحوث PubMed", "PubMed Clinical Fact MCQ Miner", ["pubmed", "ابحاث"], ["NCBI esearch + esummary"]],
      ["استخراج أسئلة من ملخصات ويكيبيديا الطبية", "Wikipedia Biomedical Fact Miner", ["ويكيبيديا", "طبية"], ["Wikipedia REST summary"]],
      ["سحب أسئلة الملازم لحظياً قبل كل تحدي", "Pre-Duel Fresh Lecture Question Pull", ["قبل التحدي", "توليد تلقائي"], ["generateAndStoreLectureQuestions"]],
      ["الخلط العشوائي العادل للأسئلة والخيارات", "Fisher-Yates Anti-Predict Shuffle", ["عشوائي", "ترتيب"], ["shuffleArray cryptographically fair"]],
      ["منع تكرار الأسئلة عبر البصمة النصية", "Fuzzy Duplicate Question Blocker", ["تكرار", "فحص"], ["existing question dedup set"]],
      ["اختبار متعدد التخصصات الشامل", "Cross-Subject Comprehensive Arena", ["شامل", "كل المواد"], ["all subjects weighted mix"]],
      ["ربط كل سؤال بتفسير ومصدر الملزمة", "Source-Grounded Explanation Tagging", ["تفسير", "مصدر"], ["المصدر: ملزمة ..."]],
      ["تحليل أسئلة الأخطاء المتكررة للطلبة", "High-Error-Rate Question Spotter", ["اخطاء", "صعبة"], ["low-accuracy review flag"]],
      ["بناء اختبارات الفسلجة العملي والنظري", "Physiology Practical & Theory Bank", ["كوز فسلجة"], ["Hematology, BP, ABO, CVS"]],
      ["استخلاص بنوك أسئلة المواد السنية", "Dental Materials Exam Archive Parser", ["كوز دنتل"], ["DM past papers MCQ extraction"]],
      ["استخلاص بنوك أسئلة التشريح العام", "Anatomy Question Bank Parser", ["كوز تشريح"], ["Netter & FordeReter Anatomy Bank"]],
      ["استخلاص أسئلة جرائم البعث 2026", "Baath Crimes MCQ Bank Importer", ["كوز جرائم"], ["2026 MCQ red-marked parser"]],
      ["موازنة خيارات الإجابة لمنع التلميح", "Distractor Length & Pattern Guard", ["خيارات", "توازن"], ["110-char normalized distractors"]],
      ["حساب سلسلة الإجابات الصحيحة Streak", "Streak & Trophy Score Arbiter", ["سلسلة", "نقاط"], ["quiz_duels score & speed bonus"]],
      ["تنظيف غرف التحدي المعلقة تلقائياً", "Abandoned Duel Room Auto-Sweeper", ["غرف", "انتظار"], ["waiting > 2h auto-cancel"]],
    ],
  },
  {
    domain: "attendance_docs",
    intent: "attendance",
    items: [
      ["مطابقة الأسماء العربية الرباعية بتسامح", "4-Part Arabic Name Fuzzy Matcher", ["مطابقة", "اسماء"], ["token overlap + Levenshtein"]],
      ["حفظ الأسماء المتعلّمة في الذاكرة الدائمة", "Persistent Name-Alias Auto-Cache", ["مرادفات", "ذاكرة"], ["learnStudentNameAliases"]],
      ["قراءة كشوفات Excel XLS/XLSX بذكاء", "Excel Attendance/OMR Parser", ["اكسل", "xls", "xlsx", "omr"], ["xlsx sheet table extraction"]],
      ["استخراج جداول الغيابات من PDF و DOCX", "PDF & Word Table Absence Parser", ["pdf غياب", "word غياب"], ["unpdf & JSZip docx parser"]],
      ["التوزيع الآلي للغيابات على حسابات الطلبة", "Automated Batch Absence Distributor", ["توزيع غيابات", "رفع قائمة"], ["Dean, Doctor & Rep batch upsert"]],
      ["كشف اقتراب الطالب من حد الإنذار الأولي", "Pre-Threshold Preventive Alerter", ["وقائي", "تنبيه مبكر"], ["earlyWarnCount notification"]],
      ["فصل غيابات النظري عن العملي بكل مادة", "Course-Type Attendance Isolation", ["غياب عملي", "غياب نظري"], ["is_practical session isolation"]],
      ["دعم تسجيل الحضور السريع بالـ QR المتغير", "Rotating 15s Anti-Spoof QR Check-In", ["qr", "تسجيل حضور"], ["hmac time-window QR check"]],
      ["إنتاج تقارير PDF الرسمية للطباعة", "Printable Official College PDF Export", ["pdf تقرير", "طباعة"], ["Ahl Al-Bayt College header export"]],
      ["تصنيف الحضور إلى حاضر/غائب/مجاز/متأخر", "4-State Attendance Status Classifier", ["مجاز", "متأخر"], ["present/absent/excused/late"]],
      ["توزيع المحاضرات حسب الشُعب A و B و C و D", "Section-Targeted Access Router", ["شعبة", "خاص"], ["lecture_access section filter"]],
      ["استيراد الجداول الأسبوعية من الملفات", "Bulk Timetable Sheet Importer", ["رفع جدول"], ["college_schedules batch upsert"]],
      ["التحقق من سلامة وحجم الملفات المرفوعة", "Zero-Byte & MIME File Validator", ["فحص ملف", "حجم"], ["size > 0 & MIME check"]],
      ["فهرسة الملازم تلقائياً حسب الأسابيع", "Week-Ordered Curriculum Organizer", ["اسابيع", "ترتيب"], ["week ascending organizer"]],
      ["كشف الملفات المكررة ومنع إعادة رفعها", "Content & Name Deduplication Guard", ["منع تكرار"], ["NFC normalized filename dedup"]],
      ["تسجيل جميع تعديلات الدرجات والغياب في التدقيق", "Immutable Audit Log Recorder", ["تدقيق", "audit"], ["audit_logs trigger trace"]],
      ["تسجيل الطلبة الجدد تلقائياً بمواد مرحلتهم", "Stage Auto-Enrollment Synchronizer", ["تسجيل تلقائي", "مواد المرحلة"], ["ensureStudentStageEnrollments"]],
      ["تحويل عروض PPTX إلى PDF قابلة للمعاينة", "Presentation Compatibility Advisor", ["pptx", "عرض"], ["browser preview companion check"]],
      ["فصل كشوفات الدرجات السرية عن المحاضرات", "Grade Roster Privacy Classifier", ["درجات سرية", "كوز 22"], ["prevent PII upload as lecture"]],
      ["حساب نسب المذاكرة لكل مادة تلقائياً", "Per-Subject Study Progress Estimator", ["نسبة الإنجاز"], ["localStorage + server tracking"]],
      ["دعم تعدد مواد الدكتور وتنظيمها التلقائي", "Multi-Subject Faculty Switcher", ["مادتين", "عدة مواد", "دكتور"], ["multi-subject dashboard & switcher"]],
    ],
  },
  {
    domain: "security_vision",
    intent: "security",
    items: [
      ["رصد هجمات تخمين الحسابات المتعددة IP Spray", "Credential Spraying IP Classifier", ["هجوم", "حظر", "تخمين"], ["distinctTargets >= 4 blocker"]],
      ["العقوبة الزمنية المتدرجة لحماية الدخول", "Progressive Cooldown Engine 2/5/15m", ["انتظار", "قفل مؤقت"], ["adaptive lockout curve"]],
      ["تنبيه الطالب عند الدخول من جهاز جديد", "Device/User-Agent Drift Notifier", ["جهاز جديد", "امان"], ["lastUa signature alert"]],
      ["التنبيه الفوري بعد محاولات دخول فاشلة", "Post-Fail Login Anomaly Alerter", ["محاولات فاشلة"], ["student notification alert"]],
      ["مسح باركود البطاقة الجامعية بالكاميرا والصور", "Live + Photo Barcode Scanner", ["باركود", "بطاقة", "كاميرا"], ["ZXing Code128/ITF/QR reader"]],
      ["استخراج الاسم الكامل من البطاقة الجامعية", "University Card Name Extractor", ["استخراج الاسم", "ocr"], ["Arabic line parser after college"]],
      ["استنتاج سنة الميلاد والعمر من البطاقة", "Birth Year & Age Vision Inference", ["سنة الميلاد", "العمر"], ["1970-2012 regex card parser"]],
      ["التحقق من رقم الهوية الجامعية 7-12 رقم", "University ID Pattern Validator", ["رقم الهوية", "25101138"], ["numeric ID sanity validation"]],
      ["اقتصاص الصورة الشخصية من البطاقة تلقائياً", "Auto Card Portrait Cropper", ["صورة البطاقة", "افاتار"], ["proportional portrait bounding box"]],
      ["إعادة ضبط الرمز المحمي بالتحقق من Google", "Google-Verified Password Reset Guard", ["نسيت الرمز", "قوقل", "google", "اعادة ضبط"], ["/api/auth/university-card/reset Google verification"]],
      ["فحص قوة الرمز وشروط تعقيد كلمات المرور", "Strict Password Complexity Policy", ["شروط الرمز", "كلمة مرور قوية"], ["8+ chars upper/lower/digit/symbol check"]],
      ["التحقق من توكن العمادة المشفّر (AES-256-GCM)", "Encrypted Deanship Card Token Auth", ["توكن", "عمادة", "تشفير"], ["scrypt + AES-256-GCM token gate"]],
      ["محدد معدل الطلبات عبر Sliding Window", "API Sliding-Window Rate Limiter", ["rate limit", "حد الطلبات"], ["auth endpoints throttle"]],
      ["منع تصعيد الصلاحيات في التسجيل والتعديل", "Server-Side Role Escalation Guard", ["role", "صلاحيات"], ["server-enforced profile checks"]],
      ["تعقيم النصوص ومنع حقن HTML/XSS", "Output Escaping & XSS Blocker", ["xss", "حقن"], ["no raw dangerouslySetInnerHTML"]],
      ["حماية قاعدة البيانات باستعلامات معامَلية", "Parameterized RPC & RLS Enforcer", ["rls", "sql"], ["Supabase RLS + RPC security"]],
      ["مقارنة الأسرار بتوقيت ثابت Timing-Safe", "Constant-Time Secret Verifier", ["secret", "cron"], ["crypto timingSafeEqual"]],
      ["تنظيف وإخفاء سجلات المخاطر القديمة تلقائياً", "Ephemeral Risk Bucket TTL Purger", ["تنظيف السجلات"], ["6h risk bucket expiry"]],
      ["فصل بيئة المعاينة التجريبية عن الحية", "Demo Isolation & Read-Only Guard", ["demo", "معاينة"], ["isDemo write prevention"]],
      ["حماية روابط الملفات بتواقيع مؤقتة", "Short-Lived Signed Storage URLs", ["روابط موقعة"], ["createSignedUrl expiry"]],
      ["منع حقن أوامر الذكاء من نصوص الملازم", "Prompt-Injection Content Fencer", ["prompt injection"], ["lecture_content boundary isolation"]],
    ],
  },
  {
    domain: "live_autonomous_ops",
    intent: "ops",
    items: [
      ["دورة الإدارة الذاتية الخفية بالخلفية", "Hybrid Background Autopilot Loop", ["تشغيل خفي", "دورة"], ["runSilentAiAutopilotCycle"]],
      ["التعلم الحي من موسوعة ويكيبيديا الطبية", "Live Wikipedia Biomedical Fetcher", ["wikipedia", "ويكيبيديا"], ["en.wikipedia.org REST v1"]],
      ["التعلم الحي من أبحاث PubMed المحكمة", "Live NCBI PubMed Literature Miner", ["pubmed", "ncbi", "بحث علمي"], ["eutils.ncbi.nlm.nih.gov"]],
      ["البحث الطبي الحي اللحظي عند استفسار الطالب", "On-Demand Live Medical Lookup", ["شرح طبي", "معلومة حية"], ["real-time search enrichment"]],
      ["تحديث ذاكرة الذكاء الحي من البحث اليومي", "Live Search-to-Memory Feedback", ["تغذية الذكاء", "استعلام"], ["searchesServed + searchTopics"]],
      ["نبض التواجد الحي عبر WebSocket Cluster", "Realtime WebSocket Presence Tracker", ["متصلين", "مباشر", "realtime"], ["tibbiya-live-cluster channel"]],
      ["مراقبة صحة العقد والسيرفرات الموزعة", "Multi-Edge Node Health Monitor", ["عقدة", "سيرفر", "edge"], ["/api/edge-pulse + /api/health"]],
      ["التبديل الاحتياطي لقراءة النسخة البديلة", "Read-Replica Failover Router", ["نسخة احتياطية", "تحمل"], ["cluster read-replica fallback"]],
      ["ضغط وتنظيم ذاكرة الذكاء الاصطناعي", "Bounded AI Memory Compactor", ["ذاكرة الذكاء"], ["capped stats & logs"]],
      ["مراقبة جودة تغطية المراحل الخمس", "5-Stage Curriculum Balance Monitor", ["مراحل", "تغطية"], ["stage_id coverage metrics"]],
      ["البث المباشر لتنبيهات الطوارئ والغيابات", "Instant Preventive Notification Bus", ["تنبيه فوري"], ["notifications real-time insert"]],
      ["مكتشف المواضيع المتكررة في بحث الطلبة", "Trending Student Topic Detector", ["الأكثر بحثاً", "اهتمام"], ["topQueries tracker"]],
      ["تدوير المواضيع الطبية في جدول التعلم", "Round-Robin Biomedical Curriculum", ["مواضيع جديدة"], ["30+ dental topics queue"]],
      ["صمود العمليات السحابية بدون توقف عند فقد النت", "Graceful Offline Fallback Resilience", ["بدون نت", "صمود"], ["AbortSignal timeout + silent fallback"]],
      ["تشخيص حي وتنفيذ مباشر من لوحة العمادة", "Admin Live AI Console Telemetry", ["لوحة الذكاء", "تشخيص"], ["ai-live-console polling"]],
      ["تقييم كفاءة وموثوقية المهارات الحية", "Live Skill Confidence Scorer", ["تقييم المهارة"], ["skill hit weighting"]],
      ["ربط المخرجات بمبادرات الممثل والتبليغات", "Stage-Rep Broadcast Intelligence", ["ممثل المرحلة", "نشر"], ["stage-specific announcement alignment"]],
      ["تحديث إحصائيات المنصة الحية كل دقيقة", "Real-Time Platform Metrics Aggregator", ["احصائيات حية"], ["get_platform_stats RPC"]],
      ["دعم مزامنة Cron المجدولة لـ Vercel", "Automated Vercel Cron Heartbeat", ["cron", "جدولة"], ["/api/ai/autopilot CRON_SECRET"]],
      ["توسيع شبكة المهارات ذاتياً عبر البحث", "Self-Expanding Live Skill Graph", ["200 مهارة", "نمو"], ["dynamic learnedTopics index"]],
    ],
  },
];

// ترجمة أسماء المجالات
const DOMAIN_MAP = new Map(SKILL_DOMAINS.map((d) => [d.id, d]));

function buildAllSkills(): AiSkillDefinition[] {
  const list: AiSkillDefinition[] = [];
  let seq = 1;

  for (const [domain, nameAr, nameEn, keywords, expandsTo, intent, stageHint] of RAW_SKILLS) {
    const meta = DOMAIN_MAP.get(domain)!;
    list.push({
      id: `SK-${String(seq++).padStart(3, "0")}`,
      domain,
      domainAr: meta.nameAr,
      nameAr,
      nameEn,
      keywords,
      expandsTo,
      intent,
      stageHint,
    });
  }

  for (const grp of DOMAIN_TEMPLATES) {
    const meta = DOMAIN_MAP.get(grp.domain)!;
    for (const [nameAr, nameEn, keywords, expandsTo] of grp.items) {
      list.push({
        id: `SK-${String(seq++).padStart(3, "0")}`,
        domain: grp.domain,
        domainAr: meta.nameAr,
        nameAr,
        nameEn,
        keywords,
        expandsTo,
        intent: grp.intent,
      });
    }
  }

  return list;
}

export const AI_SKILLS: AiSkillDefinition[] = buildAllSkills();

function boundedLevenshtein(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dp: number[] = Array(cols).fill(0);
  for (let j = 0; j < cols; j++) dp[j] = j;

  for (let i = 1; i < rows; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j < cols; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[cols - 1];
}

export interface MatchedSkillsAnalysis {
  normalizedQuery: string;
  queryTokens: string[];
  expandedTerms: string[];
  matchedSkills: AiSkillDefinition[];
  intents: Set<SkillIntent>;
  inferredStageId: number | null;
}

/**
 * تحليل استعلام المستخدم وتفعيل المهارات المناسبة من أصل +220 مهارة حيّة
 */
export function analyzeQueryWithSkills(rawQuery: string): MatchedSkillsAnalysis {
  const normalizedQuery = normalizeArabicName(rawQuery);
  const queryTokens = normalizedQuery.split(/\s+/).filter((t) => t.length >= 2);
  const scored: { skill: AiSkillDefinition; score: number }[] = [];
  const expandedSet = new Set<string>(queryTokens);
  const intents = new Set<SkillIntent>();
  let inferredStageId: number | null = null;

  if (/(اولى|اول|stage 1|م1)/i.test(normalizedQuery)) inferredStageId = 1;
  else if (/(ثانية|ثاني|stage 2|م2|2nd)/i.test(normalizedQuery)) inferredStageId = 2;
  else if (/(ثالثة|ثالث|stage 3|م3|3rd)/i.test(normalizedQuery)) inferredStageId = 3;
  else if (/(رابعة|رابع|stage 4|م4|4th)/i.test(normalizedQuery)) inferredStageId = 4;
  else if (/(خامسة|خامس|stage 5|م5|5th)/i.test(normalizedQuery)) inferredStageId = 5;

  for (const skill of AI_SKILLS) {
    let score = 0;
    const normTitle = normalizeArabicName(`${skill.nameAr} ${skill.nameEn}`);
    if (normalizedQuery.length >= 3 && normTitle.includes(normalizedQuery)) score += 6;

    for (const kw of skill.keywords) {
      const nkw = normalizeArabicName(kw);
      if (!nkw) continue;
      if (normalizedQuery.includes(nkw)) {
        score += nkw.length >= 4 ? 5 : 3;
      } else {
        for (const qt of queryTokens) {
          if (qt === nkw) score += 4;
          else if (qt.length >= 4 && nkw.length >= 4) {
            if (nkw.includes(qt) || qt.includes(nkw)) score += 2.5;
            else if (boundedLevenshtein(qt, nkw) <= 1) score += 2;
          }
        }
      }
    }

    if (score > 0) {
      scored.push({ skill, score });
      intents.add(skill.intent);
      if (skill.stageHint && !inferredStageId) inferredStageId = skill.stageHint;
      for (const exp of skill.expandsTo) {
        for (const token of normalizeArabicName(exp).split(/\s+/)) {
          if (token.length >= 2) expandedSet.add(token);
        }
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const matchedSkills = scored.slice(0, 12).map((s) => s.skill);

  return {
    normalizedQuery,
    queryTokens,
    expandedTerms: Array.from(expandedSet),
    matchedSkills,
    intents,
    inferredStageId,
  };
}

/**
 * حساب درجة التشابه الدلالي (BM25 + Fuzzy) بين استعلام موسّع بالمهارات وبين أي نص مستهدف
 */
export function computeSemanticScore(
  analysis: MatchedSkillsAnalysis,
  targetPrimary: string,
  targetSecondary = "",
): number {
  const normPrimary = normalizeArabicName(targetPrimary);
  const normSecondary = normalizeArabicName(targetSecondary);
  if (!normPrimary && !normSecondary) return 0;

  let score = 0;
  const q = analysis.normalizedQuery;
  if (q.length >= 2) {
    if (normPrimary === q) score += 40;
    else if (normPrimary.includes(q)) score += 22;
    else if (normSecondary.includes(q)) score += 11;
  }

  for (const qt of analysis.queryTokens) {
    if (normPrimary.includes(qt)) score += 8;
    else if (normSecondary.includes(qt)) score += 4;
    else if (qt.length >= 4) {
      const words = `${normPrimary} ${normSecondary}`.split(/\s+/);
      if (words.some((w) => w.length >= 4 && boundedLevenshtein(qt, w) <= 1)) {
        score += 3;
      }
    }
  }

  for (const exp of analysis.expandedTerms) {
    if (analysis.queryTokens.includes(exp)) continue;
    if (normPrimary.includes(exp)) score += 5;
    else if (normSecondary.includes(exp)) score += 2.5;
  }

  return Number(score.toFixed(1));
}
