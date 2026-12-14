"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyStudentsOfPublishedGrades } from "@/lib/push-notifications";
import type { GradeCategory } from "@/lib/types";

async function assertTeacherSubject(subjectId: string) {
  const ctx = await requireUser("teacher");
  const { data } = await ctx.supabase
    .from("teacher_subjects")
    .select("subject_id")
    .eq("teacher_id", ctx.profile.id)
    .eq("subject_id", subjectId)
    .maybeSingle();

  if (!data) throw new Error("غير مصرح لك بإدارة هذه المادة");
  return ctx;
}

const gradeItemSchema = z.object({
  title: z.string().trim().min(2, "عنوان البند قصير").max(120),
  category: z.enum(["daily", "monthly", "practical", "midterm", "final"]),
  max_score: z.number().positive("الدرجة العظمى يجب أن تكون أكبر من صفر").max(1000),
  published: z.boolean(),
});

export async function createGradeItem(
  subjectId: string,
  input: { title: string; category: GradeCategory; max_score: number; published: boolean },
): Promise<{ error?: string }> {
  try {
    const parsed = gradeItemSchema.safeParse(input);
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "بيانات البند غير صالحة" };
    }
    const { supabase, profile } = await assertTeacherSubject(subjectId);

    const { error } = await supabase.from("grade_items").insert({
      subject_id: subjectId,
      title: parsed.data.title,
      category: parsed.data.category,
      max_score: parsed.data.max_score,
      published: parsed.data.published,
      created_by: profile.id,
    });

    if (error) return { error: error.message };

    revalidatePath(`/teacher/subjects/${subjectId}/grades`);
    revalidatePath(`/student/subjects/${subjectId}`);
    revalidatePath(`/student/grades`);
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر إضافة البند" };
  }
}

export async function toggleGradeItemPublished(
  subjectId: string,
  itemId: string,
  published: boolean,
) {
  const { supabase } = await assertTeacherSubject(subjectId);
  const { data: item } = await supabase
    .from("grade_items")
    .update({ published })
    .eq("id", itemId)
    .eq("subject_id", subjectId)
    .select("title, max_score")
    .maybeSingle();

  if (published && item) {
    const admin = createAdminClient();
    if (admin) {
      const { data: savedGrades } = await admin
        .from("grades")
        .select("student_id, score")
        .eq("grade_item_id", itemId)
        .not("score", "is", null);

      if (savedGrades && savedGrades.length > 0) {
        await notifyStudentsOfPublishedGrades(admin, {
          subjectId,
          itemTitle: item.title,
          maxScore: Number(item.max_score),
          entries: savedGrades.map((g) => ({
            studentId: g.student_id as string,
            score: Number(g.score),
          })),
        });
      }
    }
  }

  revalidatePath(`/teacher/subjects/${subjectId}/grades`);
  revalidatePath(`/student/subjects/${subjectId}`);
  revalidatePath(`/student/grades`);
}

export async function deleteGradeItem(subjectId: string, itemId: string) {
  const { supabase } = await assertTeacherSubject(subjectId);
  await supabase.from("grade_items").delete().eq("id", itemId).eq("subject_id", subjectId);
  revalidatePath(`/teacher/subjects/${subjectId}/grades`);
  revalidatePath(`/student/subjects/${subjectId}`);
  revalidatePath(`/student/grades`);
}

const bulkSchema = z.array(
  z.object({
    grade_item_id: z.uuid(),
    student_id: z.uuid(),
    score: z.number().min(0).max(1000).nullable(),
  }),
);

export async function saveGradesBulk(
  subjectId: string,
  entries: { grade_item_id: string; student_id: string; score: number | null }[],
): Promise<{ error?: string }> {
  try {
    const parsed = bulkSchema.safeParse(entries);
    if (!parsed.success) return { error: "بعض الدرجات المدخلة غير صالحة" };

    const { supabase, profile } = await assertTeacherSubject(subjectId);
    if (parsed.data.length === 0) return {};

    const { data: items } = await supabase
      .from("grade_items")
      .select("id, title, max_score, published")
      .eq("subject_id", subjectId);

    const itemById = new Map((items ?? []).map((it) => [it.id, it]));

    for (const row of parsed.data) {
      const item = itemById.get(row.grade_item_id);
      if (!item) return { error: "بند تقييم غير صالح" };
      const max = Number(item.max_score);
      if (row.score !== null && row.score > max) {
        return { error: `درجة تتجاوز الحد الأعلى (${max})` };
      }
    }

    const now = new Date().toISOString();
    const rows = parsed.data.map((r) => ({
      grade_item_id: r.grade_item_id,
      student_id: r.student_id,
      score: r.score,
      updated_by: profile.id,
      updated_at: now,
    }));

    const { error } = await supabase
      .from("grades")
      .upsert(rows, { onConflict: "grade_item_id,student_id" });

    if (error) return { error: error.message };

    const admin = createAdminClient();
    if (admin) {
      const byItem = new Map<string, { studentId: string; score: number | null }[]>();
      for (const r of parsed.data) {
        const meta = itemById.get(r.grade_item_id);
        if (!meta?.published || r.score === null) continue;
        const arr = byItem.get(r.grade_item_id) ?? [];
        arr.push({ studentId: r.student_id, score: r.score });
        byItem.set(r.grade_item_id, arr);
      }
      for (const [itemId, entriesList] of byItem.entries()) {
        const meta = itemById.get(itemId);
        if (meta && entriesList.length > 0) {
          await notifyStudentsOfPublishedGrades(admin, {
            subjectId,
            itemTitle: meta.title,
            maxScore: Number(meta.max_score),
            entries: entriesList,
          });
        }
      }
    }

    revalidatePath(`/teacher/subjects/${subjectId}/grades`);
    revalidatePath(`/student/subjects/${subjectId}`);
    revalidatePath(`/student/grades`);
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "تعذر حفظ الدرجات" };
  }
}
