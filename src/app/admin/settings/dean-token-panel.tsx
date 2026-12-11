"use client";

import { useActionState, useState } from "react";
import { Check, Copy, KeyRound, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card } from "@/components/ui/card";
import {
  rotateDeanCardTokenAction,
  type DeanTokenRotateState,
} from "./actions";

const initialState: DeanTokenRotateState = {};

export function DeanTokenPanel({
  lastUpdated,
}: {
  lastUpdated: string | null;
}) {
  const [state, formAction, pending] = useActionState(rotateDeanCardTokenAction, initialState);
  const [copied, setCopied] = useState<"token" | "password" | null>(null);

  async function copyText(text: string, which: "token" | "password") {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(which);
      setTimeout(() => setCopied(null), 2000);
    } catch {}
  }

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <KeyRound className="size-5 text-brand-600" />
          التوكن المشفّر لدخول العمادة
        </h2>
        <Badge tone="green">
          <ShieldCheck className="ml-1 inline size-3.5" />
          AES-256-GCM + scrypt
        </Badge>
      </div>

      <p className="mt-1 text-xs leading-5 text-slate-500">
        حساب العمادة معزول بالكامل ولا يرتبط بأي بريد شخصي. يمكنك إدخال التوكن المشفر في تبويب
        <span className="font-bold text-slate-700"> «البطاقة الجامعية» </span>
        مع كلمة مرور العمادة للدخول المباشر إلى هذه اللوحة، أو تدويرهما هنا متى شئت.
      </p>

      {lastUpdated && (
        <p className="mt-2 text-[11px] font-medium text-slate-400">
          آخر تحديث للتوكن المشفر: {new Date(lastUpdated).toLocaleString("ar-IQ")}
        </p>
      )}

      {state.error && (
        <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          {state.error}
        </p>
      )}

      {state.newToken && (
        <div className="mt-3 space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs">
          <p className="font-bold text-emerald-900">
            تم توليد توكن عمادة مشفر جديد بنجاح ✓ (يظهر مرة واحدة فقط — احفظه الآن):
          </p>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 font-mono text-slate-900">
            <span dir="ltr" className="select-all font-bold tracking-wider">
              {state.newToken}
            </span>
            <button
              type="button"
              onClick={() => void copyText(state.newToken!, "token")}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-100 px-2 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-200"
            >
              {copied === "token" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied === "token" ? "تم النسخ" : "نسخ التوكن"}
            </button>
          </div>
          {state.passwordUpdated && (
            <p className="text-[11px] font-semibold text-emerald-800">
              تم تحديث كلمة مرور العمادة الجديدة أيضاً.
            </p>
          )}
        </div>
      )}

      <form action={formAction} className="mt-4 space-y-3">
        <div>
          <label className="label text-xs">تحديث كلمة مرور العمادة (اختياري)</label>
          <input
            name="new_password"
            type="password"
            dir="ltr"
            minLength={10}
            placeholder="اتركه فارغاً للإبقاء على كلمة المرور الحالية، أو أدخل 10+ رموز"
            className="input text-xs"
          />
        </div>
        <Button type="submit" variant="primary" size="sm" disabled={pending}>
          <RefreshCw className={`size-4 ${pending ? "animate-spin" : ""}`} />
          {pending ? "جارٍ التوليد والتشفير..." : "توليد توكن مشفّر جديد وحفظه"}
        </Button>
      </form>
    </Card>
  );
}
