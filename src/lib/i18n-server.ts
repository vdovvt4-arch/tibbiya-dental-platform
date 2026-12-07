import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, type Lang } from "@/lib/i18n";

export async function getServerLang(): Promise<Lang> {
  const store = await cookies();
  const val = store.get(LANG_COOKIE)?.value;
  return val === "en" ? "en" : "ar";
}
