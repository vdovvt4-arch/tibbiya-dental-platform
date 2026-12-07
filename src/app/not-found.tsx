import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo, FrdBadge } from "@/components/brand";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-b from-brand-50 to-slate-50 p-6">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <Logo className="justify-center" />
        <p className="mt-8 text-6xl font-black text-brand-600">404</p>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">الصفحة غير موجودة</h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          يبدو أن الرابط الذي فتحته غير صحيح أو تم نقل الصفحة.
        </p>
        <Link href="/" className={buttonClass("primary", "md", "mt-6 w-full")}>
          <ArrowRight className="size-4" />
          العودة إلى الرئيسية
        </Link>
        <FrdBadge className="mt-6 justify-center" />
      </div>
    </div>
  );
}
