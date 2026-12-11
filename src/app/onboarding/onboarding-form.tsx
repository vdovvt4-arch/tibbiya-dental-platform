"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, GraduationCap, Plus, Presentation, ScanBarcode, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { academicTitles, sections } from "@/lib/site";
import type { Stage, Subject } from "@/lib/types";
import { completeOnboarding, type OnboardingState } from "./actions";

type Row = { key: number; stage: number; name: string; courseType: "theory" | "practical" };

export function OnboardingForm({
  defaultName,
  defaultPhone = "",
  defaultUniversityId = "",
  defaultStageId = 1,
  defaultStudyType = "صباحي",
  stages,
  subjects,
}: {
  defaultName: string;
  defaultPhone?: string;
  defaultUniversityId?: string;
  defaultStageId?: number;
  defaultStudyType?: "صباحي" | "مسائي";
  stages: Stage[];
  subjects: Subject[];
}) {
  const [role, setRole] = useState<"student" | "teacher">("student");
  const [rows, setRows] = useState<Row[]>([{ key: 1, stage: 1, name: "", courseType: "theory" }]);
  const [universityId, setUniversityId] = useState(defaultUniversityId);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, action, pending] = useActionState<OnboardingState, FormData>(completeOnboarding, undefined);

  useEffect(() => {
    if (!scanning) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    async function startScan() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const BarcodeDetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => {
              detect: (src: HTMLVideoElement) => Promise<{ rawValue?: string }[]>;
            };
          }
        ).BarcodeDetector;

        if (!BarcodeDetectorCtor) {
          setScanError("متصفحك لا يدعم المسح التلقائي للباركود — يمكنك كتابة الرقم يدوياً.");
          return;
        }
        const detector = new BarcodeDetectorCtor({
          formats: ["code_128", "code_39", "ean_13", "codabar", "itf"],
        });
        timer = setInterval(async () => {
          if (!videoRef.current || cancelled) return;
          try {
            const found = await detector.detect(videoRef.current);
            const val = found[0]?.rawValue?.trim();
            if (val) {
              setUniversityId(val);
              setScanning(false);
            }
          } catch {
            // تجاهل أخطاء الإطار الفردية
          }
        }, 350);
      } catch {
        setScanError("تعذر فتح الكاميرا — يرجى كتابة رقم الهوية يدوياً.");
      }
    }
    void startScan();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [scanning]);

  const updateRow = (key: number, patch: Partial<Row>) =>
    setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  return (
    <form action={action} className="space-y-8">
      <input type="hidden" name="role" value={role} />

      {/* نوع الحساب */}
      <div>
        <p className="label">نوع الحساب</p>
        <div className="grid grid-cols-2 gap-3">
          {(
            [
              { v: "student", t: "طالب", d: "أتابع محاضراتي ودرجاتي", Icon: GraduationCap },
              { v: "teacher", t: "أستاذ", d: "أنشر المحاضرات وأدير المادة", Icon: Presentation },
            ] as const
          ).map(({ v, t, d, Icon }) => (
            <button
              type="button"
              key={v}
              onClick={() => setRole(v)}
              className={cn(
                "flex flex-col items-start gap-2 rounded-2xl border-2 p-4 text-right transition cursor-pointer",
                role === v ? "border-brand-600 bg-brand-50" : "border-slate-200 hover:border-brand-200",
              )}
            >
              <Icon className={cn("size-7", role === v ? "text-brand-600" : "text-slate-400")} />
              <span className="font-bold text-slate-900">{t}</span>
              <span className="text-xs text-slate-500">{d}</span>
            </button>
          ))}
        </div>
      </div>

      {/* الاسم */}
      <div className="grid gap-4 sm:grid-cols-3">
        {role === "teacher" && (
          <div>
            <label className="label" htmlFor="academic_title">اللقب العلمي</label>
            <select id="academic_title" name="academic_title" className="input">
              <option value="">— اختر —</option>
              {academicTitles.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
        )}
        <div className={role === "teacher" ? "sm:col-span-2" : "sm:col-span-3"}>
          <label className="label" htmlFor="full_name">الاسم الكامل</label>
          <input id="full_name" name="full_name" required minLength={3} defaultValue={defaultName} className="input" />
        </div>
        <div className="sm:col-span-3">
          <label className="label" htmlFor="phone">
            رقم الهاتف {role === "student" ? <span className="text-rose-600">(مطلوب للطلبة)</span> : "(اختياري)"}
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            dir="ltr"
            required={role === "student"}
            defaultValue={defaultPhone}
            placeholder="0770 000 0000"
            className="input text-right"
          />
        </div>
      </div>

      {role === "student" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="stage_id">المرحلة</label>
            <select id="stage_id" name="stage_id" required defaultValue={defaultStageId} className="input">
              {stages.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="section">الشعبة</label>
            <select id="section" name="section" className="input">
              {sections.map((s) => (
                <option key={s} value={s}>شعبة {s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="study_type">الدراسة</label>
            <select id="study_type" name="study_type" defaultValue={defaultStudyType} className="input">
              <option value="صباحي">صباحي</option>
              <option value="مسائي">مسائي</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="university_id">رقم الهوية الجامعية (مثال: 25101138)</label>
            <div className="flex gap-2">
              <input
                id="university_id"
                name="university_id"
                dir="ltr"
                value={universityId}
                onChange={(e) => setUniversityId(e.target.value)}
                placeholder="25101138"
                className="input flex-1 text-right"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setScanError(null);
                  setScanning((s) => !s);
                }}
                title="مسح باركود الهوية"
              >
                <ScanBarcode className="size-4" />
                <span className="hidden sm:inline">مسح الهوية</span>
              </Button>
            </div>
            {scanError && <p className="mt-1 text-xs text-amber-600">{scanError}</p>}
          </div>
          {scanning && (
            <div className="sm:col-span-2 rounded-2xl border border-brand-200 bg-slate-950 p-3 text-white">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-cyan-300">
                  <Camera className="size-4" /> وجّه الكاميرا نحو باركود بطاقتك الجامعية
                </span>
                <button
                  type="button"
                  onClick={() => setScanning(false)}
                  className="cursor-pointer rounded-lg bg-white/10 p-1 hover:bg-white/20"
                >
                  <X className="size-4" />
                </button>
              </div>
              <video ref={videoRef} playsInline muted className="h-44 w-full rounded-xl object-cover" />
            </div>
          )}
        </div>
      ) : (
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="label mb-0">المواد التي تدرّسها (يدعم مادتين فأكثر)</p>
              <p className="text-xs text-slate-500">
                يمكنك إضافة مادتين مختلفتين أو إضافة النظري والعملي لنفس المادة — وإذا لم تكن موجودة تُضاف تلقائياً.
              </p>
            </div>
            <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700">
              {rows.length} {rows.length === 1 ? "مادة" : "مواد"}
            </span>
          </div>
          <div className="space-y-3">
            {rows.map((row, idx) => (
              <div key={row.key} className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-2.5">
                <p className="mb-1.5 text-[11px] font-bold text-slate-500">المادة {idx + 1}</p>
                <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                  <select
                    name="subject_stage"
                    value={row.stage}
                    onChange={(e) => updateRow(row.key, { stage: Number(e.target.value) })}
                    className="input w-36 shrink-0"
                  >
                    {stages.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  <select
                    name="subject_type"
                    value={row.courseType}
                    onChange={(e) => updateRow(row.key, { courseType: e.target.value === "practical" ? "practical" : "theory" })}
                    className="input w-28 shrink-0"
                  >
                    <option value="theory">نظري</option>
                    <option value="practical">عملي</option>
                  </select>
                  <input
                    name="subject_name"
                    list={`subjects-${row.stage}`}
                    value={row.name}
                    onChange={(e) => updateRow(row.key, { name: e.target.value })}
                    placeholder="مثال: التعويضات (نظري)"
                    className="input"
                  />
                  {rows.length > 1 && (
                    <Button type="button" variant="danger" size="md" className="px-3"
                      onClick={() => setRows((r) => r.filter((x) => x.key !== row.key))} aria-label="حذف">
                      <Trash2 className="size-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
          {rows.length < 10 && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" variant="secondary" size="sm"
                onClick={() => setRows((r) => [...r, { key: Date.now(), stage: r.at(-1)?.stage ?? 1, name: "", courseType: "theory" }])}>
                <Plus className="size-4" /> {rows.length === 1 ? "أدرّس مادة ثانية (+)" : "إضافة مادة أخرى"}
              </Button>
              {rows.length === 1 && rows[0].name.trim().length >= 2 && (
                <Button
                  type="button"
                  variant="white"
                  size="sm"
                  onClick={() =>
                    setRows((r) => [
                      ...r,
                      {
                        key: Date.now() + 1,
                        stage: r[0].stage,
                        name: r[0].name,
                        courseType: r[0].courseType === "theory" ? "practical" : "theory",
                      },
                    ])
                  }
                >
                  <Plus className="size-4" /> إضافة الجانب {rows[0].courseType === "theory" ? "العملي" : "النظري"} لنفس المادة
                </Button>
              )}
            </div>
          )}
          {stages.map((s) => (
            <datalist key={s.id} id={`subjects-${s.id}`}>
              {subjects.filter((x) => x.stage_id === s.id).map((x) => (
                <option key={x.id} value={x.name} />
              ))}
            </datalist>
          ))}
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            ⏳ سيكون حسابك بانتظار موافقة <strong>العمادة</strong> قبل أن تتمكن من النشر.
          </p>
        </div>
      )}

      <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm">
        <input type="checkbox" name="accept_policy" required className="mt-1 size-4 accent-brand-600" />
        <span className="leading-6 text-slate-600">
          قرأت وأوافق على{" "}
          <Link href="/policy" target="_blank" className="font-semibold text-brand-600 hover:underline">
            سياسة الاستخدام والخصوصية
          </Link>{" "}
          الخاصة بمنصة طبية.
        </span>
      </label>

      {state?.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "جارٍ الحفظ..." : "إكمال التسجيل"}
      </Button>
    </form>
  );
}
