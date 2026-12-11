import "server-only";
import crypto from "node:crypto";

export interface DeanTokenAppMetadata {
  dean_token_scrypt?: string;
  dean_token_aes?: string;
  dean_token_updated_at?: string;
}

const TOKEN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** يطبّع التوكن بإزالة الفراغات والشرطات وتحويله لأحرف كبيرة ثابتة */
export function normalizeDeanToken(raw: string): string {
  return raw.replace(/[\s\-_]/g, "").trim().toUpperCase();
}

function getMasterKey(): Buffer | null {
  const secret =
    process.env.DEAN_TOKEN_MASTER_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "";
  if (!secret) return null;
  return crypto.createHash("sha256").update(`tibbiya-dean-token-v1:${secret}`).digest();
}

function tokenFingerprint(normalized: string): string {
  return crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 16);
}

/** يولّد توكن عمادة مشفّر عالي العشوائية (100-bit entropy) بصيغة TBY-XXXX-XXXX-XXXX-XXXX */
export function generateDeanPasskey(): string {
  const bytes = crypto.randomBytes(20);
  let chars = "";
  for (let i = 0; i < 16; i += 1) {
    chars += TOKEN_ALPHABET[bytes[i]! % TOKEN_ALPHABET.length];
  }
  return `TBY-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}-${chars.slice(12, 16)}`;
}

/** يُنشئ سجل التحقق المشفر (scrypt + AES-256-GCM) لحفظه حصراً في app_metadata الخادمي */
export function issueEncryptedDeanTokenRecord(
  rawToken: string,
  deanUserId: string,
): DeanTokenAppMetadata | null {
  const key = getMasterKey();
  const normalized = normalizeDeanToken(rawToken);
  if (!key || normalized.length < 12) return null;

  const salt = crypto.randomBytes(16).toString("hex");
  const scryptDerived = crypto.scryptSync(normalized, salt, 64).toString("hex");

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const payload = JSON.stringify({
    v: 1,
    uid: deanUserId,
    fp: tokenFingerprint(normalized),
    issuedAt: new Date().toISOString(),
  });
  const encrypted = Buffer.concat([cipher.update(payload, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    dean_token_scrypt: `${salt}:${scryptDerived}`,
    dean_token_aes: `${iv.toString("base64url")}:${authTag.toString("base64url")}:${encrypted.toString("base64url")}`,
    dean_token_updated_at: new Date().toISOString(),
  };
}

function verifyScryptRecord(normalized: string, stored?: string): boolean {
  if (!stored) return false;
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const actual = crypto.scryptSync(normalized, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function verifyAesEnvelope(
  normalized: string,
  deanUserId: string,
  envelope?: string,
): boolean {
  const key = getMasterKey();
  if (!key || !envelope) return false;

  const parts = envelope.split(":");
  if (parts.length !== 3) return false;
  const [ivB64, tagB64, dataB64] = parts;
  if (!ivB64 || !tagB64 || !dataB64) return false;

  try {
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const encrypted = Buffer.from(dataB64, "base64url");

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString("utf8");

    const parsed = JSON.parse(decrypted) as {
      v?: number;
      uid?: string;
      fp?: string;
    };
    if (parsed.v !== 1 || parsed.uid !== deanUserId || typeof parsed.fp !== "string") {
      return false;
    }

    const expectedFp = Buffer.from(tokenFingerprint(normalized), "utf8");
    const actualFp = Buffer.from(parsed.fp, "utf8");
    if (expectedFp.length !== actualFp.length) return false;
    return crypto.timingSafeEqual(expectedFp, actualFp);
  } catch {
    return false;
  }
}

/** يتحقق بزمن ثابت (constant-time) من مطابقة التوكن لكل من scrypt و AES-256-GCM */
export function verifyEncryptedDeanToken(
  rawToken: string,
  deanUserId: string,
  appMetadata?: Record<string, unknown> | null,
): boolean {
  const normalized = normalizeDeanToken(rawToken);
  if (normalized.length < 12 || !appMetadata) return false;

  const scryptRecord =
    typeof appMetadata.dean_token_scrypt === "string"
      ? appMetadata.dean_token_scrypt
      : undefined;
  const aesRecord =
    typeof appMetadata.dean_token_aes === "string"
      ? appMetadata.dean_token_aes
      : undefined;

  const okScrypt = verifyScryptRecord(normalized, scryptRecord);
  const okAes = verifyAesEnvelope(normalized, deanUserId, aesRecord);
  return okScrypt && okAes;
}
