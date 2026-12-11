import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export const GOOGLE_RESET_COOKIE = "tibbiya_google_reset";

function getSigningSecret(): string | null {
  return (
    process.env.GOOGLE_RESET_SECRET ||
    process.env.QR_SIGNING_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    null
  );
}

interface ResetProofPayload {
  email: string;
  uid: string;
  purpose?: "signup" | "reset";
  exp: number;
}

export function createGoogleResetProofToken(
  email: string,
  uid: string,
  ttlMs = 15 * 60 * 1000,
  purpose: "signup" | "reset" = "reset",
): string | null {
  const secret = getSigningSecret();
  const cleanEmail = email.trim().toLowerCase();
  if (!secret || !cleanEmail || !uid) return null;

  const payload: ResetProofPayload = {
    email: cleanEmail,
    uid,
    purpose,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", secret).update(encoded).digest("hex");
  return `${encoded}.${sig}`;
}

export function verifyGoogleResetProofToken(
  token: string | undefined | null,
): { valid: true; email: string; uid: string; purpose: "signup" | "reset" } | { valid: false } {
  const secret = getSigningSecret();
  if (!secret || !token || !token.includes(".")) return { valid: false };

  const [encoded, sig] = token.split(".");
  if (!encoded || !sig || !/^[0-9a-f]{64}$/i.test(sig)) return { valid: false };

  const expected = createHmac("sha256", secret).update(encoded).digest("hex");
  try {
    const a = Buffer.from(sig, "hex");
    const b = Buffer.from(expected, "hex");
    if (a.length !== b.length || !timingSafeEqual(a, b)) return { valid: false };

    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<ResetProofPayload>;
    if (!parsed.email || !parsed.uid || typeof parsed.exp !== "number") return { valid: false };
    if (parsed.exp < Date.now()) return { valid: false };

    return {
      valid: true,
      email: parsed.email.toLowerCase(),
      uid: parsed.uid,
      purpose: parsed.purpose === "signup" ? "signup" : "reset",
    };
  } catch {
    return { valid: false };
  }
}
