# 🦷 طبية — منصة كلية طب الأسنان / جامعة أهل البيت

> **مقدَّم من شركة FRD**

منصة تعليمية مجانية: المحاضرات (عامة وخاصة + وضع القراءة بدون نت)، الحضور الذكي بالـ QR والباركود، الدرجات، التحديات الذكية، وإشعارات الهاتف الفورية (`Web Push`).

## التقنيات
- **Next.js 15** (App Router, Server Actions) + **TypeScript**
- **Tailwind CSS v4** — واجهة عربية RTL بخط IBM Plex Sans Arabic
- **Supabase**: PostgreSQL + Auth (Google + البطاقة الجامعية) + Storage + RLS
- **Web Push (`web-push` + VAPID)** + **IndexedDB Offline Reader**

## التشغيل لأول مرة

### 1. إنشاء مشروع Supabase
1. أنشئ مشروعاً على https://supabase.com
2. افتح **SQL Editor** ونفّذ إما:
   - الملف المجمّع المحدّث بالكامل: `supabase/ALL_IN_ONE.sql`
   - أو جميع ملفات الترحيل في `supabase/migrations/` **بالترتيب الزمني الكامل** من `20261207000000_init.sql` حتى أحدث ملف `20261214000025_security_hardening_fixes.sql` (وتشمل الجداول الأساسية، الدوال والـ RPC، التحديات، ممثل المرحلة، التوكن المشفر للعمادة، اشتراكات Web Push، والتشديد الأمني).

### 2. تفعيل تسجيل الدخول بـ Google
1. في **Google Cloud Console** ← APIs & Services ← Credentials ← Create OAuth client ID (Web application).
2. أضف في *Authorized redirect URIs*:
   `https://<PROJECT-REF>.supabase.co/auth/v1/callback`
3. في Supabase ← **Authentication ← Sign In / Providers ← Google**: فعّله والصق Client ID و Client Secret.
4. في Supabase ← **Authentication ← URL Configuration**:
   - Site URL: `http://localhost:3000` (ولاحقاً دومين الموقع)
   - Redirect URLs: `http://localhost:3000/auth/callback`

### 3. متغيرات البيئة
انسخ `.env.example` إلى `.env.local` واملأ القيم من Supabase ← Project Settings ← API:
- `NEXT_PUBLIC_SUPABASE_URL` و`NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **`SUPABASE_SERVICE_ROLE_KEY`** (مطلوب للعمليات الإدارية الخادمية مثل البطاقة الجامعية، التوكن المشفر للعمادة، توزيع الغيابات، وإشعارات الهاتف الفورية — **يُحفظ على الخادم فقط**).
- مفاتيح VAPID (`NEXT_PUBLIC_VAPID_PUBLIC_KEY` و`VAPID_PRIVATE_KEY` و`VAPID_SUBJECT`) لتفعيل Web Push على الهاتف.

> عند تشغيل المشروع **بدون** تعبئة مفاتيح Supabase (أو مع بقاء `YOUR-PROJECT`) يعمل **وضع المعاينة التجريبي** تلقائياً عبر `/demo/student` و`/demo/teacher` و`/demo/admin`.

### 4. التشغيل
```bash
npm install
npm run dev
```
افتح http://localhost:3000

### 5. إعداد حساب العمادة المعزول (أول مرة فقط)
أنشئ مستخدماً في Supabase Auth (مثلاً `dean@office.tibbiya.app`) ثم نفّذ في SQL Editor:
```sql
update public.profiles
   set role = 'admin',
       academic_title = 'عميد الكلية',
       onboarded = true,
       full_name = 'عمادة كلية طب الأسنان'
 where email = 'dean@office.tibbiya.app';
```
ثم من `/admin/settings` يمكنك توليد **توكن العمادة المشفّر (`AES-256-GCM + scrypt`)** للدخول الآمن عبر تبويب البطاقة الجامعية.

## هيكل المشروع
```
src/
  app/
    page.tsx              الصفحة الرئيسية
    login/                تسجيل الدخول بـ Google والبطاقة الجامعية
    auth/callback/        استقبال Google
    onboarding/           إكمال الحساب (طالب / أستاذ)
    policy/               سياسة الاستخدام (+ accept للموافقة على التحديثات)
    pending/              أستاذ بانتظار موافقة العمادة
    dashboard/            موجّه حسب الدور
    student/              بوابة الطالب (+ /student/offline للملازم بدون نت)
    teacher/              بوابة الدكتور (محاضرات، حضور، درجات، بنك أسئلة)
    admin/                بوابة العمادة (الطلبة، المواد، التبليغات، الإعدادات)
    rep/                  لوحة ممثل المرحلة
  components/             الواجهة، الإشعارات الفورية، القراءة بدون نت، الهيكل
  lib/                    Supabase، الصلاحيات، التوكن المشفر، Web Push، Offline DB
supabase/
  migrations/             جميع ملفات الهجرة + RLS + التشديد الأمني
  ALL_IN_ONE.sql          النسخة المجمّعة المحدّثة بالكامل
```
