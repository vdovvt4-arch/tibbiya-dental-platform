import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { GOOGLE_RESET_COOKIE, verifyGoogleResetProofToken } from "@/lib/google-reset-proof";

export const dynamic = "force-dynamic";

export async function GET() {
  const cookieStore = await cookies();
  const raw = cookieStore.get(GOOGLE_RESET_COOKIE)?.value;
  const verified = verifyGoogleResetProofToken(raw);

  if (!verified.valid) {
    return NextResponse.json({ verified: false, email: null }, { headers: { "Cache-Control": "no-store" } });
  }

  return NextResponse.json(
    { verified: true, email: verified.email },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(GOOGLE_RESET_COOKIE);
  return res;
}
