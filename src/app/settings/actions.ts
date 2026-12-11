"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

function normalizePhone(raw: string | undefined | null): string | null {
  const clean = (raw ?? "").replace(/[\s\-()]/g, "").trim();
  if (!clean) return null;
  if (clean.startsWith("+")) return clean;
  if (clean.startsWith("00")) return "+" + clean.slice(2);
  if (clean.startsWith("07")) return "+964" + clean.slice(1);
  if (clean.startsWith("7") && clean.length === 10) return "+964" + clean;
  return clean;
}

const profileSchema = z.object({
  full_name: z.string().trim().min(3, "الاسم الكامل يجب ألا يقل عن 3 أحرف").max(80),
  phone: z.string().trim().max(25).optional(),
  academic_title: z.string().trim().max(40).optional(),
  section: z.string().trim().max(10).optional(),
  stage_id: z.number().int().min(1).max(5).nullable().optional(),
  bio: z.string().trim().max(300).optional(),
  notification_prefs: z.object({
    announcements: z.boolean(),
    grades: z.boolean(),
    attendance: z.boolean(),
  }),
});

export async function updateProfileSettings(
  input: z.infer<typeof profileSchema>,
): Promise<{ error?: string }> {
  try {
    const parsed = profileSchema.safeParse(input);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "تحقق من البيانات المدخلة" };
    }

    const { supabase, profile, isDemo } = await requireUser();
    if (isDemo) return {};

    const normalizedPhone = normalizePhone(parsed.data.phone);
    if (profile.role === "student" && !normalizedPhone) {
      return { error: "رقم الهاتف مطلوب للطلبة لتوثيق الحساب والتواصل — يرجى إدخاله قبل الحفظ." };
    }
    if (normalizedPhone && !/^\+?\d{10,15}$/.test(normalizedPhone)) {
      return { error: "صيغة رقم الهاتف غير صحيحة (مثال: 07701234567)" };
    }

    const { error } = await supabase.rpc("update_my_profile", {
      p_full_name: parsed.data.full_name,
      p_phone: normalizedPhone,
      p_academic_title: parsed.data.academic_title || null,
      p_section: parsed.data.section || null,
      p_stage_id: parsed.data.stage_id ?? null,
      p_bio: parsed.data.bio || null,
      p_notification_prefs: parsed.data.notification_prefs,
    });

    if (error) return { error: error.message };

    revalidatePath("/settings");
    revalidatePath("/", "layout");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر حفظ الإعدادات" };
  }
}

export async function updateAvatarUrl(avatarUrl: string | null): Promise<{ error?: string }> {
  try {
    const { supabase, profile, isDemo } = await requireUser();
    if (isDemo) return {};

    const { error } = await supabase
      .from("profiles")
      .update({ avatar_url: avatarUrl })
      .eq("id", profile.id);

    if (error) return { error: error.message };

    revalidatePath("/settings");
    revalidatePath("/", "layout");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر تحديث الصورة الشخصية" };
  }
}

export async function updateGoogleRecoveryEmail(email: string): Promise<{ error?: string }> {
  try {
    const clean = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) || clean.endsWith("@card.tibbiya.app") || clean.endsWith("@phone.tibbiya.app")) {
      return { error: "أدخل بريد Google صحيحاً (مثال: name@gmail.com)" };
    }

    const { user, isDemo } = await requireUser();
    if (isDemo) return {};

    const admin = createAdminClient();
    if (!admin) return { error: "الخدمة غير متوفرة حالياً" };

    const existingMeta = "user_metadata" in user && user.user_metadata ? user.user_metadata : {};
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...existingMeta,
        google_recovery_email: clean,
      },
    });
    if (error) return { error: error.message };

    revalidatePath("/settings");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر حفظ بريد الاستعادة" };
  }
}
