"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Download,
  Eye,
  FolderCheck,
  Trash2,
  WifiOff,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import {
  clearOfflineLectureFiles,
  getRememberedOfflineUserId,
  listOfflineLectureFiles,
  rememberOfflineUserId,
  removeOfflineLectureFile,
  type OfflineLectureRecord,
} from "@/lib/offline-lectures";

function formatBytes(bytes: number) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function detectKind(fileName: string, mime: string | null): "pdf" | "image" | "video" | null {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (mime?.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return "image";
  if (mime?.startsWith("video/") || ["mp4", "webm"].includes(ext)) return "video";
  return null;
}

export function OfflineLibraryClient({ studentId }: { studentId: string }) {
  const [items, setItems] = useState<OfflineLectureRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(true);
  const [preview, setPreview] = useState<{
    url: string;
    name: string;
    kind: "pdf" | "image" | "video";
  } | null>(null);

  const effectiveUid = studentId || getRememberedOfflineUserId();

  useEffect(() => {
    if (studentId) rememberOfflineUserId(studentId);
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, [studentId]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const list = await listOfflineLectureFiles(effectiveUid);
      if (active) {
        setItems(list);
        setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [effectiveUid]);

  useEffect(() => {
    return () => {
      if (preview?.url) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  function openItem(rec: OfflineLectureRecord, forceDownload = false) {
    const objectUrl = URL.createObjectURL(rec.blob);
    const kind = !forceDownload ? detectKind(rec.fileName, rec.mimeType) : null;
    if (kind) {
      if (preview?.url) URL.revokeObjectURL(preview.url);
      setPreview({ url: objectUrl, name: rec.fileName, kind });
      return;
    }
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = rec.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
  }

  async function handleRemove(fileId: string) {
    await removeOfflineLectureFile(fileId);
    setItems((prev) => prev.filter((x) => x.fileId !== fileId));
  }

  async function handleClearAll() {
    if (!effectiveUid) return;
    await clearOfflineLectureFiles(effectiveUid);
    setItems([]);
  }

  const totalMb = (items.reduce((sum, x) => sum + x.sizeBytes, 0) / (1024 * 1024)).toFixed(1);

  return (
    <div className="space-y-6">
      {!isOnline && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-900">
          <WifiOff className="size-4 shrink-0 text-amber-700" />
          أنت الآن في وضع عدم الاتصال بالإنترنت — جميع الملازم أدناه تعمل محلياً من جهازك فوراً.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#0d1935]">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-emerald-50 text-emerald-700">
            <FolderCheck className="size-5" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-slate-900 dark:text-white">
              المحفوظة محلياً: {items.length} ملف ({totalMb} MB)
            </p>
            <p className="text-xs text-slate-500">
              الملازم المحفوظة مخزّنة داخل ذاكرة التطبيق على جهازك وتفتح في أي وقت بدون إنترنت.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {items.length > 0 && (
            <Button type="button" size="sm" variant="secondary" onClick={handleClearAll}>
              <Trash2 className="size-3.5" /> مسح المحفوظات
            </Button>
          )}
          <Link
            href="/student"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <ArrowRight className="size-3.5" /> العودة للمواد
          </Link>
        </div>
      </div>

      {loading ? (
        <Card className="py-12 text-center text-sm text-slate-400">جارٍ قراءة الملازم المحفوظة...</Card>
      ) : items.length === 0 ? (
        <Card className="space-y-3 py-14 text-center">
          <BookOpen className="mx-auto size-10 text-slate-300" />
          <p className="text-base font-bold text-slate-800 dark:text-white">لا توجد ملازم محفوظة بدون إنترنت بعد</p>
          <p className="mx-auto max-w-md text-xs leading-6 text-slate-500">
            افتح أي مادة دراسية واضغط على زر <strong>«حفظ بدون نت»</strong> بجانب أي ملزمة ليتم تخزينها هنا وقراءتها في أي وقت.
          </p>
          <div>
            <Link
              href="/student"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700"
            >
              تصفح موادي الآن
            </Link>
          </div>
        </Card>
      ) : (
        <div className="grid gap-3">
          {items.map((item) => {
            const canPreview = detectKind(item.fileName, item.mimeType) !== null;
            return (
              <Card
                key={item.fileId}
                className="flex flex-wrap items-center justify-between gap-3 p-4 transition hover:border-brand-300"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="brand">{item.subjectName}</Badge>
                    {item.week && <Badge tone="green">الأسبوع {item.week}</Badge>}
                    <span className="text-[11px] text-slate-400">{formatBytes(item.sizeBytes)}</span>
                  </div>
                  <p className="truncate font-bold text-slate-900 dark:text-white">{item.lectureTitle}</p>
                  <p className="truncate text-xs text-slate-500">{item.fileName}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canPreview && (
                    <Button type="button" size="sm" variant="primary" onClick={() => openItem(item, false)}>
                      <Eye className="size-3.5" /> قراءة بدون نت
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="white" onClick={() => openItem(item, true)}>
                    <Download className="size-3.5" /> حفظ على الجهاز
                  </Button>
                  <button
                    type="button"
                    onClick={() => void handleRemove(item.fileId)}
                    className="cursor-pointer rounded-xl border border-slate-200 p-2 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    title="إزالة من الحفظ بدون نت"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4 backdrop-blur-xs">
          <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2">
                <Badge tone="green">نسخة محفوظة بدون نت</Badge>
                <span className="truncate font-bold text-slate-900">{preview.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="cursor-pointer rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 bg-slate-100">
              {preview.kind === "pdf" && (
                <iframe src={preview.url} title={preview.name} className="h-full w-full" />
              )}
              {preview.kind === "image" && (
                <div className="grid h-full place-items-center overflow-auto p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preview.url} alt={preview.name} className="max-h-full rounded-xl shadow" />
                </div>
              )}
              {preview.kind === "video" && (
                <div className="grid h-full place-items-center bg-black p-4">
                  <video src={preview.url} controls className="max-h-full w-full max-w-4xl rounded-xl" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
