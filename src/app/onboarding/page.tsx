import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { Logo, FrdBadge } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { Card } from "@/components/ui/card";
import { OnboardingForm } from "./onboarding-form";
import type { Stage, Subject } from "@/lib/types";

export const metadata: Metadata = { title: "إكمال الحساب" };

export default async function OnboardingPage() {
  const { supabase, user, profile } = await getCurrentUser();
  if (!user) redirect("/login");
  if (profile?.onboarded) redirect("/dashboard");

  const [{ data: stages }, { data: subjects }] = await Promise.all([
    supabase.from("stages").select("id, name").order("id"),
    supabase.from("subjects").select("id, stage_id, name, has_practical, course_type").order("name"),
  ]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-50 to-slate-50">
      <div className="mx-auto max-w-2xl px-6 py-10">
        <div className="flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-3">
            <ThemeToggle showLabel />
            <FrdBadge />
          </div>
        </div>
        <Card className="mt-10 p-8">
          {(user.email || ("app_metadata" in user && user.app_metadata?.provider === "google")) && (
            <div className="mb-5 inline-flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800">
              <span>✓ تم تأكيد تسجيلك رسمياً</span>
              {user.email && !user.email.endsWith("@card.tibbiya.app") && !user.email.endsWith("@phone.tibbiya.app") && (
                <span dir="ltr" className="font-mono text-emerald-700">({user.email})</span>
              )}
            </div>
          )}
          <h1 className="text-2xl font-bold text-slate-900">لنكمل حسابك</h1>
          <p className="mt-2 mb-8 text-slate-500">خطوة واحدة فقط وتبدأ.</p>
          <OnboardingForm
            defaultName={
              profile?.full_name ??
              ((user as { user_metadata?: { full_name?: string } }).user_metadata?.full_name ?? "")
            }
            defaultPhone={
              profile?.phone ??
              ((user as { user_metadata?: { phone?: string } }).user_metadata?.phone ?? "")
            }
            defaultUniversityId={
              profile?.university_id ??
              ((user as { user_metadata?: { university_id?: string } }).user_metadata?.university_id ?? "")
            }
            defaultStageId={profile?.stage_id ?? 1}
            defaultStudyType={profile?.study_type === "مسائي" ? "مسائي" : "صباحي"}
            stages={(stages ?? []) as Stage[]}
            subjects={(subjects ?? []) as Subject[]}
          />
        </Card>
      </div>
    </div>
  );
}
