import { addDays, makeDate, weekday, type ISODate } from "./dates";
import { regionByCode } from "./regions";

export type Holiday = { date: ISODate; name: string };

/** Gregorian Easter Sunday (anonymous Gregorian algorithm). */
export function easterSunday(year: number): ISODate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return makeDate(year, month, day);
}

const DE_RULES: Record<string, string[]> = {
  epiphany: ["DE-BW", "DE-BY", "DE-ST"],
  corpusChristi: ["DE-BW", "DE-BY", "DE-HE", "DE-NW", "DE-RP", "DE-SL"],
  assumption: ["DE-BY", "DE-SL"],
  reformation: ["DE-BB", "DE-HB", "DE-HH", "DE-MV", "DE-NI", "DE-SN", "DE-ST", "DE-SH", "DE-TH"],
  allSaints: ["DE-BW", "DE-BY", "DE-NW", "DE-RP", "DE-SL"],
  womensDay: ["DE-BE", "DE-MV"],
  repentance: ["DE-SN"],
  childrensDay: ["DE-TH"],
};

/** Wednesday before 23 November (Buß- und Bettag). */
function repentanceDay(year: number): ISODate {
  let d = makeDate(year, 11, 22);
  while (weekday(d) !== 3) d = addDays(d, -1);
  return d;
}

function germany(code: string, y: number, easter: ISODate): Holiday[] {
  const has = (k: string) => DE_RULES[k].includes(code);
  const h: Holiday[] = [
    { date: makeDate(y, 1, 1), name: "Capodanno" },
    { date: addDays(easter, -2), name: "Venerdì Santo" },
    { date: addDays(easter, 1), name: "Lunedì di Pasqua" },
    { date: makeDate(y, 5, 1), name: "Festa del lavoro" },
    { date: addDays(easter, 39), name: "Ascensione" },
    { date: addDays(easter, 50), name: "Lunedì di Pentecoste" },
    { date: makeDate(y, 10, 3), name: "Giorno dell'unità tedesca" },
    { date: makeDate(y, 12, 25), name: "Natale" },
    { date: makeDate(y, 12, 26), name: "Santo Stefano" },
  ];
  if (has("epiphany")) h.push({ date: makeDate(y, 1, 6), name: "Epifania" });
  if (has("womensDay")) h.push({ date: makeDate(y, 3, 8), name: "Festa della donna" });
  if (has("corpusChristi")) h.push({ date: addDays(easter, 60), name: "Corpus Domini" });
  if (has("assumption")) h.push({ date: makeDate(y, 8, 15), name: "Assunzione" });
  if (has("childrensDay")) h.push({ date: makeDate(y, 9, 20), name: "Giornata dei bambini" });
  if (has("reformation")) h.push({ date: makeDate(y, 10, 31), name: "Festa della Riforma" });
  if (has("allSaints")) h.push({ date: makeDate(y, 11, 1), name: "Ognissanti" });
  if (has("repentance")) h.push({ date: repentanceDay(y), name: "Giorno di penitenza" });
  return h;
}

function austria(y: number, easter: ISODate): Holiday[] {
  return [
    { date: makeDate(y, 1, 1), name: "Capodanno" },
    { date: makeDate(y, 1, 6), name: "Epifania" },
    { date: addDays(easter, 1), name: "Lunedì di Pasqua" },
    { date: makeDate(y, 5, 1), name: "Festa del lavoro" },
    { date: addDays(easter, 39), name: "Ascensione" },
    { date: addDays(easter, 50), name: "Lunedì di Pentecoste" },
    { date: addDays(easter, 60), name: "Corpus Domini" },
    { date: makeDate(y, 8, 15), name: "Assunzione" },
    { date: makeDate(y, 10, 26), name: "Festa nazionale" },
    { date: makeDate(y, 11, 1), name: "Ognissanti" },
    { date: makeDate(y, 12, 8), name: "Immacolata" },
    { date: makeDate(y, 12, 25), name: "Natale" },
    { date: makeDate(y, 12, 26), name: "Santo Stefano" },
  ];
}

function italy(code: string, y: number, easter: ISODate): Holiday[] {
  const h: Holiday[] = [
    { date: makeDate(y, 1, 1), name: "Capodanno" },
    { date: makeDate(y, 1, 6), name: "Epifania" },
    { date: addDays(easter, 1), name: "Lunedì dell'Angelo" },
    { date: makeDate(y, 4, 25), name: "Festa della Liberazione" },
    { date: makeDate(y, 5, 1), name: "Festa del lavoro" },
    { date: makeDate(y, 6, 2), name: "Festa della Repubblica" },
    { date: makeDate(y, 8, 15), name: "Ferragosto" },
    { date: makeDate(y, 11, 1), name: "Ognissanti" },
    { date: makeDate(y, 12, 8), name: "Immacolata" },
    { date: makeDate(y, 12, 25), name: "Natale" },
    { date: makeDate(y, 12, 26), name: "Santo Stefano" },
  ];
  // San Francesco (4 ottobre) è festa nazionale dal 2026 (legge 151/2025).
  if (y >= 2026) h.push({ date: makeDate(y, 10, 4), name: "San Francesco d'Assisi" });
  if (code === "IT-32-BZ") h.push({ date: addDays(easter, 50), name: "Lunedì di Pentecoste" });
  return h;
}

/**
 * Public holidays (days off by law) for a region and year, sorted.
 * Local patron-saint days are not included: users add them as company closures.
 */
export function publicHolidays(regionCode: string, year: number): Holiday[] {
  const region = regionByCode(regionCode);
  if (!region) return [];
  const easter = easterSunday(year);
  const list =
    region.country === "DE" ? germany(regionCode, year, easter)
    : region.country === "AT" ? austria(year, easter)
    : italy(regionCode, year, easter);
  const seen = new Map<ISODate, Holiday>();
  for (const h of list) if (!seen.has(h.date)) seen.set(h.date, h);
  return [...seen.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function holidaySet(regionCode: string, years: number[]): Set<ISODate> {
  return new Set(years.flatMap((y) => publicHolidays(regionCode, y).map((h) => h.date)));
}
