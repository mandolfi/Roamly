/**
 * Translation core, usable on the server and in the browser.
 * Source strings are written in English in the code and are their own keys: English needs no catalog,
 * Italian and German catalogs map each English string to its translation. `{name}` placeholders are filled from vars.
 * A test fails when a string used with t() or msg() is missing from a catalog.
 */
import { de } from "./messages/de";
import { it } from "./messages/it";

export type Locale = "en" | "it" | "de";
export const LOCALES: Locale[] = ["en", "it", "de"];
export const DEFAULT_LOCALE: Locale = "en";
export const CATALOGS: Record<Exclude<Locale, "en">, Record<string, string>> = { it, de };

export type Vars = Record<string, string | number>;

/** Marks a string for translation where it is defined (labels in constants); translate it with t() when shown. */
export const msg = <S extends string>(s: S): S => s;

export function translate(locale: Locale, key: string, vars?: Vars): string {
  const s = locale === "en" ? key : CATALOGS[locale][key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

const TAG: Record<Locale, string> = { en: "en-GB", it: "it-IT", de: "de-DE" };
const MONTHS: Record<Locale, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  it: ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"],
  de: ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."],
};
const MONTHS_LONG: Record<Locale, string[]> = {
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  it: ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"],
  de: ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"],
};
const WEEKDAYS: Record<Locale, string[]> = {
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  it: ["lun", "mar", "mer", "gio", "ven", "sab", "dom"],
  de: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
};

/** Date and money formats for a locale. Dates are ISO strings (YYYY-MM-DD). */
export function formats(locale: Locale) {
  const day = (d: string) => (locale === "de" ? `${Number(d.slice(8, 10))}. ${MONTHS.de[Number(d.slice(5, 7)) - 1]}` : `${Number(d.slice(8, 10))} ${MONTHS[locale][Number(d.slice(5, 7)) - 1]}`);
  return {
    locale,
    months: MONTHS[locale],
    monthsLong: MONTHS_LONG[locale],
    weekdays: WEEKDAYS[locale],
    day,
    /** "Wed 24 Mar": the family wants to know whether it is a weekend. */
    weekdayDay: (d: string) => `${WEEKDAYS[locale][(new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7]} ${day(d)}`,
    range: (a: string, b: string) => {
      if (a === b) return day(a);
      if (a.slice(0, 7) === b.slice(0, 7)) return `${Number(a.slice(8, 10))}${locale === "de" ? "." : ""} – ${day(b)}`;
      return `${day(a)} – ${day(b)}`;
    },
    date: (d: string) => `${day(d)} ${d.slice(0, 4)}`,
    euro: (n: number) => (locale === "en" ? `€${Math.round(n).toLocaleString(TAG.en)}` : `${Math.round(n).toLocaleString(TAG[locale])} €`),
    number: (n: number) => n.toLocaleString(TAG[locale]),
  };
}

export type Formats = ReturnType<typeof formats>;

export function bindT(locale: Locale) {
  return (key: string, vars?: Vars) => translate(locale, key, vars);
}
export type T = ReturnType<typeof bindT>;

/** Picks the first supported language from an Accept-Language header; English otherwise. */
export function fromAcceptLanguage(header: string | null | undefined): Locale {
  for (const part of (header ?? "").split(",")) {
    const l = part.trim().slice(0, 2).toLowerCase();
    if (l === "en" || l === "it" || l === "de") return l;
  }
  return DEFAULT_LOCALE;
}
