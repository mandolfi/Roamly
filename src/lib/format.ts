import { formats, msg, type Locale } from "@/i18n/core";

/** Italian-style helpers kept for code that has no locale at hand; prefer formats(locale) from @/i18n/core. */
export const fmtDay = (d: string, loc: Locale = "en") => formats(loc).day(d);
export const fmtRange = (a: string, b: string, loc: Locale = "en") => formats(loc).range(a, b);
export const fmtDate = (d: string, loc: Locale = "en") => formats(loc).date(d);

/** Labels are English source strings: show them with t(). */
export const STATUS_LABEL: Record<string, string> = {
  idea: msg("Idea"), scelto: msg("Chosen"), in_pianificazione: msg("Planning"), pianificato: msg("Planned"), prenotato: msg("Booked"), fatto: msg("Done"),
};

export const TYPE_LABEL: Record<string, string> = {
  citta: msg("City"), mare: msg("Seaside"), montagna: msg("Mountains"), roadtrip: msg("Road trip"), campeggio: msg("Camping"), altro: msg("Other"),
};
