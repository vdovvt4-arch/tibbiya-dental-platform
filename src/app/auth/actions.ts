"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DEMO_COOKIE } from "@/lib/demo";

export async function signOut() {
  const cookieStore = await cookies();
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" }).catch(() => {});
  for (const cookie of cookieStore.getAll()) {
    if (cookie.name === DEMO_COOKIE || cookie.name.startsWith("sb-")) {
      cookieStore.delete(cookie.name);
    }
  }
  redirect("/");
}
