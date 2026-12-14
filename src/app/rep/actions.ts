"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createAdminClient, uploadAnnouncementImage } from "@/lib/supabase/admin";
import { sendPushToUsers } from "@/lib/push-notifications";
import { distributeAbsenceList, type AbsenceDistributionReport } from "@/lib/smart-absence-parser";

async function requireStageRep() {
  const ctx = await requireUser("student");
  if (!ctx.profile.is_stage_rep || !ctx.profile.stage_id) {
    throw new Error("هذه الصلاحية مخصصة لممثلي المراحل المعتمدين من العمادة فقط");
  }
  return ctx;
}

export async function repCreateAnnouncement(
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  try {
    const { profile, isDemo } = await requireStageRep();
    if (isDemo) return { ok: true };

    const title = String(formData.get("title") ?? "").trim();
    const body = String(formData.get("body") ?? "").trim();
    if (title.length < 2 || body.length < 3) {
      return { error: "يرجى كتابة عنوان ونص التبليغ" };
    }

    const admin = createAdminClient();
    if (!admin) return { error: "تعذر الاتصال بالخادم" };

    const imageFile = formData.get("image") as File | null;
    const imageUrl = await uploadAnnouncementImage(imageFile, "rep");

    const { error } = await admin.from("announcements").insert({
      author_id: profile.id,
      subject_id: null,
      stage_id: profile.stage_id,
      title,
      body,
      image_url: imageUrl,
    });
    if (error) return { error: error.message };

    // إشعار جميع طلبة المرحلة
    const { data: stageStudents } = await admin
      .from("profiles")
      .select("id")
      .eq("role", "student")
      .eq("stage_id", profile.stage_id)
      .neq("id", profile.id);

    if (stageStudents && stageStudents.length > 0) {
      await admin.from("notifications").insert(
        stageStudents.map((st) => ({
          user_id: st.id,
          title: `تبليغ من ممثل المرحلة: ${title}`,
          body: body.slice(0, 180),
          link: "/student",
        })),
      );
      await sendPushToUsers(
        admin,
        stageStudents.map((st) => st.id as string),
        {
          title: `📢 تبليغ ممثل المرحلة: ${title}`,
          body: body.slice(0, 140),
          url: "/student",
          tag: `rep-stage-${profile.stage_id}`,
          category: "announcements",
        },
      );
    }

    revalidatePath("/rep");
    revalidatePath("/student");
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "خطأ غير متوقع" };
  }
}

export async function repDeleteAnnouncement(formData: FormData) {
  const { profile, isDemo } = await requireStageRep();
  if (isDemo) return;

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;

  const admin = createAdminClient();
  if (!admin) return;

  await admin
    .from("announcements")
    .delete()
    .eq("id", id)
    .eq("author_id", profile.id)
    .eq("stage_id", profile.stage_id!);

  revalidatePath("/rep");
  revalidatePath("/student");
}

export async function repPublishLecture(
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  try {
    const { profile, isDemo } = await requireStageRep();
    if (isDemo) return { ok: true };

    const subjectId = String(formData.get("subject_id") ?? "").trim();
    const title = String(formData.get("title") ?? "").trim();
    const description = String(formData.get("description") ?? "").trim();
    const week = Number(formData.get("week") ?? 1) || 1;
    const externalUrl = String(formData.get("external_url") ?? "").trim();
    const file = formData.get("file") as File | null;

    if (!subjectId || title.length < 2) {
      return { error: "اختر المادة واكتب عنوان المحاضرة" };
    }

    const admin = createAdminClient();
    if (!admin) return { error: "تعذر الاتصال بالخادم" };

    // التحقق الصارم أن المادة تابعة لمرحلة الممثل فقط
    const { data: subject } = await admin
      .from("subjects")
      .select("id, stage_id, course_type")
      .eq("id", subjectId)
      .single();

    if (!subject || subject.stage_id !== profile.stage_id) {
      return { error: "لا يمكنك النشر في مادة خارج المرحلة التي تمثلها" };
    }

    const { data: lecture, error: lecErr } = await admin
      .from("lectures")
      .insert({
        subject_id: subject.id,
        teacher_id: profile.id,
        title,
        description: description || null,
        week,
        is_practical: subject.course_type === "practical",
        visibility: "public",
        published: true,
      })
      .select("id")
      .single();

    if (lecErr || !lecture) return { error: lecErr?.message ?? "تعذر نشر المحاضرة" };

    if (file && file.size > 0) {
      const ext = file.name.split(".").pop()?.toLowerCase() || "pdf";
      const storagePath = `${subject.id}/${lecture.id}/${crypto.randomUUID()}.${ext}`;
      const buffer = Buffer.from(await file.arrayBuffer());

      const { error: upErr } = await admin.storage
        .from("lectures")
        .upload(storagePath, buffer, {
          contentType: file.type || "application/octet-stream",
          upsert: false,
        });

      if (!upErr) {
        await admin.from("lecture_files").insert({
          lecture_id: lecture.id,
          storage_path: storagePath,
          file_name: file.name,
          mime_type: file.type || null,
          size_bytes: file.size,
        });
      }
    } else if (externalUrl) {
      await admin.from("lecture_files").insert({
        lecture_id: lecture.id,
        storage_path: null,
        external_url: externalUrl,
        file_name: `${title} (رابط خارجي)`,
        mime_type: "text/uri-list",
      });
    }

    revalidatePath("/rep");
    revalidatePath("/student");
    revalidatePath(`/student/subjects/${subject.id}`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "خطأ غير متوقع" };
  }
}

export async function repDeleteLecture(formData: FormData) {
  const { profile, isDemo } = await requireStageRep();
  if (isDemo) return;

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;

  const admin = createAdminClient();
  if (!admin) return;

  await admin.from("lectures").delete().eq("id", id).eq("teacher_id", profile.id);
  revalidatePath("/rep");
  revalidatePath("/student");
}

export async function repReplyToStudent(
  formData: FormData,
): Promise<{ ok?: boolean; error?: string }> {
  try {
    const { profile, isDemo } = await requireStageRep();
    if (isDemo) return { ok: true };

    const studentId = String(formData.get("student_id") ?? "").trim();
    const body = String(formData.get("body") ?? "").trim();
    if (!studentId || !body) return { error: "اكتب نص الرد" };

    const admin = createAdminClient();
    if (!admin) return { error: "تعذر الاتصال بالخادم" };

    const { error } = await admin.from("rep_messages").insert({
      stage_id: profile.stage_id,
      student_id: studentId,
      rep_id: profile.id,
      sender_id: profile.id,
      body,
    });
    if (error) return { error: error.message };

    await admin.from("notifications").insert({
      user_id: studentId,
      title: "رد جديد من ممثل المرحلة",
      body: body.slice(0, 150),
      link: "/student/rep",
    });

    revalidatePath("/rep");
    revalidatePath("/student/rep");
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "خطأ غير متوقع" };
  }
}

export async function repUploadAbsenceListAction(
  formData: FormData,
): Promise<{ report?: AbsenceDistributionReport; error?: string }> {
  try {
    const { profile, isDemo } = await requireStageRep();
    if (isDemo) return { error: "غير متاح في الوضع التجريبي" };

    const subjectId = String(formData.get("subject_id") ?? "").trim();
    const sessionTitle = String(formData.get("session_title") ?? "").trim();
    const sessionDate =
      String(formData.get("session_date") ?? "").trim() || new Date().toISOString().slice(0, 10);
    const file = formData.get("file") as File | null;

    if (!subjectId) return { error: "اختر المادة أولاً" };
    if (!file || file.size === 0) return { error: "يرجى اختيار ملف الغيابات" };
    if (file.size > 10 * 1024 * 1024) return { error: "حجم الملف يجب ألا يتجاوز 10MB" };

    const admin = createAdminClient();
    if (!admin) return { error: "تعذر الاتصال بالخادم" };

    const { data: subject } = await admin
      .from("subjects")
      .select("id, stage_id")
      .eq("id", subjectId)
      .single();

    if (!subject || subject.stage_id !== profile.stage_id) {
      return { error: "غير مصرح بتوزيع غيابات لمادة خارج مرحلتك" };
    }

    const res = await distributeAbsenceList(admin, {
      subjectId,
      actorId: profile.id,
      sessionTitle: sessionTitle || "قائمة غيابات من ممثل المرحلة",
      sessionDate,
      fileBuffer: await file.arrayBuffer(),
      fileName: file.name,
      mimeType: file.type,
    });

    if (res.report) {
      revalidatePath("/rep");
      revalidatePath("/student/absences");
      revalidatePath(`/student/subjects/${subjectId}`);
      revalidatePath(`/teacher/subjects/${subjectId}/attendance`);
    }

    return res;
  } catch (err) {
    return { error: err instanceof Error ? err.message : "تعذر توزيع قائمة الغيابات" };
  }
}
