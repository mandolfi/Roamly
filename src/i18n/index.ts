import "server-only";
import { cookies, headers } from "next/headers";
import { DICT, LOCALES, type Locale, type MessageKey } from "./dict";

export type { Locale, MessageKey } from "./dict";
export const LOCALE_COOKIE = "roamly_locale";

export async function getLocale(): Promise<Locale> {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value as Locale | undefined;
  if (c && LOCALES.includes(c)) return c;
  const accept = (await headers()).get("accept-language") ?? "";
  if (accept.startsWith("de")) return "de";
  if (accept.startsWith("en")) return "en";
  return "it";
}

export async function getT() {
  const locale = await getLocale();
  return { locale, t: (k: MessageKey) => DICT[locale][k] ?? DICT.it[k] };
}
