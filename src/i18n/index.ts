import "server-only";
import { cookies, headers } from "next/headers";
import { bindT, formats, fromAcceptLanguage, LOCALES, type Locale } from "./core";
import { DICT, type MessageKey } from "./dict";

export type { Locale } from "./core";
export type { MessageKey } from "./dict";
export const LOCALE_COOKIE = "roamly_locale";

/** The family's chosen language (cookie, set from the account at sign-in), else the browser's, else English. */
export async function getLocale(): Promise<Locale> {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value as Locale | undefined;
  if (c && LOCALES.includes(c)) return c;
  return fromAcceptLanguage((await headers()).get("accept-language"));
}

export async function getT() {
  const locale = await getLocale();
  const t = bindT(locale);
  return {
    locale,
    f: formats(locale),
    /** English source strings, or the older named keys (nav.*, landing.*, login.*). */
    t: (k: MessageKey | (string & {}), vars?: Record<string, string | number>) => (k in DICT[locale] ? DICT[locale][k as MessageKey] : t(k, vars)),
  };
}
