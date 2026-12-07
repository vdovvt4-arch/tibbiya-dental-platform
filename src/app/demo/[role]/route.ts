import { NextResponse } from "next/server";
import { DEMO_COOKIE, isDemoAvailable } from "@/lib/demo";
import { dashboardPath } from "@/lib/auth";
import type { UserRole } from "@/lib/types";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ role: string }> },
) {
  const { role } = await params;
  const origin = new URL(request.url).origin;

  if (!isDemoAvailable()) {
    return NextResponse.redirect(`${origin}/login`);
  }

  const validRole: UserRole =
    role === "teacher" || role === "admin" ? role : "student";

  const res = NextResponse.redirect(`${origin}${dashboardPath[validRole]}`);
  res.cookies.set(DEMO_COOKIE, validRole, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return res;
}
