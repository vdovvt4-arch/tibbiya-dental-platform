# 🦷 طبية — منصة كلية طب الأسنان / جامعة أهل البيت

> **مقدَّم من شركة FRD**

منصة تعليمية مجانية: المحاضرات (عامة وخاصة)، الحضور والغياب، والدرجات.

## التقنيات
- **Next.js 15** (App Router, Server Actions) + **TypeScript**
- **Tailwind CSS v4** — واجهة عربية RTL بخط IBM Plex Sans Arabic
- **Supabase**: PostgreSQL + Auth (Google) + Storage + RLS

## التشغيل لأول مرة

### 1. إنشاء مشروع Supabase
1. أنشئ مشروعاً على https://supabase.com
2. افتح **SQL Editor** ونفّذ ملفات قاعدة البيانات بالترتيب:
   - `supabase/migrations/20261207000000_init.sql`
   - `supabase/migrations/20261207000001_features_rpc.sql`
   - `supabase/migrations/20261207000002_phone_auth.sql`
   - `supabase/migrations/20261207000003_user_settings.sql`

### 2. تفعيل تسجيل الدخول بـ Google
1. في **Google Cloud Console** ← APIs & Services ← Credentials ← Create OAuth client ID (Web application).
2. أضف في *Authorized redirect URIs*:
   `https://<PROJECT-REF>.supabase.co/auth/v1/callback`
3. في Supabase ← **Authentication ← Sign In / Providers ← Google**: فعّله والصق Client ID و Client Secret.
4. في Supabase ← **Authentication ← URL Configuration**:
   - Site URL: `http://localhost:3000` (ولاحقاً دومين الموقع)
   - Redirect URLs: `http://localhost:3000/auth/callback`

### 3. متغيرات البيئة
انسخ `.env.example` إلى `.env.local` واملأ القيم من Supabase ← Project Settings ← API.

### 4. التشغيل
```bash
npm install
npm run dev
```
افتح http://localhost:3000

### 5. إنشاء حساب العمادة (أول مرة فقط)
سجّل الدخول بحساب Google الخاص بالعمادة، ثم نفّذ في SQL Editor:
```sql
update public.profiles
   set role = 'admin', onboarded = true, full_name = 'عمادة كلية طب الأسنان'
 where email = 'dean-email@gmail.com';
```

## هيكل المشروع
```
src/
  app/
    page.tsx              الصفحة الرئيسية
    login/                تسجيل الدخول بـ Google
    auth/callback/        استقبال Google
    onboarding/           إكمال الحساب (طالب / أستاذ)
    policy/               سياسة الاستخدام (+ accept للموافقة على التحديثات)
    pending/              أستاذ بانتظار موافقة العمادة
    dashboard/            موجّه حسب الدور
    student/ teacher/ admin/
  components/             الواجهة، الشعار، الهيكل
  lib/                    Supabase، الصلاحيات، السياسة، الإعدادات
supabase/migrations/      قاعدة البيانات + RLS + البيانات الأولية
```

## مسار الصلاحيات
دخول ← إكمال الحساب ← الموافقة على السياسة ← (الأستاذ: موافقة العمادة) ← اللوحة

## الغياب
إنذار أولي عند **3** غيابات، وإنذار نهائي عند **6** غيابات في المادة (جدول `app_settings`).
