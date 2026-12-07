import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Logo } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { PolicyContent } from "@/components/policy-content";

export const metadata: Metadata = { title: "تحديث سياسة الاستخدام" };

async function accept() {
  "use server";
  const supabase = await createClient();
  await supabase.rpc("accept_current_policy");
  redirect("/dashboard");
}

/** تظهر تلقائياً عندما تُنشر نسخة جديدة من السياسة ولم يوافق عليها المستخدم بعد */
export default async function PolicyAcceptPage() {
  const { supabase, user, profile } = await getCurrentUser();
  if (!user) redirect("/login");
  if (!profile?.onboarded) redirect("/onboarding");
  const { data: accepted } = await supabase.rpc("has_accepted_current_policy");
  if (accepted) redirect("/dashboard");

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-4xl px-6 py-10">
        <Logo />
        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
          <p className="font-bold">تم تحديث سياسة الاستخدام 📜</p>
          <p className="mt-1 text-sm">يرجى مراجعة النسخة الجديدة والموافقة عليها للمتابعة.</p>
        </div>
        <div className="mt-8">
          <PolicyContent role={profile.role} />
        </div>
        <form action={accept} className="sticky bottom-4 mt-8">
          <Button type="submit" size="lg" className="w-full">قرأت السياسة وأوافق عليها</Button>
        </form>
      </div>
    </div>
  );
}
