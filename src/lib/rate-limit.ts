import type { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

interface Bucket {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, Bucket>();

export function getClientIp(request: NextRequest): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}

/**
 * تحديد معدل الطلبات بالذاكرة السريعة (مع تنظيف دوري)
 */
export function checkRateLimit(
  key: string,
  opts: { limit: number; windowMs: number },
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();

  if (memoryBuckets.size > 2000) {
    for (const [k, b] of memoryBuckets) {
      if (b.resetAt <= now) memoryBuckets.delete(k);
    }
  }

  const existing = memoryBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    memoryBuckets.set(key, { count: 1, resetAt: now + opts.windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, opts.limit - 1),
      retryAfterSec: Math.ceil(opts.windowMs / 1000),
    };
  }

  if (existing.count >= opts.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, opts.limit - existing.count),
    retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

/**
 * محدّد معدل الطلبات الموزّع المشترك عبر قاعدة البيانات (`consume_rate_limit`) مع حراسة محلية احتياطية
 */
export async function checkSharedRateLimit(
  admin: SupabaseClient | null,
  key: string,
  opts: { limit: number; windowMs: number },
): Promise<{ allowed: boolean; remaining: number; retryAfterSec: number }> {
  const mem = checkRateLimit(key, opts);
  if (!mem.allowed || !admin) return mem;

  try {
    const { data, error } = await admin.rpc("consume_rate_limit", {
      p_key: key,
      p_limit: opts.limit,
      p_window_ms: opts.windowMs,
    });
    if (!error && data && typeof data === "object") {
      const parsed = data as { allowed?: boolean; remaining?: number; retryAfterSec?: number };
      if (typeof parsed.allowed === "boolean") {
        return {
          allowed: parsed.allowed,
          remaining: Number(parsed.remaining ?? 0),
          retryAfterSec: Number(parsed.retryAfterSec ?? mem.retryAfterSec),
        };
      }
    }
  } catch {
    // السقوط الآمن لحد الذاكرة المحلي إذا لم تكن الدالة مطبقة بعد
  }

  return mem;
}
