import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Clock, XCircle } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { Logo, FrdBadge } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { signOut } from "@/app/auth/actions";

export const metadata: Metadata = { title: "الحساب قيد المراجعة" };

export default async function PendingPage() {
  const { user, profile } = await getCurrentUser();
  if (!user) redirect("/login");
  if (!profile?.onboarded) redirect("/onboarding");
  if (profile.role !== "teacher" || profile.teacher_status === "approved") redirect("/dashboard");

  const rejected = profile.teacher_status === "rejected";

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-b from-brand-50 to-slate-50 p-6">
      <div className="w-full max-w-md text-center">
        <div className="flex items-center justify-between">
          <Logo />
          <ThemeToggle showLabel />
        </div>
        <Card className="mt-8 p-10">
          {rejected ? (
            <XCircle className="mx-auto size-16 text-red-500" />
          ) : (
            <Clock className="mx-auto size-16 animate-pulse text-brand-600" />
          )}
          <h1 className="mt-6 text-2xl font-bold text-slate-900">
            {rejected ? "لم تتم الموافقة على الحساب" : "حسابك قيد المراجعة"}
          </h1>
          <p className="mt-3 leading-7 text-slate-500">
            {rejected
              ? "يرجى مراجعة عمادة الكلية لمعرفة السبب."
              : `شكراً ${profile.full_name}. سيتم تفعيل حسابك بعد موافقة العمادة، وستصلك رسالة عند التفعيل.`}
          </p>
          <form action={signOut} className="mt-8">
            <Button variant="white" className="w-full">تسجيل الخروج</Button>
          </form>
        </Card>
        <FrdBadge className="mt-6 justify-center" />
      </div>
    </div>
  );
}
