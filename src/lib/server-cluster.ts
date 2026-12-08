import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";

let rrIndex = 0;

/**
 * قائمة خوادم القراءة المتاحة لتوزيع الحمل (الخادم الأساسي + أي نسخ قراءة إضافية)
 */
export function getReadClusterUrls(): string[] {
  const primary = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const replicasRaw = process.env.NEXT_PUBLIC_SUPABASE_READ_REPLICAS ?? "";
  const replicas = replicasRaw
    .split(",")
    .map((u) => u.trim())
    .filter((u) => u.startsWith("https://"));

  const all = [primary, ...replicas].filter((u): u is string => Boolean(u));
  return Array.from(new Set(all));
}

/** اختيار خادم قراءة بنظام توزيع الحمل الدائري (Round-Robin) */
export function pickReadServerUrl(): string {
  const urls = getReadClusterUrls();
  if (urls.length === 0) return process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const chosen = urls[rrIndex % urls.length];
  rrIndex = (rrIndex + 1) % urls.length;
  return chosen;
}

/**
 * تنفيذ استعلام قراءة مع توزيع الحمل والتحويل التلقائي للخادم الأساسي عند تعذر أحد الخوادم
 */
export async function runWithReadFailover<T>(
  fn: (client: SupabaseClient) => Promise<T>,
): Promise<T> {
  const urls = getReadClusterUrls();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

  const startIdx = urls.length > 0 ? rrIndex % urls.length : 0;
  rrIndex = (rrIndex + 1) % Math.max(urls.length, 1);

  const ordered =
    urls.length > 1 ? [...urls.slice(startIdx), ...urls.slice(0, startIdx)] : urls;

  let lastError: unknown;
  for (const url of ordered) {
    try {
      const client = createSupabaseClient(url, key, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      return await fn(client);
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("All read cluster nodes failed");
}

/** استخراج رمز عقدة السيرفر الموزعة من ترويسة Vercel */
export function parseEdgeNodeId(vercelIdHeader: string | null): string {
  if (!vercelIdHeader) return "edge-local";
  const firstSegment = vercelIdHeader.split("::")[0] ?? "";
  const pop = firstSegment.split("-")[0] ?? "";
  return pop || "edge-global";
}
