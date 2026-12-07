"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";

const thresholdsSchema = z
  .object({
    first_warning: z.coerce.number().int().min(1).max(30),
    final_warning: z.coerce.number().int().min(2).max(50),
  })
  .refine((d) => d.final_warning > d.first_warning, {
    message: "الإنذار النهائي يجب أن يكون أكبر من الإنذار الأولي",
  });

export async function updateAbsenceThresholds(formData: FormData) {
  const { supabase } = await requireUser("admin");
  const parsed = thresholdsSchema.safeParse({
    first_warning: formData.get("first_warning"),
    final_warning: formData.get("final_warning"),
  });
  if (!parsed.success) return;

  await supabase.from("app_settings").upsert(
    {
      key: "absence_thresholds",
      value: {
        first_warning: parsed.data.first_warning,
        final_warning: parsed.data.final_warning,
      },
    },
    { onConflict: "key" },
  );

  revalidatePath("/admin/settings");
  revalidatePath("/student");
  revalidatePath("/student/absences");
}
