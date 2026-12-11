"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, FolderUp, Link2, Send, Upload, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Stage, Subject } from "@/lib/types";
import { adminCreateLectureForImport, adminSaveImportedFiles } from "./actions";

function safeExt(filename: string) {
  const parts = filename.split(".");
  if (parts.length < 2) return "bin";
  const ext = parts.pop()!.toLowerCase().replace(/[^a-z0-9]/g, "");
  return ext || "bin";
}

function cleanTitleFromFilename(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || name;
}

interface TelegramParsedItem {
  id: string;
  title: string;
  description?: string;
  file?: File;
  fileName: string;
  selected: boolean;
}

export function ImportClient({
  stages,
  subjects,
  isDemo,
}: {
  stages: Stage[];
  subjects: Subject[];
  isDemo: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"bulk" | "telegram" | "links">("bulk");

  const [stageId, setStageId] = useState<number>(stages[0]?.id ?? 4);
  const stageSubjects = subjects.filter((s) => s.stage_id === stageId);
  const [subjectId, setSubjectId] = useState<string>(stageSubjects[0]?.id ?? subjects[0]?.id ?? "");
  const [isPractical, setIsPractical] = useState(false);

  // 1) رفع ملفات متعددة
  const [bulkFiles, setBulkFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState<{ current: number; total: number; text: string } | null>(null);
  const [resultMsg, setResultMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // 2) استيراد تصدير تيليغرام (result.json + files)
  const [tgItems, setTgItems] = useState<TelegramParsedItem[]>([]);

  // 3) استيراد روابط تيليغرام / خارجية
  const [linksText, setLinksText] = useState("");

  function handleStageChange(nextStage: number) {
    setStageId(nextStage);
    const first = subjects.find((s) => s.stage_id === nextStage);
    if (first) setSubjectId(first.id);
  }

  async function handleBulkUpload() {
    if (!subjectId || bulkFiles.length === 0) return;
    setResultMsg(null);

    if (isDemo) {
      setResultMsg({ ok: true, text: `معاينة تجريبية: جاهز لرفع ${bulkFiles.length} ملزمة.` });
      return;
    }

    const supabase = createClient();
    let successCount = 0;

    try {
      for (let i = 0; i < bulkFiles.length; i++) {
        const file = bulkFiles[i];
        const ext = safeExt(file.name);
        const allowed = new Set(["pdf", "pptx", "ppt", "docx", "doc", "xlsx", "xls", "csv", "txt", "md", "jpg", "jpeg", "png", "webp"]);
        if (!allowed.has(ext)) {
          throw new Error(`نوع الملف «${file.name}» غير مسموح به.`);
        }
        if (file.size > 25 * 1024 * 1024) {
          throw new Error(`حجم الملف «${file.name}» يتجاوز 25 ميجابايت.`);
        }
        setProgress({
          current: i + 1,
          total: bulkFiles.length,
          text: `جارٍ رفع (${i + 1}/${bulkFiles.length}): ${file.name}`,
        });

        const lec = await adminCreateLectureForImport({
          subject_id: subjectId,
          title: cleanTitleFromFilename(file.name),
          week: i + 1 <= 40 ? i + 1 : null,
          is_practical: isPractical,
        });
        if (lec.error || !lec.lectureId) {
          throw new Error(lec.error ?? `فشل إنشاء محاضرة للملف ${file.name}`);
        }

        const storagePath = `${subjectId}/${lec.lectureId}/${crypto.randomUUID()}.${safeExt(file.name)}`;
        const { error: upErr } = await supabase.storage.from("lectures").upload(storagePath, file, {
          cacheControl: "3600",
          upsert: false,
        });
        if (upErr) throw new Error(`فشل رفع ${file.name}: ${upErr.message}`);

        const saveRes = await adminSaveImportedFiles(subjectId, [
          {
            lecture_id: lec.lectureId,
            storage_path: storagePath,
            external_url: null,
            file_name: file.name,
            mime_type: file.type || null,
            size_bytes: file.size,
          },
        ]);
        if (saveRes.error) throw new Error(saveRes.error);
        successCount++;
      }

      setBulkFiles([]);
      setProgress(null);
      setResultMsg({ ok: true, text: `تم رفع ونشر ${successCount} ملزمة بنجاح في المادة المختارة ✓` });
      router.refresh();
    } catch (e) {
      setProgress(null);
      setResultMsg({ ok: false, text: e instanceof Error ? e.message : "حدث خطأ أثناء الرفع" });
    }
  }

  async function handleTelegramFolderSelect(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const allFiles = Array.from(fileList);
    const jsonFile = allFiles.find((f) => f.name.toLowerCase() === "result.json");

    if (!jsonFile) {
      // إذا لم يوجد result.json، نأخذ كل ملفات PDF/PPT/DOC/MP4 من المجلد مباشرة
      const supported = allFiles.filter((f) =>
        /\.(pdf|ppt|pptx|doc|docx|mp4|png|jpg|jpeg|zip)$/i.test(f.name),
      );
      setTgItems(
        supported.map((f, idx) => ({
          id: `f-${idx}`,
          title: cleanTitleFromFilename(f.name),
          file: f,
          fileName: f.name,
          selected: true,
        })),
      );
      return;
    }

    try {
      const parsed = JSON.parse(await jsonFile.text()) as {
        messages?: {
          id?: number;
          file?: string;
          text?: string | { text?: string }[];
        }[];
      };

      const fileByRelPath = new Map<string, File>();
      for (const f of allFiles) {
        const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
        const normalized = rel.replace(/^[^/]+\//, "");
        fileByRelPath.set(normalized, f);
        fileByRelPath.set(f.name, f);
      }

      const items: TelegramParsedItem[] = [];
      for (const msg of parsed.messages ?? []) {
        if (!msg.file) continue;
        const baseName = msg.file.split("/").pop() ?? msg.file;
        const matched = fileByRelPath.get(msg.file) ?? fileByRelPath.get(baseName);
        if (!matched) continue;

        const textStr = Array.isArray(msg.text)
          ? msg.text.map((t) => (typeof t === "string" ? t : t.text ?? "")).join(" ").trim()
          : (msg.text ?? "").trim();

        items.push({
          id: String(msg.id ?? items.length),
          title: textStr ? textStr.slice(0, 120) : cleanTitleFromFilename(baseName),
          description: textStr.length > 120 ? textStr : undefined,
          file: matched,
          fileName: baseName,
          selected: true,
        });
      }

      setTgItems(items);
      if (items.length === 0) {
        setResultMsg({ ok: false, text: "لم يتم العثور على ملفات مرفقة داخل تصدير تيليغرام المختار." });
      }
    } catch {
      setResultMsg({ ok: false, text: "تعذر قراءة ملف result.json الخاص بتيليغرام." });
    }
  }

  async function handleTelegramImport() {
    const chosen = tgItems.filter((x) => x.selected && x.file);
    if (!subjectId || chosen.length === 0) return;
    setResultMsg(null);

    if (isDemo) {
      setResultMsg({ ok: true, text: `معاينة تجريبية: جاهز لاستيراد ${chosen.length} ملف من تيليغرام.` });
      return;
    }

    const supabase = createClient();
    let count = 0;

    try {
      for (let i = 0; i < chosen.length; i++) {
        const item = chosen[i];
        const file = item.file!;
        setProgress({
          current: i + 1,
          total: chosen.length,
          text: `استيراد من تيليغرام (${i + 1}/${chosen.length}): ${item.fileName}`,
        });

        const lec = await adminCreateLectureForImport({
          subject_id: subjectId,
          title: item.title,
          description: item.description,
          week: i + 1 <= 40 ? i + 1 : null,
          is_practical: isPractical,
        });
        if (lec.error || !lec.lectureId) throw new Error(lec.error ?? "تعذر إنشاء المحاضرة");

        const storagePath = `${subjectId}/${lec.lectureId}/${crypto.randomUUID()}.${safeExt(file.name)}`;
        const { error: upErr } = await supabase.storage.from("lectures").upload(storagePath, file, {
          cacheControl: "3600",
          upsert: false,
        });
        if (upErr) throw new Error(upErr.message);

        const saveRes = await adminSaveImportedFiles(subjectId, [
          {
            lecture_id: lec.lectureId,
            storage_path: storagePath,
            external_url: null,
            file_name: item.fileName,
            mime_type: file.type || null,
            size_bytes: file.size,
          },
        ]);
        if (saveRes.error) throw new Error(saveRes.error);
        count++;
      }

      setTgItems([]);
      setProgress(null);
      setResultMsg({ ok: true, text: `تم استيراد ${count} ملزمة من تيليغرام ونشرها بنجاح ✓` });
      router.refresh();
    } catch (e) {
      setProgress(null);
      setResultMsg({ ok: false, text: e instanceof Error ? e.message : "فشل الاستيراد" });
    }
  }

  async function handleLinksImport(e: React.FormEvent) {
    e.preventDefault();
    setResultMsg(null);
    const lines = linksText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!subjectId || lines.length === 0) return;

    if (isDemo) {
      setResultMsg({ ok: true, text: `معاينة تجريبية: جاهز لإضافة ${lines.length} رابط.` });
      return;
    }

    let added = 0;
    try {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const parts = line.split("|").map((p) => p.trim());
        const url = parts.length > 1 ? parts[1] : parts[0];
        const title = parts.length > 1 ? parts[0] : `ملزمة / منشور ${i + 1}`;

        if (!/^https?:\/\//i.test(url)) {
          throw new Error(`الرابط في السطر ${i + 1} غير صالح: ${url}`);
        }

        const lec = await adminCreateLectureForImport({
          subject_id: subjectId,
          title,
          week: i + 1 <= 40 ? i + 1 : null,
          is_practical: isPractical,
        });
        if (lec.error || !lec.lectureId) throw new Error(lec.error ?? "تعذر إنشاء المحاضرة");

        const saveRes = await adminSaveImportedFiles(subjectId, [
          {
            lecture_id: lec.lectureId,
            storage_path: null,
            external_url: url,
            file_name: title,
            mime_type: "text/uri-list",
            size_bytes: null,
          },
        ]);
        if (saveRes.error) throw new Error(saveRes.error);
        added++;
      }

      setLinksText("");
      setResultMsg({ ok: true, text: `تمت إضافة ${added} رابط تيليغرام/خارجي بنجاح ✓` });
      router.refresh();
    } catch (err) {
      setResultMsg({ ok: false, text: err instanceof Error ? err.message : "فشل إضافة الروابط" });
    }
  }

  return (
    <div className="space-y-6">
      {/* اختيار المرحلة والمادة المستهدفة */}
      <Card className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label">المرحلة الدراسية</label>
          <select
            value={stageId}
            onChange={(e) => handleStageChange(Number(e.target.value))}
            className="input"
          >
            {stages.map((st) => (
              <option key={st.id} value={st.id}>{st.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">المادة</label>
          <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="input">
            {stageSubjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}{sub.name_en ? ` — ${sub.name_en}` : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">النوع</label>
          <select
            value={isPractical ? "practical" : "theory"}
            onChange={(e) => setIsPractical(e.target.value === "practical")}
            className="input"
          >
            <option value="theory">نظري</option>
            <option value="practical">عملي / سريري</option>
          </select>
        </div>
      </Card>

      {/* التبويبات */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "bulk", label: "رفع ملفات متعددة دفعة واحدة", icon: Upload },
            { id: "telegram", label: "استيراد مجلد تصدير تيليغرام", icon: FolderUp },
            { id: "links", label: "إضافة روابط تيليغرام / Drive", icon: Link2 },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition",
              tab === id
                ? "bg-brand-600 text-white shadow-soft"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50",
            )}
          >
            <Icon className="size-4" />
            {label}
          </button>
        ))}
      </div>

      {progress && (
        <Card className="border-brand-200 bg-brand-50">
          <div className="mb-2 flex justify-between text-sm font-semibold text-brand-900">
            <span>{progress.text}</span>
            <span>{Math.round((progress.current / progress.total) * 100)}%</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-white">
            <div
              className="h-full bg-brand-600 transition-all"
              style={{ width: `${(progress.current / progress.total) * 100}%` }}
            />
          </div>
        </Card>
      )}

      {resultMsg && (
        <div
          className={cn(
            "flex items-center gap-2 rounded-2xl border p-4 text-sm font-semibold",
            resultMsg.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800",
          )}
        >
          <CheckCircle2 className="size-5 shrink-0" />
          {resultMsg.text}
        </div>
      )}

      {/* 1. رفع ملفات متعددة */}
      {tab === "bulk" && (
        <Card className="space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/40 p-10 text-center transition hover:border-brand-400">
            <Upload className="size-10 text-brand-600" />
            <span className="mt-3 text-base font-bold text-slate-900">
              اسحب كل ملازم المادة هنا دفعة واحدة (PDF، PowerPoint، فيديو)
            </span>
            <span className="mt-1 text-xs text-slate-500">
              سيُنشئ النظام محاضرة مستقلة لكل ملف باسمه تلقائياً
            </span>
            <input
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  setBulkFiles((prev) => [...prev, ...Array.from(e.target.files!)]);
                }
              }}
            />
          </label>

          {bulkFiles.length > 0 && (
            <>
              <div className="max-h-60 space-y-1.5 overflow-y-auto">
                {bulkFiles.map((f, idx) => (
                  <div
                    key={`${f.name}-${idx}`}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2 text-sm"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <FileText className="size-4 shrink-0 text-brand-600" />
                      <span className="truncate font-medium">{cleanTitleFromFilename(f.name)}</span>
                      <Badge tone="slate">{f.name.split(".").pop()?.toUpperCase()}</Badge>
                    </span>
                    <button
                      type="button"
                      onClick={() => setBulkFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="cursor-pointer text-red-500 hover:text-red-700"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
              <Button size="lg" className="w-full" onClick={handleBulkUpload} disabled={!!progress}>
                <Upload className="size-4" />
                رفع ونشر {bulkFiles.length} ملزمة الآن
              </Button>
            </>
          )}
        </Card>
      )}

      {/* 2. استيراد تصدير تيليغرام */}
      {tab === "telegram" && (
        <Card className="space-y-5">
          <div className="rounded-2xl bg-brand-50/70 p-4 text-sm leading-7 text-slate-700">
            <p className="font-bold text-brand-900">كيف تستورد قناة تيليغرام كاملة بضغطة واحدة؟</p>
            <ol className="mt-1 list-decimal pr-5 text-xs leading-6">
              <li>من تطبيق <strong>Telegram Desktop</strong> افتح القناة الخاصة بكم ← الثلاث نقاط أعلى اليمين ← <strong>Export chat history</strong>.</li>
              <li>اختر تنسيق <strong>JSON</strong> (أو أبقِ تنزيل الملفات مفعلاً) واحفظ المجلد على جهازك.</li>
              <li>اضغط الزر أدناه واختر المجلد المصدَّر — وسيرفع الموقع كل الملازم بعناوينها تلقائياً!</li>
            </ol>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand-200 bg-slate-50 p-8 text-center hover:border-brand-400">
            <FolderUp className="size-9 text-brand-600" />
            <span className="mt-2 font-bold text-slate-900">اختر مجلد تصدير تيليغرام</span>
            <input
              type="file"
              webkitdirectory=""
              multiple
              className="hidden"
              onChange={(e) => handleTelegramFolderSelect(e.target.files)}
            />
          </label>

          {tgItems.length > 0 && (
            <div className="space-y-3">
              <p className="text-sm font-bold text-slate-900">
                تم العثور على {tgItems.length} ملف جاهز للاستيراد:
              </p>
              <div className="max-h-64 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 p-2">
                {tgItems.map((it) => (
                  <label
                    key={it.id}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <input
                        type="checkbox"
                        checked={it.selected}
                        onChange={() =>
                          setTgItems((prev) =>
                            prev.map((x) => (x.id === it.id ? { ...x, selected: !x.selected } : x)),
                          )
                        }
                        className="size-4 accent-brand-600"
                      />
                      <span className="truncate font-medium">{it.title}</span>
                    </span>
                    <span className="shrink-0 text-xs text-slate-400">{it.fileName}</span>
                  </label>
                ))}
              </div>
              <Button size="lg" className="w-full" onClick={handleTelegramImport} disabled={!!progress}>
                <Send className="size-4" />
                استيراد الملفات المحددة إلى المادة
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* 3. استيراد روابط */}
      {tab === "links" && (
        <Card>
          <form onSubmit={handleLinksImport} className="space-y-4">
            <div>
              <label className="label">ألصق روابط تيليغرام أو Google Drive (رابط في كل سطر)</label>
              <p className="mb-2 text-xs text-slate-500">
                يمكنك كتابة العنوان قبل الرابط مفصولاً بـ <code>|</code>، مثال:
                <br />
                <code dir="ltr">المحاضرة الأولى | https://t.me/c/4290894362/154</code>
              </p>
              <textarea
                rows={6}
                dir="ltr"
                required
                value={linksText}
                onChange={(e) => setLinksText(e.target.value)}
                placeholder={"المحاضرة الأولى | https://t.me/c/4290894362/154\nالمحاضرة الثانية | https://t.me/c/4290894362/155"}
                className="input text-right font-mono text-xs"
              />
            </div>
            <Button type="submit" size="lg" className="w-full">
              <Link2 className="size-4" />
              إضافة الروابط للمادة
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
