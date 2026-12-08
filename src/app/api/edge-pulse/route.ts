import { NextRequest, NextResponse } from "next/server";
import { parseEdgeNodeId } from "@/lib/server-cluster";

export const runtime = "edge";

/** نقطة فحص موزعة على شبكة Edge العالمية بأقل زمن استجابة */
export async function GET(request: NextRequest) {
  const node = parseEdgeNodeId(request.headers.get("x-vercel-id"));
  return NextResponse.json(
    {
      ok: true,
      runtime: "edge",
      node,
      timestamp: Date.now(),
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=10, stale-while-revalidate=30",
        "X-Edge-Node": node,
      },
    },
  );
}
