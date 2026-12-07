"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Eye, EyeOff, FileText, Trash2, X } from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { LectureFile } from "@/lib/types";
import {
  adminDeleteLectureItem,
  adminToggleLecturePublish,
  getAdminLectureFileUrl,
} from "./actions";

export interface AdminLectureRow {
  id: string;
  title: string;
  description: string | null;
  week: number | null;
  is_practical: boolean;
  visibility: "public" | "private";
  published: boolean;
  created_at: string;
  lecture_files: LectureFile[];
}

function formatBytes(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function previewKind(fileName: string, mime: string | null): "pdf" | "image" | "video" | null {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (mime?.startsWith("image/") || ["png", "jpg", "jpeg", "webp"].includes(ext)) return "image";
  if (mime?.startsWith("video/") || ["mp4", "webm"].includes(ext)) return "video";
  return null;
}

export function AdminSubjectFilesClient({
  subjectId,
  lectures,
}: {
  subjectId: string;
  lectures: AdminLectureRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [loadingFileId, setLoadingFileId] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ url: string; name: string; kind: "pdf" | "image" | "video" } | null>(null);

  async function openFile(file: LectureFile, mode: "preview" | "download") {
    if (file.external_url) {
      window.open(file.external_url, "_blank", "noopener,noreferrer");
      return;
    }
    if (!file.storage_path) return;
    setLoadingFileId(file.id);
    const res = await getAdminLectureFileUrl(file.storage_path);
    setLoadingFileId(null);
    if (!res.url) {
      alert(res.error ?? "تعذر فتح الملف");
      return;
    }
    const kind = previewKind(file.file_name, file.mime_type);
    if (mode === "preview" && kind) {
      setPreview({ url: res.url, name: file.file_name, kind });
    } else {
      window.open(res.url, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <div className="space-y-4">
      {lectures.length === 0 ? (
        <Card className="py-12 text-center text-sm text-slate-500">
          لا توجد محاضرات أو ملفات مرفوعة لهذه المادة بعد.
        </Card>
      ) : (
        lectures.map((lec) => (
          <Card key={lec.id} className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {lec.week && <Badge tone="brand">الأسبوع {lec.week}</Badge>}
                  <Badge tone={lec.published ? "green" : "amber"}>
                    {lec.published ? "منشور للطلاب" : "مخفي"}
                  </Badge>
                  <Badge tone={lec.is_practical ? "green" : "slate"}>
                    {lec.is_practical ? "عملي" : "نظري"}
                  </Badge>
                </div>
                <h3 className="mt-2 text-lg font-bold text-slate-900">{lec.title}</h3>
                {lec.description && <p className="mt-1 text-xs text-slate-500">{lec.description}</p>}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="white"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => {
                      await adminToggleLecturePublish(subjectId, lec.id, !lec.published);
                      router.refresh();
                    })
                  }
                >
                  {lec.published ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                  {lec.published ? "إخفاء" : "نشر"}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={isPending}
                  onClick={() => {
                    if (!confirm(`حذف "${lec.title}" نهائياً؟`)) return;
                    startTransition(async () => {
                      await adminDeleteLectureItem(subjectId, lec.id);
                      router.refresh();
                    });
                  }}
                >
                  <Trash2 className="size-3.5" /> حذف
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              {lec.lecture_files.map((f) => {
                const canPreview = !f.external_url && previewKind(f.file_name, f.mime_type) !== null;
                return (
                  <div
                    key={f.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="size-4.5 shrink-0 text-brand-600" />
                      <span className="truncate font-semibold text-slate-800">{f.file_name}</span>
                      {f.size_bytes && (
                        <span className="text-xs text-slate-400">({formatBytes(f.size_bytes)})</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {canPreview && (
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={loadingFileId === f.id}
                          onClick={() => openFile(f, "preview")}
                        >
                          <Eye className="size-3.5" /> معاينة
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="white"
                        disabled={loadingFileId === f.id}
                        onClick={() => openFile(f, "download")}
                      >
                        <Download className="size-3.5" /> {f.external_url ? "فتح الرابط" : "تحميل"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        ))
      )}

      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
          <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <span className="truncate font-bold text-slate-900">{preview.name}</span>
              <div className="flex items-center gap-2">
                <a
                  href={preview.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                >
                  فتح في نافذة جديدة
                </a>
                <button
                  type="button"
                  onClick={() => setPreview(null)}
                  className="cursor-pointer rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="size-5" />
                </button>
              </div>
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
