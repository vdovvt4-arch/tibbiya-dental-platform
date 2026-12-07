"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="grid min-h-screen place-items-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-4xl">⚠️</p>
        <h1 className="mt-4 text-xl font-bold text-slate-900">حدث خطأ غير متوقع</h1>
        <p className="mt-2 text-sm text-slate-500">
          يمكنك إعادة المحاولة أو العودة للصفحة الرئيسية.
        </p>
        <div className="mt-6 flex gap-2">
          <Button onClick={reset} className="flex-1">
            <RefreshCw className="size-4" />
            إعادة المحاولة
          </Button>
          <Link href="/" className={buttonClass("white", "md", "flex-1")}>
            الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}
