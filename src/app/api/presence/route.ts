import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { touchStudyPresence } from "@/lib/supabase/admin";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });

  await touchStudyPresence(user.id);
  return NextResponse.json({ ok: true });
}
