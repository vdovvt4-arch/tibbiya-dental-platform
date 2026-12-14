"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  Camera,
  Check,
  Eye,
  EyeOff,
  FileText,
  Globe,
  KeyRound,
  LogOut,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
  Trash2,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { setAppTheme } from "@/components/theme-toggle";
import { academicTitles, sections as allSections } from "@/lib/site";
import { validateStrongPassword } from "@/lib/password-policy";
import { PasswordStrengthMeter } from "@/components/password-strength-meter";
import { cn } from "@/lib/utils";
import type { NotificationPrefs, Profile, Stage, UserRole } from "@/lib/types";
import type { Lang } from "@/lib/i18n";
import { updateAvatarUrl, updateGoogleRecoveryEmail, updateProfileSettings } from "./actions";
import { setLanguage } from "./lang-actions";
import { PushToggle } from "@/components/push-toggle";

export function SettingsClient({
  profile,
  authEmail,
  googleRecoveryEmail,
  isRecoveryMode = false,
  requirePhone = false,
  stages,
  isDemo,
  lang,
}: {
  profile: Profile & { role: UserRole };
  authEmail: string | null;
  googleRecoveryEmail?: string | null;
  isRecoveryMode?: boolean;
  requirePhone?: boolean;
  stages: Stage[];
  isDemo: boolean;
  lang: Lang;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const isPhoneAuth = (authEmail ?? "").endsWith("@phone.tibbiya.app");
  const isCardAuth = (authEmail ?? "").endsWith("@card.tibbiya.app");
  const displayEmail = isPhoneAuth || isCardAuth ? null : authEmail ?? profile.email;
  const [recoveryMail, setRecoveryMail] = useState(googleRecoveryEmail ?? displayEmail ?? "");
  const [recoveryMsg, setRecoveryMsg] = useState<string | null>(null);

  // حقول الملف الشخصي
  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [academicTitle, setAcademicTitle] = useState(profile.academic_title ?? "");
  const [stageId, setStageId] = useState<number>(profile.stage_id ?? 1);
  const [section, setSection] = useState(profile.section ?? "A");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatar_url);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const defaultPrefs: NotificationPrefs = {
    announcements: profile.notification_prefs?.announcements ?? true,
    grades: profile.notification_prefs?.grades ?? true,
    attendance: profile.notification_prefs?.attendance ?? true,
  };
  const [prefs, setPrefs] = useState<NotificationPrefs>(defaultPrefs);

  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // حقول رمز المرور
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // المظهر
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const sync = () => setDark(document.documentElement.classList.contains("dark"));
    sync();
    window.addEventListener("tibbiya-theme-change", sync);
    return () => window.removeEventListener("tibbiya-theme-change", sync);
  }, []);

  async function handleAvatarUpload(file: File | undefined) {
    if (!file) return;
    if (isDemo) {
      setProfileMsg({ ok: true, text: "معاينة تجريبية: سيتم حفظ الصورة عند الدخول بحساب فعلي." });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setProfileMsg({ ok: false, text: "حجم الصورة يجب ألا يتجاوز 5MB" });
      return;
    }

    setUploadingAvatar(true);
    setProfileMsg(null);
    try {
      const ext = (file.name.split(".").pop() ?? "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
      const path = `${profile.id}/${crypto.randomUUID()}.${ext}`;
      const supabase = createClient();
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, {
        cacheControl: "3600",
        upsert: true,
      });
      if (upErr) throw new Error(upErr.message);

      const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
      const res = await updateAvatarUrl(pub.publicUrl);
      if (res.error) throw new Error(res.error);

      setAvatarUrl(pub.publicUrl);
      setProfileMsg({ ok: true, text: "تم تحديث صورتك الشخصية بنجاح ✓" });
      router.refresh();
    } catch (e) {
      setProfileMsg({ ok: false, text: e instanceof Error ? e.message : "فشل رفع الصورة" });
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleRemoveAvatar() {
    if (isDemo) return;
    setUploadingAvatar(true);
    const res = await updateAvatarUrl(null);
    setUploadingAvatar(false);
    if (!res.error) {
      setAvatarUrl(null);
      setProfileMsg({ ok: true, text: "تمت إزالة الصورة الشخصية" });
      router.refresh();
    }
  }

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg(null);

    startTransition(async () => {
      const res = await updateProfileSettings({
        full_name: fullName,
        phone,
        academic_title: academicTitle || undefined,
        section: profile.role === "student" ? section : undefined,
        stage_id: profile.role === "student" ? stageId : null,
        bio: bio || undefined,
        notification_prefs: prefs,
      });

      if (res.error) {
        setProfileMsg({ ok: false, text: res.error });
      } else {
        setProfileMsg({ ok: true, text: "تم حفظ معلومات الحساب والإعدادات بنجاح ✓" });
        router.refresh();
      }
    });
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);

    const pwCheck = validateStrongPassword(newPassword, {
      universityId: profile.university_id,
      fullName: profile.full_name,
      email: displayEmail,
    });
    if (!pwCheck.valid) {
      setPwMsg({ ok: false, text: pwCheck.firstError ?? "رمز المرور لا يستوفي شروط الحماية" });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwMsg({ ok: false, text: "رمز المرور الجديد وتأكيده غير متطابقين" });
      return;
    }
    if (isDemo) {
      setPwMsg({ ok: true, text: "معاينة تجريبية: يعمل تغيير رمز المرور مع الحسابات الحقيقية." });
      return;
    }

    setPwLoading(true);
    const supabase = createClient();

    // إذا كان حساب هاتف وأدخل كلمة المرور الحالية، نتحقق منها أولاً
    if (isPhoneAuth && authEmail) {
      if (!currentPassword) {
        setPwLoading(false);
        setPwMsg({ ok: false, text: "يرجى إدخال رمز المرور الحالي للتحقق" });
        return;
      }
      const { error: checkErr } = await supabase.auth.signInWithPassword({
        email: authEmail,
        password: currentPassword,
      });
      if (checkErr) {
        setPwLoading(false);
        setPwMsg({ ok: false, text: "رمز المرور الحالي غير صحيح" });
        return;
      }
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPwLoading(false);

    if (error) {
      setPwMsg({ ok: false, text: "تعذر تحديث رمز المرور: " + error.message });
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPwMsg({ ok: true, text: "تم تحديث رمز المرور بنجاح ✓" });
  }

  async function handleSignOutOtherDevices() {
    if (isDemo) return;
    const supabase = createClient();
    const { error } = await supabase.auth.signOut({ scope: "others" });
    if (error) {
      setPwMsg({ ok: false, text: error.message });
    } else {
      setPwMsg({ ok: true, text: "تم تسجيل الخروج من جميع الأجهزة الأخرى بنجاح ✓" });
    }
  }

  const initials = (fullName || profile.full_name || "؟").trim().charAt(0);
  const roleName = profile.role === "student" ? "طالب" : profile.role === "teacher" ? "أستاذ" : "عمادة الكلية";

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      {/* 1. بطاقة الملف الشخصي وتعديل الاسم والهاتف */}
      <Card className="space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <User className="size-5 text-brand-600" />
            <h2 className="text-lg font-bold text-slate-900">المعلومات الشخصية ورقم الهاتف</h2>
          </div>
          <Badge tone="brand">{roleName}</Badge>
        </div>

        {/* الصورة الشخصية */}
        <div className="flex flex-wrap items-center gap-5">
          {avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt=""
              className="size-20 rounded-full object-cover ring-4 ring-brand-100"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="grid size-20 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-800 text-2xl font-bold text-white ring-4 ring-brand-100">
              {initials}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl bg-brand-50 px-3.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-100">
                <Camera className="size-4" />
                {uploadingAvatar ? "جارٍ الرفع..." : "تغيير الصورة"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  disabled={uploadingAvatar}
                  onChange={(e) => {
                    handleAvatarUpload(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              {avatarUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  disabled={uploadingAvatar}
                  onClick={handleRemoveAvatar}
                >
                  <Trash2 className="size-3.5" /> حذف
                </Button>
              )}
            </div>
            <p className="text-xs text-slate-400">PNG أو JPG أو WebP بحد أقصى 5MB</p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-5">
          {profile.role === "student" && !phone.trim() && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-bold leading-6 text-amber-900">
              ⚠️ خطوة مطلوبة لتوثيق حساب الطالب: يرجى إضافة رقم هاتفك الشخصي (مثال: <code className="font-mono" dir="ltr">07701234567</code>) ثم الضغط على «حفظ التغييرات».
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="full_name">الاسم الكامل</label>
              <input
                id="full_name"
                required
                minLength={3}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input"
              />
            </div>

            <div>
              <label className="label" htmlFor="phone">
                رقم الهاتف {profile.role === "student" && <span className="text-rose-600">(مطلوب للطلبة)</span>}
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute top-3 right-3.5 size-4 text-slate-400" />
                <input
                  id="phone"
                  type="tel"
                  dir="ltr"
                  required={profile.role === "student"}
                  autoFocus={requirePhone}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0770 000 0000"
                  className={cn(
                    "input pr-11 text-right",
                    profile.role === "student" && !phone.trim() && "border-amber-400 ring-2 ring-amber-200",
                  )}
                />
              </div>
              {isPhoneAuth && (
                <p className="mt-1 text-[11px] text-slate-400">
                  تعديل رقمك هنا يحدّث رقم تسجيل الدخول الخاص بك تلقائياً.
                </p>
              )}
            </div>
          </div>

          {displayEmail && (
            <div>
              <label className="label">البريد الإلكتروني المرتبط</label>
              <input dir="ltr" disabled value={displayEmail} className="input opacity-70 text-right" />
            </div>
          )}

          {profile.role === "student" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="stage_id">المرحلة الدراسية</label>
                <select
                  id="stage_id"
                  value={stageId}
                  onChange={(e) => setStageId(Number(e.target.value))}
                  className="input"
                >
                  {stages.map((st) => (
                    <option key={st.id} value={st.id}>{st.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="section">المجموعة / الشعبة</label>
                <select
                  id="section"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="input"
                >
                  {allSections.map((sec) => (
                    <option key={sec} value={sec}>مجموعة / شعبة {sec}</option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div>
              <label className="label" htmlFor="academic_title">اللقب العلمي / الصفة</label>
              <select
                id="academic_title"
                value={academicTitle}
                onChange={(e) => setAcademicTitle(e.target.value)}
                className="input max-w-xs"
              >
                <option value="">— بدون لقب —</option>
                {academicTitles.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="label" htmlFor="bio">نبذة مختصرة (اختياري)</label>
            <textarea
              id="bio"
              rows={2}
              maxLength={300}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="مثال: طالب طب أسنان مهتم بجراحة الفم وزراعة الأسنان..."
              className="input"
            />
          </div>

          {/* تفضيلات الإشعارات */}
          <div className="space-y-3 border-t border-slate-100 pt-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Bell className="size-4 text-brand-600" />
              تفضيلات الإشعارات
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {(
                [
                  ["announcements", "تبليغات الكلية والمواد"],
                  ["grades", "نشر الدرجات والتقييمات"],
                  ["attendance", "تنبيهات الحضور والغياب"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 p-3 text-xs font-medium text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={prefs[key]}
                    onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
                    className="size-4 accent-brand-600"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            <PushToggle variant="card" isDemo={isDemo} />
          </div>

          {profileMsg && (
            <p
              className={cn(
                "rounded-xl px-4 py-3 text-sm font-medium",
                profileMsg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700",
              )}
            >
              {profileMsg.text}
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={isPending}>
              <Check className="size-4" />
              {isPending ? "جارٍ الحفظ..." : "حفظ التغييرات"}
            </Button>
          </div>
        </form>
      </Card>

      {/* 2. اللغة والمظهر (العربية / English + الوضع الليلي) */}
      <Card className="space-y-6">
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <Globe className="size-5 text-brand-600" />
            <h2 className="text-lg font-bold text-slate-900">
              {lang === "en" ? "Language (العربية / English)" : "لغة المنصة (العربية / English)"}
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                { code: "ar" as const, title: "العربية (RTL)", desc: "الواجهة العربية الكاملة من اليمين لليسار" },
                { code: "en" as const, title: "English (LTR)", desc: "Switch interface navigation & layout to English" },
              ]
            ).map((opt) => (
              <button
                key={opt.code}
                type="button"
                disabled={isPending}
                onClick={() => {
                  startTransition(async () => {
                    await setLanguage(opt.code);
                    document.documentElement.lang = opt.code;
                    document.documentElement.dir = opt.code === "en" ? "ltr" : "rtl";
                    router.refresh();
                  });
                }}
                className={cn(
                  "flex cursor-pointer items-center justify-between rounded-2xl border-2 p-4 text-right transition",
                  lang === opt.code ? "border-brand-600 bg-brand-50" : "border-slate-200 hover:border-brand-300",
                )}
              >
                <div className={lang === "en" ? "text-left" : "text-right"}>
                  <p className="font-bold text-slate-900">{opt.title}</p>
                  <p className="text-xs text-slate-500">{opt.desc}</p>
                </div>
                {lang === opt.code && <Check className="size-5 shrink-0 text-brand-600" />}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2.5 border-t border-b border-slate-100 py-4">
          {dark ? <Moon className="size-5 text-brand-500" /> : <Sun className="size-5 text-amber-500" />}
          <h2 className="text-lg font-bold text-slate-900">
            {lang === "en" ? "Theme (Light / Dark Mode)" : "مظهر المنصة (الوضع النهاري / الليلي)"}
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setAppTheme("light")}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-4 text-right transition",
              !dark ? "border-brand-600 bg-brand-50" : "border-slate-200 hover:border-brand-300",
            )}
          >
            <Sun className="size-6 text-amber-500" />
            <div>
              <p className="font-bold text-slate-900">الوضع النهاري (فاتح)</p>
              <p className="text-xs text-slate-500">خلفية بيضاء وزرقاء مريحة للإضاءة العالية</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setAppTheme("dark")}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-4 text-right transition",
              dark ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:border-brand-300",
            )}
          >
            <Moon className="size-6 text-brand-500" />
            <div>
              <p className="font-bold text-slate-900">الوضع الليلي (داكن)</p>
              <p className="text-xs text-slate-500">كحلي طبي داكن مريح للعين أثناء الدراسة ليلاً</p>
            </div>
          </button>
        </div>
      </Card>

      {/* 3. الأمان وتعديل رمز المرور */}
      <Card id="security" className="space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="size-5 text-brand-600" />
            <h2 className="text-lg font-bold text-slate-900">الأمان وتعديل رمز المرور</h2>
          </div>
          <Badge tone="green">
            <ShieldCheck className="size-3.5" /> محمي بشروط قوية + Google
          </Badge>
        </div>

        {isRecoveryMode && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-800">
            ✓ تم التحقق من هويتك عبر Google بنجاح! يمكنك الآن تعيين رمز مرور جديد قوي لحسابك.
          </div>
        )}

        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
          <p className="text-xs font-bold text-slate-700">بريد Google المرتبط لحماية واستعادة الرمز:</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              type="email"
              dir="ltr"
              value={recoveryMail}
              onChange={(e) => setRecoveryMail(e.target.value)}
              placeholder="name@gmail.com"
              className="input flex-1 text-right text-xs"
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={async () => {
                setRecoveryMsg(null);
                const r = await updateGoogleRecoveryEmail(recoveryMail);
                setRecoveryMsg(r.error ?? "تم ربط بريد Google لاستعادة الرمز بنجاح ✓");
              }}
            >
              ربط بريد Google
            </Button>
          </div>
          {recoveryMsg && <p className="mt-1.5 text-[11px] font-semibold text-brand-700">{recoveryMsg}</p>}
        </div>

        <p className="text-xs leading-6 text-slate-500">
          {isPhoneAuth || isCardAuth
            ? "لحماية حسابك، يجب أن يحتوي الرمز على 8+ أحرف تتضمن أحرفاً كبيرة وصغيرة ورقماً ورمزاً خاصاً (!@#$)."
            : "يمكنك تعيين أو تعديل رمز مرور قوي لحسابك بالإضافة إلى الدخول المباشر بـ Google."}
        </p>

        <form onSubmit={handleChangePassword} className="space-y-4">
          {isPhoneAuth && (
            <div>
              <label className="label" htmlFor="curr_pw">رمز المرور الحالي</label>
              <input
                id="curr_pw"
                type={showPw ? "text" : "password"}
                dir="ltr"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="أدخل رمز المرور الحالي"
                className="input text-right"
              />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="new_pw">رمز المرور الجديد</label>
              <div className="relative">
                <input
                  id="new_pw"
                  type={showPw ? "text" : "password"}
                  dir="ltr"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="8+ أحرف، A-a، رقم ورمز"
                  className="input pl-10 text-right"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute top-2.5 left-3 cursor-pointer text-slate-400 hover:text-slate-600"
                  aria-label="إظهار أو إخفاء الرمز"
                >
                  {showPw ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
                </button>
              </div>
              <PasswordStrengthMeter
                password={newPassword}
                universityId={profile.university_id}
                email={displayEmail}
                fullName={profile.full_name}
              />
            </div>

            <div>
              <label className="label" htmlFor="conf_pw">تأكيد رمز المرور الجديد</label>
              <input
                id="conf_pw"
                type={showPw ? "text" : "password"}
                dir="ltr"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="أعد كتابة رمز المرور الجديد"
                className="input text-right"
              />
            </div>
          </div>

          {pwMsg && (
            <p
              className={cn(
                "rounded-xl px-4 py-3 text-sm font-medium",
                pwMsg.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700",
              )}
            >
              {pwMsg.text}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button type="button" variant="white" size="sm" onClick={handleSignOutOtherDevices}>
              <LogOut className="size-4" />
              الخروج من الأجهزة الأخرى
            </Button>

            <Button type="submit" disabled={pwLoading}>
              <KeyRound className="size-4" />
              {pwLoading ? "جارٍ التحديث..." : "تحديث رمز المرور"}
            </Button>
          </div>
        </form>
      </Card>

      {/* 4. السياسة ومعلومات الحساب */}
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <FileText className="size-5 text-brand-600" />
          <div>
            <p className="text-sm font-bold text-slate-900">سياسة الاستخدام والخصوصية</p>
            <p className="text-xs text-slate-500">
              تاريخ انضمامك للمنصة: {new Date(profile.created_at).toLocaleDateString("ar-IQ")}
            </p>
          </div>
        </div>
        <Link href="/policy" className="text-sm font-semibold text-brand-600 hover:underline">
          مراجعة السياسة ←
        </Link>
      </Card>
    </div>
  );
}
