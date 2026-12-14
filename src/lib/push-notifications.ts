import "server-only";
import webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AbsenceThresholds, NotificationPrefs } from "@/lib/types";

export interface PushSubscriptionInput {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface StoredPushSub {
  endpoint: string;
  p256dh: string;
  auth: string;
  ua?: string | null;
  updatedAt?: string;
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  category?: keyof NotificationPrefs;
}

const MAX_SUBS_PER_USER = 5;

export function getVapidPublicKey(): string {
  return (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "").trim();
}

function getVapidConfig() {
  const publicKey = getVapidPublicKey();
  const privateKey = (process.env.VAPID_PRIVATE_KEY ?? "").trim();
  const subject = (process.env.VAPID_SUBJECT ?? "mailto:dean@office.tibbiya.app").trim();
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey, subject };
}

/** يتحقق من أمان رابط خدمة الإشعارات لمنع SSRF */
export function isValidPushEndpoint(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.startsWith("127.") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      host === "[::1]" ||
      host.endsWith(".local")
    ) {
      return false;
    }
    return raw.length >= 16 && raw.length <= 2048;
  } catch {
    return false;
  }
}

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    (err.message ?? "").includes("push_subscriptions")
  );
}

async function readFallbackSubsFromAuth(
  admin: SupabaseClient,
  userId: string,
): Promise<{ subs: StoredPushSub[]; appMeta: Record<string, unknown> }> {
  const { data } = await admin.auth.admin.getUserById(userId);
  const appMeta = ((data?.user?.app_metadata as Record<string, unknown> | undefined) ?? {});
  const raw = Array.isArray(appMeta.push_subs) ? (appMeta.push_subs as StoredPushSub[]) : [];
  const valid = raw.filter(
    (s) => s && typeof s.endpoint === "string" && typeof s.p256dh === "string" && typeof s.auth === "string",
  );
  return { subs: valid, appMeta };
}

export async function saveUserPushSubscription(
  admin: SupabaseClient,
  userId: string,
  sub: PushSubscriptionInput,
  userAgent?: string | null,
): Promise<{ ok: boolean; count: number; error?: string }> {
  if (!isValidPushEndpoint(sub.endpoint) || sub.keys.p256dh.length < 16 || sub.keys.auth.length < 8) {
    return { ok: false, count: 0, error: "بيانات اشتراك الإشعارات غير صالحة" };
  }

  const now = new Date().toISOString();
  const ua = userAgent ? userAgent.slice(0, 180) : null;

  const { error: upErr } = await admin.from("push_subscriptions").upsert(
    {
      user_id: userId,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      user_agent: ua,
      updated_at: now,
    },
    { onConflict: "endpoint" },
  );

  if (!upErr) {
    const { count } = await admin
      .from("push_subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);
    return { ok: true, count: count ?? 1 };
  }

  if (!isMissingTableError(upErr)) {
    return { ok: false, count: 0, error: upErr.message };
  }

  // Fallback آمن داخل app_metadata الخادمي حتى تشغيل هجرة الجدول في Postgres
  const { subs, appMeta } = await readFallbackSubsFromAuth(admin, userId);
  const filtered = subs.filter((s) => s.endpoint !== sub.endpoint);
  const nextSubs: StoredPushSub[] = [
    { endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth, ua, updatedAt: now },
    ...filtered,
  ].slice(0, MAX_SUBS_PER_USER);

  const { error: authErr } = await admin.auth.admin.updateUserById(userId, {
    app_metadata: { ...appMeta, push_subs: nextSubs },
  });
  if (authErr) return { ok: false, count: 0, error: authErr.message };
  return { ok: true, count: nextSubs.length };
}

export async function removeUserPushSubscription(
  admin: SupabaseClient,
  userId: string,
  endpoint?: string,
): Promise<{ ok: boolean; count: number }> {
  const query = admin.from("push_subscriptions").delete().eq("user_id", userId);
  const { error: delErr } = endpoint ? await query.eq("endpoint", endpoint) : await query;

  if (!delErr) {
    const { count } = await admin
      .from("push_subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);
    return { ok: true, count: count ?? 0 };
  }

  if (!isMissingTableError(delErr)) {
    return { ok: false, count: 0 };
  }

  const { subs, appMeta } = await readFallbackSubsFromAuth(admin, userId);
  const nextSubs = endpoint ? subs.filter((s) => s.endpoint !== endpoint) : [];
  await admin.auth.admin.updateUserById(userId, {
    app_metadata: { ...appMeta, push_subs: nextSubs },
  });
  return { ok: true, count: nextSubs.length };
}

export async function getUserPushStatus(
  admin: SupabaseClient,
  userId: string,
): Promise<{ count: number; configured: boolean; publicKey: string }> {
  const cfg = getVapidConfig();
  const { count, error } = await admin
    .from("push_subscriptions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);

  if (!error) {
    return {
      count: count ?? 0,
      configured: Boolean(cfg),
      publicKey: cfg?.publicKey ?? "",
    };
  }

  if (isMissingTableError(error)) {
    const { subs } = await readFallbackSubsFromAuth(admin, userId);
    return {
      count: subs.length,
      configured: Boolean(cfg),
      publicKey: cfg?.publicKey ?? "",
    };
  }

  return { count: 0, configured: Boolean(cfg), publicKey: cfg?.publicKey ?? "" };
}

async function fetchUserSubscriptions(
  admin: SupabaseClient,
  userIds: string[],
): Promise<{ userId: string; sub: StoredPushSub; fromTable: boolean }[]> {
  if (userIds.length === 0) return [];
  const uniqueIds = Array.from(new Set(userIds));

  const { data, error } = await admin
    .from("push_subscriptions")
    .select("user_id, endpoint, p256dh, auth")
    .in("user_id", uniqueIds);

  if (!error && data) {
    return data.map((row) => ({
      userId: row.user_id as string,
      sub: {
        endpoint: row.endpoint as string,
        p256dh: row.p256dh as string,
        auth: row.auth as string,
      },
      fromTable: true,
    }));
  }

  if (!isMissingTableError(error)) return [];

  const collected: { userId: string; sub: StoredPushSub; fromTable: boolean }[] = [];
  for (let i = 0; i < uniqueIds.length; i += 10) {
    const chunk = uniqueIds.slice(i, i + 10);
    const results = await Promise.all(
      chunk.map(async (uid) => {
        const { subs } = await readFallbackSubsFromAuth(admin, uid);
        return subs.map((sub) => ({ userId: uid, sub, fromTable: false }));
      }),
    );
    for (const r of results) collected.push(...r);
  }
  return collected;
}

/** إرسال Web Push الفوري لمجموعة مستخدمين مع احترام التفضيلات وتنظيف الاشتراكات المنتهية */
export async function sendPushToUsers(
  admin: SupabaseClient,
  userIds: string[],
  payload: PushNotificationPayload,
): Promise<{ sent: number; failed: number }> {
  const cfg = getVapidConfig();
  if (!cfg || userIds.length === 0) return { sent: 0, failed: 0 };

  const uniqueIds = Array.from(new Set(userIds));
  let allowedIds = uniqueIds;

  if (payload.category) {
    const { data: profiles } = await admin
      .from("profiles")
      .select("id, notification_prefs")
      .in("id", uniqueIds);

    if (profiles && profiles.length > 0) {
      const blocked = new Set<string>();
      for (const p of profiles) {
        const prefs = p.notification_prefs as Partial<NotificationPrefs> | null;
        if (prefs && prefs[payload.category] === false) {
          blocked.add(p.id as string);
        }
      }
      allowedIds = uniqueIds.filter((id) => !blocked.has(id));
    }
  }

  if (allowedIds.length === 0) return { sent: 0, failed: 0 };

  const targets = await fetchUserSubscriptions(admin, allowedIds);
  if (targets.length === 0) return { sent: 0, failed: 0 };

  webpush.setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey);
  const serialized = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url ?? "/dashboard",
    tag: payload.tag ?? `tibbiya-${payload.category ?? "general"}`,
  });

  let sent = 0;
  let failed = 0;
  const expiredTargets: { userId: string; endpoint: string }[] = [];

  for (let i = 0; i < targets.length; i += 20) {
    const batch = targets.slice(i, i + 20);
    await Promise.allSettled(
      batch.map(async (item) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: item.sub.endpoint,
              keys: { p256dh: item.sub.p256dh, auth: item.sub.auth },
            },
            serialized,
            { TTL: 60 * 60 * 12 },
          );
          sent += 1;
        } catch (err) {
          failed += 1;
          const status = (err as { statusCode?: number })?.statusCode;
          if (status === 404 || status === 410) {
            expiredTargets.push({ userId: item.userId, endpoint: item.sub.endpoint });
          }
        }
      }),
    );
  }

  if (expiredTargets.length > 0) {
    await Promise.allSettled(
      expiredTargets.map((ex) => removeUserPushSubscription(admin, ex.userId, ex.endpoint)),
    );
  }

  return { sent, failed };
}

/** استخراج طلبة مادة معينة (أو الخصوصية إن كانت المحاضرة خاصة) وإرسال إشعار + Web Push عند رفع/نشر ملزمة */
export async function notifyStudentsOfLecturePublish(
  admin: SupabaseClient,
  opts: {
    subjectId: string;
    lectureId: string;
    lectureTitle: string;
    visibility: "public" | "private";
  },
) {
  try {
    const { data: subject } = await admin
      .from("subjects")
      .select("id, name, stage_id")
      .eq("id", opts.subjectId)
      .maybeSingle();

    if (!subject) return;

    let studentIds: string[] = [];
    if (opts.visibility === "private") {
      const { data: accessRows } = await admin
        .from("lecture_access")
        .select("section, student_id")
        .eq("lecture_id", opts.lectureId);

      const directIds = new Set<string>();
      const sections: string[] = [];
      for (const row of accessRows ?? []) {
        if (row.student_id) directIds.add(row.student_id as string);
        if (row.section) sections.push(row.section as string);
      }

      if (sections.length > 0) {
        const { data: secStudents } = await admin
          .from("profiles")
          .select("id")
          .eq("role", "student")
          .eq("stage_id", subject.stage_id)
          .in("section", sections);
        for (const st of secStudents ?? []) directIds.add(st.id as string);
      }
      studentIds = Array.from(directIds);
    } else {
      const [{ data: enrolled }, { data: stageStudents }] = await Promise.all([
        admin.from("enrollments").select("student_id").eq("subject_id", opts.subjectId),
        admin.from("profiles").select("id").eq("role", "student").eq("stage_id", subject.stage_id),
      ]);
      const set = new Set<string>();
      for (const e of enrolled ?? []) set.add(e.student_id as string);
      for (const s of stageStudents ?? []) set.add(s.id as string);
      studentIds = Array.from(set);
    }

    if (studentIds.length === 0) return;

    const title = `📚 ملزمة جديدة في ${subject.name}`;
    const body = opts.lectureTitle;
    const link = `/student/subjects/${opts.subjectId}`;

    await admin.from("notifications").insert(
      studentIds.map((uid) => ({ user_id: uid, title, body, link })),
    );

    await sendPushToUsers(admin, studentIds, {
      title,
      body,
      url: link,
      tag: `lecture-${opts.lectureId}`,
      category: "announcements",
    });
  } catch {
    // عدم تعطيل رفع المحاضرة إذا فشل الإشعار
  }
}

/** إشعار الطلبة + Web Push عند نشر أو تحديث درجة في بند منشور */
export async function notifyStudentsOfPublishedGrades(
  admin: SupabaseClient,
  opts: {
    subjectId: string;
    itemTitle: string;
    maxScore: number;
    entries: { studentId: string; score: number | null }[];
  },
) {
  try {
    const scored = opts.entries.filter((e) => e.score !== null);
    if (scored.length === 0) return;

    const { data: subject } = await admin
      .from("subjects")
      .select("name")
      .eq("id", opts.subjectId)
      .maybeSingle();

    const subName = subject?.name ?? "المادة";
    const link = `/student/subjects/${opts.subjectId}`;

    await admin.from("notifications").insert(
      scored.map((e) => ({
        user_id: e.studentId,
        title: `📊 صدرت درجتك في ${subName}`,
        body: `${opts.itemTitle}: ${e.score} من ${opts.maxScore}`,
        link,
      })),
    );

    await Promise.allSettled(
      scored.map((e) =>
        sendPushToUsers(admin, [e.studentId], {
          title: `📊 صدرت درجتك في ${subName}`,
          body: `${opts.itemTitle}: ${e.score} / ${opts.maxScore}`,
          url: "/student/grades",
          tag: `grade-${opts.subjectId}-${opts.itemTitle}`,
          category: "grades",
        }),
      ),
    );
  } catch {
    // عدم تعطيل حفظ الدرجات إذا فشل الإشعار
  }
}

/** فحص الغياب وإرسال Web Push فوري عند تسجيل غياب أو اقتراب/بلوغ حد الإنذار */
export async function notifyStudentsOfAttendanceAndWarnings(
  admin: SupabaseClient,
  opts: {
    subjectId: string;
    sessionTitle: string;
    thresholds: AbsenceThresholds;
    records: { studentId: string; status: string }[];
  },
) {
  try {
    const absentStudents = opts.records.filter((r) => r.status === "absent");
    if (absentStudents.length === 0) return;

    const [{ data: subject }, { data: subSessions }] = await Promise.all([
      admin.from("subjects").select("name").eq("id", opts.subjectId).maybeSingle(),
      admin.from("attendance_sessions").select("id").eq("subject_id", opts.subjectId),
    ]);

    const subName = subject?.name ?? "المادة";
    const sessionIds = (subSessions ?? []).map((s) => s.id as string);
    if (sessionIds.length === 0) return;

    const studentIds = absentStudents.map((a) => a.studentId);
    const { data: absRows } = await admin
      .from("attendance_records")
      .select("student_id")
      .in("session_id", sessionIds)
      .in("student_id", studentIds)
      .eq("status", "absent");

    const countMap = new Map<string, number>();
    for (const r of absRows ?? []) {
      const sid = r.student_id as string;
      countMap.set(sid, (countMap.get(sid) ?? 0) + 1);
    }

    const nearWarningNotifs: { user_id: string; title: string; body: string; link: string }[] = [];

    await Promise.allSettled(
      absentStudents.map(async (entry) => {
        const totalAbsent = countMap.get(entry.studentId) ?? 1;
        let title = `📋 تسجيل غياب في ${subName}`;
        let body = `سُجّل غيابك في «${opts.sessionTitle}» (مجموع الغيابات: ${totalAbsent}).`;

        if (totalAbsent >= opts.thresholds.final_warning) {
          title = `🚨 إنذار نهائي بالغياب — ${subName}`;
          body = `بلغت ${totalAbsent} غيابات (الحد النهائي ${opts.thresholds.final_warning}). راجع القسم فوراً.`;
        } else if (totalAbsent >= opts.thresholds.first_warning) {
          title = `⚠️ إنذار أولي بالغياب — ${subName}`;
          body = `بلغت ${totalAbsent} غيابات (الحد الأولي ${opts.thresholds.first_warning}).`;
        } else if (totalAbsent === opts.thresholds.first_warning - 1) {
          title = `⚠️ اقتربت من حد الإنذار — ${subName}`;
          body = `لديك الآن ${totalAbsent} غيابات؛ غياب واحد إضافي يفعّل الإنذار الأولي (${opts.thresholds.first_warning}).`;
          nearWarningNotifs.push({
            user_id: entry.studentId,
            title,
            body,
            link: "/student/absences",
          });
        }

        await sendPushToUsers(admin, [entry.studentId], {
          title,
          body,
          url: "/student/absences",
          tag: `absence-${opts.subjectId}`,
          category: "attendance",
        });
      }),
    );

    if (nearWarningNotifs.length > 0) {
      await admin.from("notifications").insert(nearWarningNotifs);
    }
  } catch {
    // عدم تعطيل حفظ الحضور إذا فشل الإشعار
  }
}
