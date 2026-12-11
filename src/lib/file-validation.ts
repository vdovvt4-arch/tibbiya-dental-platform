export const ALLOWED_LECTURE_EXTENSIONS = new Set([
  "pdf",
  "pptx",
  "ppt",
  "docx",
  "doc",
  "xlsx",
  "xls",
  "csv",
  "txt",
  "md",
  "jpg",
  "jpeg",
  "png",
  "webp",
]);

export const MAX_LECTURE_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

export function getSafeLectureExt(filename: string): string {
  const parts = filename.split(".");
  if (parts.length < 2) return "";
  return parts.pop()!.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function isAllowedLectureFileName(filename: string): boolean {
  const ext = getSafeLectureExt(filename);
  return ALLOWED_LECTURE_EXTENSIONS.has(ext);
}

export function validateLectureFile(file: File): string | null {
  if (!isAllowedLectureFileName(file.name)) {
    return `نوع الملف «${file.name}» غير مسموح به. الأنواع المسموحة: PDF, Word, PowerPoint, Excel, TXT, أو صور (JPG/PNG/WebP).`;
  }
  if (file.size > MAX_LECTURE_FILE_BYTES) {
    return `حجم الملف «${file.name}» يتجاوز الحد الأقصى المسموح (25 ميجابايت).`;
  }
  return null;
}
