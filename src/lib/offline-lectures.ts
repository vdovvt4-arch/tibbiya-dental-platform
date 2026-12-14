"use client";

export interface OfflineLectureRecord {
  fileId: string;
  userId: string;
  subjectId: string;
  subjectName: string;
  lectureId: string;
  lectureTitle: string;
  week: number | null;
  fileName: string;
  mimeType: string | null;
  sizeBytes: number;
  savedAt: string;
  blob: Blob;
}

const DB_NAME = "tibbiya_offline_db";
const DB_VERSION = 1;
const STORE_NAME = "lectures";
const OFFLINE_CACHE_NAME = "tibbiya-offline-pages-v1";
const LAST_UID_KEY = "tibbiya_last_student_id";

export function rememberOfflineUserId(userId: string) {
  try {
    if (userId) localStorage.setItem(LAST_UID_KEY, userId);
  } catch {}
}

export function getRememberedOfflineUserId(): string {
  try {
    return localStorage.getItem(LAST_UID_KEY) ?? "";
  } catch {
    return "";
  }
}

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("المتصفح لا يدعم التخزين المحلي بدون إنترنت"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "fileId" });
        store.createIndex("by_user", "userId", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("تعذر فتح قاعدة التخزين المحلي"));
  });
}

/** تهيئة صفحة القراءة بدون نت داخل Cache الخاصة بالمتصفح للوصول الفوري عند انقطاع الشبكة */
export async function warmOfflineReaderShell(): Promise<void> {
  try {
    if (typeof caches === "undefined") return;
    const res = await fetch("/student/offline", { credentials: "include" });
    if (res.ok && !res.redirected) {
      const cache = await caches.open(OFFLINE_CACHE_NAME);
      await cache.put("/student/offline", res.clone());
    }
  } catch {
    // تجاهل بصمت إذا كان المستخدم أوفلاين أصلاً
  }
}

export async function saveLectureFileOffline(input: {
  fileId: string;
  userId: string;
  subjectId: string;
  subjectName: string;
  lectureId: string;
  lectureTitle: string;
  week: number | null;
  fileName: string;
  mimeType: string | null;
  signedUrl: string;
}): Promise<OfflineLectureRecord> {
  const res = await fetch(input.signedUrl);
  if (!res.ok) {
    throw new Error("تعذر تنزيل الملف للحفظ المحلي");
  }
  const rawBlob = await res.blob();
  const blob =
    input.mimeType && !rawBlob.type
      ? new Blob([rawBlob], { type: input.mimeType })
      : rawBlob;

  const record: OfflineLectureRecord = {
    fileId: input.fileId,
    userId: input.userId,
    subjectId: input.subjectId,
    subjectName: input.subjectName,
    lectureId: input.lectureId,
    lectureTitle: input.lectureTitle,
    week: input.week,
    fileName: input.fileName,
    mimeType: input.mimeType || blob.type || null,
    sizeBytes: blob.size,
    savedAt: new Date().toISOString(),
    blob,
  };

  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("فشل حفظ الملزمة محلياً"));
  });
  db.close();

  rememberOfflineUserId(input.userId);
  void warmOfflineReaderShell();
  return record;
}

export async function getOfflineLectureFile(
  fileId: string,
  userId: string,
): Promise<OfflineLectureRecord | null> {
  try {
    const db = await openOfflineDb();
    const rec = await new Promise<OfflineLectureRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(fileId);
      req.onsuccess = () => resolve((req.result as OfflineLectureRecord | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (!rec || (userId && rec.userId !== userId)) return null;
    return rec;
  } catch {
    return null;
  }
}

export async function listOfflineLectureFiles(userId: string): Promise<OfflineLectureRecord[]> {
  try {
    const db = await openOfflineDb();
    const items = await new Promise<OfflineLectureRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = userId ? store.index("by_user").getAll(userId) : store.getAll();
      req.onsuccess = () => resolve((req.result as OfflineLectureRecord[] | undefined) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  } catch {
    return [];
  }
}

export async function listOfflineLectureIds(userId: string): Promise<Set<string>> {
  const list = await listOfflineLectureFiles(userId);
  return new Set(list.map((x) => x.fileId));
}

export async function removeOfflineLectureFile(fileId: string): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(fileId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function clearOfflineLectureFiles(userId: string): Promise<void> {
  const items = await listOfflineLectureFiles(userId);
  if (items.length === 0) return;
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    for (const item of items) store.delete(item.fileId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
