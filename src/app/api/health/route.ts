import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

/** فحص صحة الخادم وقاعدة البيانات */
export async function GET() {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_platform_stats");

    if (error) {
      return NextResponse.json(
        { status: "degraded", app: site.nameEn, version: site.version, db: "error", error: error.message },
        { status: 503 },
      );
    }

    return NextResponse.json({
      status: "ok",
      app: site.nameEn,
      version: site.version,
      company: site.company,
      db: "connected",
      stats: data,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { status: "error", app: site.nameEn, version: site.version, message: err instanceof Error ? err.message : "unknown" },
      { status: 500 },
    );
  }
}
