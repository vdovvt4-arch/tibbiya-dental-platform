export interface PasswordCheckResult {
  valid: boolean;
  score: number;
  label: string;
  color: string;
  firstError: string | null;
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasDigit: boolean;
    hasSymbol: boolean;
    notCommon: boolean;
    noPersonalInfo: boolean;
  };
}

const COMMON_WEAK_PASSWORDS = new Set([
  "123456",
  "12345678",
  "123456789",
  "1234567890",
  "password",
  "password1",
  "password123",
  "qwerty123",
  "abc12345",
  "11111111",
  "00000000",
  "aabbccdd",
  "student123",
  "dental123",
  "tibbiya123",
  "admin123",
  "iloveyou",
  "welcome1",
]);

export function validateStrongPassword(
  password: string,
  context?: { universityId?: string | null; email?: string | null; fullName?: string | null },
): PasswordCheckResult {
  const pw = String(password ?? "");
  const lower = pw.toLowerCase();

  const minLength = pw.length >= 8 && pw.length <= 128;
  const hasUpper = /[A-Z]/.test(pw);
  const hasLower = /[a-z]/.test(pw);
  const hasDigit = /\d/.test(pw);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(pw);
  const notCommon = pw.length > 0 && !COMMON_WEAK_PASSWORDS.has(lower);

  let noPersonalInfo = true;
  const cardId = (context?.universityId ?? "").replace(/[\s\-]/g, "").trim().toLowerCase();
  if (cardId.length >= 4 && lower.includes(cardId)) {
    noPersonalInfo = false;
  }
  const emailPrefix = (context?.email ?? "").split("@")[0]?.trim().toLowerCase() ?? "";
  if (emailPrefix.length >= 4 && !emailPrefix.startsWith("u") && lower.includes(emailPrefix)) {
    noPersonalInfo = false;
  }

  const checks = {
    minLength,
    hasUpper,
    hasLower,
    hasDigit,
    hasSymbol,
    notCommon,
    noPersonalInfo,
  };

  let passedCount = 0;
  if (minLength) passedCount++;
  if (hasUpper) passedCount++;
  if (hasLower) passedCount++;
  if (hasDigit) passedCount++;
  if (hasSymbol) passedCount++;

  const valid =
    minLength && hasUpper && hasLower && hasDigit && hasSymbol && notCommon && noPersonalInfo;

  let score = 0;
  if (pw.length > 0) {
    score = Math.min(100, Math.round((passedCount / 5) * 85) + (pw.length >= 12 ? 15 : 0));
    if (!notCommon || !noPersonalInfo) score = Math.min(score, 30);
  }

  let label = "";
  let color = "bg-slate-200";
  if (pw.length > 0) {
    if (!valid && score < 60) {
      label = "ضعيفة — استوفِ الشروط المطلوبة";
      color = "bg-rose-500";
    } else if (!valid) {
      label = "متوسطة — أضف الشرط المتبقي";
      color = "bg-amber-500";
    } else if (pw.length >= 12) {
      label = "فائقة القوة والحماية";
      color = "bg-emerald-600";
    } else {
      label = "قوية ومحمية";
      color = "bg-emerald-500";
    }
  }

  let firstError: string | null = null;
  if (pw.length > 128) firstError = "كلمة المرور يجب ألا تتجاوز 128 حرفاً.";
  else if (!minLength) firstError = "كلمة المرور يجب أن تكون 8 أحرف على الأقل.";
  else if (!hasUpper || !hasLower) firstError = "يجب أن تحتوي كلمة المرور على حرف إنجليزي كبير (A-Z) وحرف صغير (a-z).";
  else if (!hasDigit) firstError = "يجب أن تحتوي كلمة المرور على رقم واحد على الأقل (0-9).";
  else if (!hasSymbol) firstError = "يجب أن تحتوي كلمة المرور على رمز خاص واحد على الأقل (مثل ! @ # $ % & _).";
  else if (!notCommon) firstError = "كلمة المرور شائعة جداً وسهلة التخمين — اختر رمزاً أقوى.";
  else if (!noPersonalInfo) firstError = "لا تستخدم رقم الهوية الجامعية أو بريدك داخل كلمة المرور.";

  return { valid, score, label, color, firstError, checks };
}
