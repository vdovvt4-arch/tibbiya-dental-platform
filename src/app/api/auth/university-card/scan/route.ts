import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkSharedRateLimit, getClientIp } from "@/lib/rate-limit";

const ALLOWED_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

export interface ScannedCardData {
  aiEnabled: boolean;
  universityId: string | null;
  fullName: string | null;
  birthYear: number | null;
  age: number | null;
  stageId: number | null;
  studyType: "صباحي" | "مسائي" | null;
  photoBox: [number, number, number, number] | null; // [ymin, xmin, ymax, xmax] 0..1000
}

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const limit = await checkSharedRateLimit(createAdminClient(), `card-scan:${ip}`, {
      limit: 15,
      windowMs: 10 * 60 * 1000,
    });
    if (!limit.allowed) {
      return NextResponse.json(
        { error: `محاولات فحص متكررة. انتظر ${limit.retryAfterSec} ثانية.` },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
      );
    }

    const formData = await request.formData();
    const file = formData.get("card") as File | null;
    if (!file || file.size <= 0) {
      return NextResponse.json({ error: "يرجى إرفاق صورة البطاقة الجامعية." }, { status: 400 });
    }
    if (!ALLOWED_MIMES.has(file.type.toLowerCase()) || file.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "صيغة الصورة يجب أن تكون JPG/PNG/WebP وبحجم أقل من 6 ميجابايت." },
        { status: 400 },
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({
        aiEnabled: false,
        universityId: null,
        fullName: null,
        birthYear: null,
        age: null,
        stageId: null,
        studyType: null,
        photoBox: null,
      } satisfies ScannedCardData);
    }

    const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    const prompt = [
      "Extract student fields from this Iraqi university student ID card (Ahl Al-Bayt University, College of Dentistry or similar).",
      "Return ONLY a valid JSON object with exact keys:",
      '- "universityId": digits/code printed next to رقم الهوية / above barcode (string or null)',
      '- "fullName": Arabic full name of the student (string or null)',
      '- "birthYear": 4-digit birth year like 2007 from محل وتاريخ الولادة (integer or null)',
      '- "stageId": integer 1..5 from المرحلة (الاولى=1, الثانية=2, الثالثة=3, الرابعة=4, الخامسة=5, or null)',
      '- "studyType": "صباحي" or "مسائي" or null',
      '- "photoBox": [ymin, xmin, ymax, xmax] normalized 0..1000 bounding box tightly around the student portrait face/photo on the card, or null if not visible.',
    ].join("\n");

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inlineData: { mimeType: file.type, data: base64 } },
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
        }),
        signal: AbortSignal.timeout(15000),
      },
    );

    if (!res.ok) {
      return NextResponse.json({
        aiEnabled: false,
        universityId: null,
        fullName: null,
        birthYear: null,
        age: null,
        stageId: null,
        studyType: null,
        photoBox: null,
      } satisfies ScannedCardData);
    }

    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json({ aiEnabled: true, universityId: null, fullName: null, birthYear: null, age: null, stageId: null, studyType: null, photoBox: null });
    }

    const parsed = JSON.parse(rawText) as Partial<ScannedCardData>;
    const currentYear = new Date().getFullYear();
    const birthYear =
      typeof parsed.birthYear === "number" && parsed.birthYear >= 1970 && parsed.birthYear <= currentYear - 15
        ? Math.round(parsed.birthYear)
        : null;

    const age = birthYear ? currentYear - birthYear : null;
    const stageId =
      typeof parsed.stageId === "number" && parsed.stageId >= 1 && parsed.stageId <= 5
        ? Math.round(parsed.stageId)
        : null;

    const photoBox =
      Array.isArray(parsed.photoBox) &&
      parsed.photoBox.length === 4 &&
      parsed.photoBox.every((n) => typeof n === "number" && n >= 0 && n <= 1000)
        ? (parsed.photoBox as [number, number, number, number])
        : null;

    return NextResponse.json({
      aiEnabled: true,
      universityId: parsed.universityId ? String(parsed.universityId).replace(/[\s\-]/g, "") : null,
      fullName: parsed.fullName ? String(parsed.fullName).trim() : null,
      birthYear,
      age,
      stageId,
      studyType: parsed.studyType === "مسائي" ? "مسائي" : parsed.studyType === "صباحي" ? "صباحي" : null,
      photoBox,
    } satisfies ScannedCardData);
  } catch {
    return NextResponse.json({ error: "تعذر قراءة بيانات البطاقة، يمكنك إدخالها يدوياً." }, { status: 500 });
  }
}
