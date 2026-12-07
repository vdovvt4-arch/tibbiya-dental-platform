import { NextResponse } from "next/server";
import { DEMO_COOKIE } from "@/lib/demo";

export async function GET(request: Request) {
  const origin = new URL(request.url).origin;
  const res = NextResponse.redirect(`${origin}/`);
  res.cookies.delete(DEMO_COOKIE);
  return res;
}
