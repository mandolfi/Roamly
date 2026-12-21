import { addDays, eachDate, weekday } from "../dates";
import type {
  AdultAvailability,
  CalendarConfidence,
  CalendarEvent,
  HouseholdCalendar,
  SchoolCalendar,
} from "../types";
import { germanSchoolEventsForRegion2027 } from "./germany-school-2027";

/**
 * Rule-based public-holiday calendars for the Roamly launch markets
 * (DE, IT, AT, CH, NL), years 2026-2028.
 *
 * Dates are computed from deterministic rules (fixed dates, Easter computus,
 * weekday rules) rather than scraped tables, so every event can carry its
 * source and confidence. National holidays are "high" confidence; regional,
 * cantonal and patron-saint entries that vary locally are "medium" and say
 * so in `note`. Nothing here is a legal guarantee: employers and schools
 * follow their local calendar.
 *
 * School holidays are only returned where we hold a verified dataset in the
 * repo (Germany 2027, KMK). Everywhere else `supported:false` is returned
 * explicitly instead of inventing official dates.
 */

export type MarketCountryCode = "DE" | "IT" | "AT" | "CH" | "NL";

export interface RegionInfo {
  code: string;
  name: string;
}

export interface SupportedMarket {
  countryCode: MarketCountryCode;
  countryName: string;
  regions: RegionInfo[];
  /** Inclusive [firstYear, lastYear] for rule-computed public holidays. */
  publicHolidayYears: [number, number];
  /** Human-readable school-holiday coverage; see getSchoolHolidays. */
  schoolHolidayCoverage: string;
}

export interface CalendarResult {
  events: CalendarEvent[];
  supported: boolean;
  sourceName: string;
  sourceUrl?: string;
  verifiedAt?: string;
  confidence: CalendarConfidence;
  note: string;
}

const REGIONS: Record<MarketCountryCode, RegionInfo[]> = {
  DE: [
    { code: "DE-BW", name: "Baden-Württemberg" }, { code: "DE-BY", name: "Bavaria" },
    { code: "DE-BE", name: "Berlin" }, { code: "DE-BB", name: "Brandenburg" },
    { code: "DE-HB", name: "Bremen" }, { code: "DE-HH", name: "Hamburg" },
    { code: "DE-HE", name: "Hesse" }, { code: "DE-MV", name: "Mecklenburg-Vorpommern" },
    { code: "DE-NI", name: "Lower Saxony" }, { code: "DE-NW", name: "North Rhine-Westphalia" },
    { code: "DE-RP", name: "Rhineland-Palatinate" }, { code: "DE-SL", name: "Saarland" },
    { code: "DE-SN", name: "Saxony" }, { code: "DE-ST", name: "Saxony-Anhalt" },
    { code: "DE-SH", name: "Schleswig-Holstein" }, { code: "DE-TH", name: "Thuringia" },
  ],
  IT: [
    { code: "IT-21", name: "Piemonte" }, { code: "IT-23", name: "Valle d'Aosta" },
    { code: "IT-25", name: "Lombardia" }, { code: "IT-32", name: "Trentino-Alto Adige" },
    { code: "IT-34", name: "Veneto" }, { code: "IT-36", name: "Friuli-Venezia Giulia" },
    { code: "IT-42", name: "Liguria" }, { code: "IT-45", name: "Emilia-Romagna" },
    { code: "IT-52", name: "Toscana" }, { code: "IT-55", name: "Umbria" },
    { code: "IT-57", name: "Marche" }, { code: "IT-62", name: "Lazio" },
    { code: "IT-65", name: "Abruzzo" }, { code: "IT-67", name: "Molise" },
    { code: "IT-72", name: "Campania" }, { code: "IT-75", name: "Puglia" },
    { code: "IT-77", name: "Basilicata" }, { code: "IT-78", name: "Calabria" },
    { code: "IT-82", name: "Sicilia" }, { code: "IT-88", name: "Sardegna" },
  ],
  AT: [
    { code: "AT-1", name: "Burgenland" }, { code: "AT-2", name: "Kärnten" },
    { code: "AT-3", name: "Niederösterreich" }, { code: "AT-4", name: "Oberösterreich" },
    { code: "AT-5", name: "Salzburg" }, { code: "AT-6", name: "Steiermark" },
    { code: "AT-7", name: "Tirol" }, { code: "AT-8", name: "Vorarlberg" },
    { code: "AT-9", name: "Wien" },
  ],
  CH: [
    "ZH:Zürich", "BE:Bern", "LU:Luzern", "UR:Uri", "SZ:Schwyz", "OW:Obwalden",
    "NW:Nidwalden", "GL:Glarus", "ZG:Zug", "FR:Fribourg", "SO:Solothurn",
    "BS:Basel-Stadt", "BL:Basel-Landschaft", "SH:Schaffhausen",
    "AR:Appenzell Ausserrhoden", "AI:Appenzell Innerrhoden", "SG:St. Gallen",
    "GR:Graubünden", "AG:Aargau", "TG:Thurgau", "TI:Ticino", "VD:Vaud",
    "VS:Valais", "NE:Neuchâtel", "GE:Genève", "JU:Jura",
  ].map((entry) => {
    const [canton, name] = entry.split(":");
    return { code: `CH-${canton}`, name };
  }),
  NL: [
    { code: "NL-DR", name: "Drenthe" }, { code: "NL-FL", name: "Flevoland" },
    { code: "NL-FR", name: "Friesland" }, { code: "NL-GE", name: "Gelderland" },
    { code: "NL-GR", name: "Groningen" }, { code: "NL-LI", name: "Limburg" },
    { code: "NL-NB", name: "Noord-Brabant" }, { code: "NL-NH", name: "Noord-Holland" },
    { code: "NL-OV", name: "Overijssel" }, { code: "NL-UT", name: "Utrecht" },
    { code: "NL-ZE", name: "Zeeland" }, { code: "NL-ZH", name: "Zuid-Holland" },
  ],
};

export const SUPPORTED_MARKETS: SupportedMarket[] = [
  { countryCode: "DE", countryName: "Germany", regions: REGIONS.DE, publicHolidayYears: [2026, 2028], schoolHolidayCoverage: "Verified dataset for 2027 (all 16 Länder, KMK). Other years not yet loaded." },
  { countryCode: "IT", countryName: "Italy", regions: REGIONS.IT, publicHolidayYears: [2026, 2028], schoolHolidayCoverage: "Not yet loaded: school calendars are set regionally and need a verified source per region/year." },
  { countryCode: "AT", countryName: "Austria", regions: REGIONS.AT, publicHolidayYears: [2026, 2028], schoolHolidayCoverage: "Not yet loaded: needs a verified BMBWF source per Land/year." },
  { countryCode: "CH", countryName: "Switzerland", regions: REGIONS.CH, publicHolidayYears: [2026, 2028], schoolHolidayCoverage: "Not yet loaded: school holidays are cantonal/municipal and need a verified source per canton/year." },
  { countryCode: "NL", countryName: "Netherlands", regions: REGIONS.NL, publicHolidayYears: [2026, 2028], schoolHolidayCoverage: "Not yet loaded: needs the verified government school-holiday table (regions Noord/Midden/Zuid) per school year." },
];

export function listRegions(country: string): RegionInfo[] {
  const market = SUPPORTED_MARKETS.find((m) => m.countryCode === country?.toUpperCase());
  return market ? [...market.regions] : [];
}

/** Gregorian Easter Sunday (Anonymous Gregorian computus), YYYY-MM-DD. */
export function easterSunday(year: number): string {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

const fixed = (year: number, month: number, day: number) =>
  `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

/** n-th weekday (0=Sun..6=Sat) of a month, n starting at 1. */
function nthWeekday(year: number, month: number, wd: number, n: number): string {
  const first = fixed(year, month, 1);
  const offset = (wd - weekday(first) + 7) % 7;
  return addDays(first, offset + (n - 1) * 7);
}
/** Weekday strictly before a date (e.g. Buß- und Bettag: Wednesday before 23 Nov). */
function weekdayBefore(date: string, wd: number): string {
  let cursor = addDays(date, -1);
  while (weekday(cursor) !== wd) cursor = addDays(cursor, -1);
  return cursor;
}

interface HolidayRule {
  slug: string;
  name: string;
  date: (year: number) => string;
  confidence?: CalendarConfidence;
  note?: string;
}
const rule = (slug: string, name: string, date: (y: number) => string, extra?: Partial<HolidayRule>): HolidayRule =>
  ({ slug, name, date, ...extra });

const easter = (offset: number) => (year: number) => addDays(easterSunday(year), offset);
const NEW_YEAR = rule("new-year", "New Year's Day", (y) => fixed(y, 1, 1));
const EPIPHANY = rule("epiphany", "Epiphany", (y) => fixed(y, 1, 6));
const GOOD_FRIDAY = rule("good-friday", "Good Friday", easter(-2));
const EASTER_MONDAY = rule("easter-monday", "Easter Monday", easter(1));
const LABOUR_DAY = rule("labour-day", "Labour Day", (y) => fixed(y, 5, 1));
const ASCENSION = rule("ascension", "Ascension Day", easter(39));
const WHIT_MONDAY = rule("whit-monday", "Whit Monday", easter(50));
const CORPUS_CHRISTI = rule("corpus-christi", "Corpus Christi", easter(60));
const ASSUMPTION = rule("assumption", "Assumption Day", (y) => fixed(y, 8, 15));
const ALL_SAINTS = rule("all-saints", "All Saints' Day", (y) => fixed(y, 11, 1));
const IMMACULATE = rule("immaculate-conception", "Immaculate Conception", (y) => fixed(y, 12, 8));
const CHRISTMAS = rule("christmas-day", "Christmas Day", (y) => fixed(y, 12, 25));
const BOXING_DAY = rule("boxing-day", "St Stephen's Day", (y) => fixed(y, 12, 26));

const SOURCES: Record<MarketCountryCode, { sourceName: string; sourceUrl: string }> = {
  DE: { sourceName: "Feiertagsgesetze der Länder (rule-based computation)", sourceUrl: "https://www.bmi.bund.de" },
  IT: { sourceName: "Legge 27 maggio 1949, n. 260 and regional patron-saint days (rule-based computation)", sourceUrl: "https://www.governo.it" },
  AT: { sourceName: "Feiertagsgesetz / Arbeitsruhegesetz (rule-based computation)", sourceUrl: "https://www.oesterreich.gv.at" },
  CH: { sourceName: "Cantonal holiday laws (rule-based computation)", sourceUrl: "https://www.ch.ch" },
  NL: { sourceName: "Algemene termijnenwet / Rijksoverheid (rule-based computation)", sourceUrl: "https://www.government.nl" },
};

function germanHolidays(region: string | null, _year: number): { rules: HolidayRule[]; note: string } {
  const national = [NEW_YEAR, GOOD_FRIDAY, EASTER_MONDAY, LABOUR_DAY, ASCENSION, WHIT_MONDAY,
    rule("german-unity", "German Unity Day", (y) => fixed(y, 10, 3)), CHRISTMAS, BOXING_DAY];
  const regional: Record<string, HolidayRule[]> = {
    "DE-BW": [EPIPHANY, CORPUS_CHRISTI, ALL_SAINTS],
    "DE-BY": [EPIPHANY, CORPUS_CHRISTI,
      { ...ASSUMPTION, confidence: "medium", note: "Only in municipalities with a Catholic majority (most of Bavaria); not in e.g. parts of Franconia." },
      ALL_SAINTS],
    "DE-BE": [rule("womens-day", "International Women's Day", (y) => fixed(y, 3, 8))],
    "DE-BB": [rule("reformation-day", "Reformation Day", (y) => fixed(y, 10, 31))],
    "DE-HB": [rule("reformation-day", "Reformation Day", (y) => fixed(y, 10, 31))],
    "DE-HH": [rule("reformation-day", "Reformation Day", (y) => fixed(y, 10, 31))],
    "DE-HE": [CORPUS_CHRISTI],
    "DE-MV": [rule("womens-day", "International Women's Day", (y) => fixed(y, 3, 8)),
      rule("reformation-day", "Reformation Day", (y) => fixed(y, 10, 31))],
    "DE-NI": [rule("reformation-day", "Reformation Day", (y) => fixed(y, 10, 31))],
    "DE-NW": [CORPUS_CHRISTI, ALL_SAINTS],
    "DE-RP": [CORPUS_CHRISTI, ALL_SAINTS],
    "DE-SL": [CORPUS_CHRISTI, ASSUMPTION, ALL_SAINTS],
    "DE-SN": [rule("reformation-day", "Reformation Day", (y) => fixed(y, 10, 31)),
      rule("repentance-day", "Repentance Day (Buß- und Bettag)", (y) => weekdayBefore(fixed(y, 11, 23), 3))],
    "DE-ST": [EPIPHANY, rule("reformation-day", "Reformation Day", (y) => fixed(y, 10, 31))],
    "DE-SH": [rule("reformation-day", "Reformation Day", (y) => fixed(y, 10, 31))],
    "DE-TH": [rule("childrens-day", "World Children's Day", (y) => fixed(y, 9, 20)),
      rule("reformation-day", "Reformation Day", (y) => fixed(y, 10, 31))],
  };
  const extra = region ? regional[region] ?? [] : [];
  const note = region
    ? "National plus Land holidays. Municipal exceptions (e.g. Augsburg Peace Festival, Corpus Christi/Assumption in parts of Saxony/Thuringia) are not included."
    : "Nationwide holidays only; pass a Land code (e.g. DE-BY) for regional holidays.";
  return { rules: [...national, ...extra], note };
}

/** Well-known capital-city patron saints. Municipal, NOT region-wide. */
const ITALIAN_PATRONS: Record<string, HolidayRule> = {
  "IT-21": rule("patron-saint", "San Giovanni Battista (Torino patron saint)", (y) => fixed(y, 6, 24)),
  "IT-25": rule("patron-saint", "Sant'Ambrogio (Milano patron saint)", (y) => fixed(y, 12, 7)),
  "IT-32": rule("patron-saint", "San Vigilio (Trento patron saint)", (y) => fixed(y, 6, 26)),
  "IT-36": rule("patron-saint", "San Giusto (Trieste patron saint)", (y) => fixed(y, 11, 3)),
  "IT-42": rule("patron-saint", "San Giovanni Battista (Genova patron saint)", (y) => fixed(y, 6, 24)),
  "IT-45": rule("patron-saint", "San Petronio (Bologna patron saint)", (y) => fixed(y, 10, 4)),
  "IT-52": rule("patron-saint", "San Giovanni Battista (Firenze patron saint)", (y) => fixed(y, 6, 24)),
  "IT-55": rule("patron-saint", "San Costanzo (Perugia patron saint)", (y) => fixed(y, 1, 29)),
  "IT-57": rule("patron-saint", "San Ciriaco (Ancona patron saint)", (y) => fixed(y, 5, 4)),
  "IT-62": rule("patron-saint", "Santi Pietro e Paolo (Roma patron saints)", (y) => fixed(y, 6, 29)),
  "IT-72": rule("patron-saint", "San Gennaro (Napoli patron saint)", (y) => fixed(y, 9, 19)),
  "IT-75": rule("patron-saint", "San Nicola (Bari patron saint)", (y) => fixed(y, 12, 6)),
  "IT-77": rule("patron-saint", "San Gerardo (Potenza patron saint)", (y) => fixed(y, 5, 30)),
  "IT-82": rule("patron-saint", "Santa Rosalia (Palermo patron saint)", (y) => fixed(y, 7, 15)),
  "IT-88": rule("patron-saint", "San Saturnino (Cagliari patron saint)", (y) => fixed(y, 10, 30)),
};

function italianHolidays(region: string | null, _year: number): { rules: HolidayRule[]; note: string } {
  const national = [NEW_YEAR, EPIPHANY, EASTER_MONDAY,
    rule("liberation-day", "Liberation Day", (y) => fixed(y, 4, 25)), LABOUR_DAY,
    rule("republic-day", "Republic Day", (y) => fixed(y, 6, 2)),
    { ...ASSUMPTION, name: "Ferragosto (Assumption Day)" }, ALL_SAINTS, IMMACULATE,
    CHRISTMAS, BOXING_DAY];
  const patron = region ? ITALIAN_PATRONS[region] : undefined;
  const rules = patron
    ? [...national, { ...patron, confidence: "medium" as CalendarConfidence,
        note: "Patron-saint day of the regional capital; applies in that municipality only, not region-wide. Other towns have their own patron day." }]
    : national;
  const note = region
    ? patron
      ? "National holidays plus the regional capital's patron-saint day (municipal only, medium confidence)."
      : "National holidays only: this region's patron-saint day is municipal and is not included because no single region-wide date exists."
    : "National holidays only; patron-saint days are municipal and need a region/municipality.";
  return { rules, note };
}

function austrianHolidays(region: string | null, _year: number): { rules: HolidayRule[]; note: string } {
  const national = [NEW_YEAR, EPIPHANY, EASTER_MONDAY, LABOUR_DAY, ASCENSION, WHIT_MONDAY,
    CORPUS_CHRISTI, ASSUMPTION,
    rule("national-day", "National Day", (y) => fixed(y, 10, 26)), ALL_SAINTS, IMMACULATE,
    CHRISTMAS, BOXING_DAY];
  const stJoseph = rule("st-joseph", "St Joseph's Day (Landespatron)", (y) => fixed(y, 3, 19), { confidence: "medium" });
  const regional: Record<string, HolidayRule[]> = {
    "AT-1": [rule("st-martin", "St Martin's Day (Landespatron)", (y) => fixed(y, 11, 11), { confidence: "medium" })],
    "AT-2": [stJoseph, rule("carinthian-plebiscite", "Carinthian Plebiscite Day", (y) => fixed(y, 10, 10), { confidence: "medium" })],
    "AT-3": [rule("st-leopold", "St Leopold's Day (Landespatron)", (y) => fixed(y, 11, 15), { confidence: "medium" })],
    "AT-4": [rule("st-florian", "St Florian's Day (Landespatron)", (y) => fixed(y, 5, 4), { confidence: "medium" })],
    "AT-5": [rule("st-rupert", "St Rupert's Day (Landespatron)", (y) => fixed(y, 9, 24), { confidence: "medium" })],
    "AT-6": [stJoseph],
    "AT-7": [stJoseph],
    "AT-8": [stJoseph],
    "AT-9": [rule("st-leopold", "St Leopold's Day (Landespatron)", (y) => fixed(y, 11, 15), { confidence: "medium" })],
  };
  return {
    rules: [...national, ...(region ? regional[region] ?? [] : [])],
    note: "National holidays plus the Land patron day where applicable. Good Friday is not a general public holiday in Austria.",
  };
}

const BERCHTOLD = rule("berchtold", "Berchtold's Day", (y) => fixed(y, 1, 2), { confidence: "medium" });
const ST_JOSEPH = rule("st-joseph", "St Joseph's Day", (y) => fixed(y, 3, 19), { confidence: "medium" });
const SWISS_NATIONAL = rule("swiss-national-day", "Swiss National Day", (y) => fixed(y, 8, 1));
const med = (r: HolidayRule): HolidayRule => ({ ...r, confidence: "medium" });

/** Main cantonal holidays. Cantonal/municipal detail varies (half-days,
 *  local feasts), hence medium confidence on everything except 1 Aug / 25 Dec. */
const SWISS_CANTONS: Record<string, HolidayRule[]> = {
  "CH-ZH": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(LABOUR_DAY), med(ASCENSION), med(WHIT_MONDAY), SWISS_NATIONAL, CHRISTMAS, med(BOXING_DAY)],
  "CH-BE": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(WHIT_MONDAY), SWISS_NATIONAL, CHRISTMAS, med(BOXING_DAY)],
  "CH-LU": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(CORPUS_CHRISTI), SWISS_NATIONAL, med(ASSUMPTION), med(ALL_SAINTS), med(IMMACULATE), CHRISTMAS, med(BOXING_DAY)],
  "CH-UR": [NEW_YEAR, med(EPIPHANY), ST_JOSEPH, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(WHIT_MONDAY), med(CORPUS_CHRISTI), SWISS_NATIONAL, med(ASSUMPTION), med(ALL_SAINTS), med(IMMACULATE), CHRISTMAS, med(BOXING_DAY)],
  "CH-SZ": [NEW_YEAR, med(EPIPHANY), ST_JOSEPH, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(WHIT_MONDAY), med(CORPUS_CHRISTI), SWISS_NATIONAL, med(ASSUMPTION), med(ALL_SAINTS), med(IMMACULATE), CHRISTMAS, med(BOXING_DAY)],
  "CH-OW": [NEW_YEAR, med(EPIPHANY), ST_JOSEPH, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(WHIT_MONDAY), med(CORPUS_CHRISTI), SWISS_NATIONAL, med(ASSUMPTION), rule("bruder-klaus", "Brother Klaus Day", (y) => fixed(y, 9, 25), { confidence: "medium" }), med(ALL_SAINTS), med(IMMACULATE), CHRISTMAS, med(BOXING_DAY)],
  "CH-NW": [NEW_YEAR, med(EPIPHANY), ST_JOSEPH, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(WHIT_MONDAY), med(CORPUS_CHRISTI), SWISS_NATIONAL, med(ASSUMPTION), med(ALL_SAINTS), med(IMMACULATE), CHRISTMAS, med(BOXING_DAY)],
  "CH-GL": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY),
    rule("naefelser-fahrt", "Näfelser Fahrt", (y) => nthWeekday(y, 4, 4, 1), { confidence: "medium" }),
    med(ASCENSION), med(WHIT_MONDAY), SWISS_NATIONAL, med(ALL_SAINTS), CHRISTMAS, med(BOXING_DAY)],
  "CH-ZG": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(CORPUS_CHRISTI), SWISS_NATIONAL, med(ASSUMPTION), med(ALL_SAINTS), med(IMMACULATE), CHRISTMAS, med(BOXING_DAY)],
  "CH-FR": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(WHIT_MONDAY), med(CORPUS_CHRISTI), SWISS_NATIONAL, med(ASSUMPTION), med(ALL_SAINTS), med(IMMACULATE), CHRISTMAS, med(BOXING_DAY)],
  "CH-SO": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(LABOUR_DAY), med(ASCENSION), med(CORPUS_CHRISTI), SWISS_NATIONAL, med(ASSUMPTION), med(ALL_SAINTS), CHRISTMAS, med(BOXING_DAY)],
  "CH-BS": [NEW_YEAR, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(LABOUR_DAY), med(ASCENSION), med(WHIT_MONDAY), SWISS_NATIONAL, CHRISTMAS, med(BOXING_DAY)],
  "CH-BL": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(LABOUR_DAY), med(ASCENSION), med(WHIT_MONDAY), SWISS_NATIONAL, CHRISTMAS, med(BOXING_DAY)],
  "CH-SH": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(LABOUR_DAY), med(ASCENSION), med(WHIT_MONDAY), SWISS_NATIONAL, CHRISTMAS, med(BOXING_DAY)],
  "CH-AR": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(WHIT_MONDAY), SWISS_NATIONAL, CHRISTMAS, med(BOXING_DAY)],
  "CH-AI": [NEW_YEAR, BERCHTOLD, med(EPIPHANY), ST_JOSEPH, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(WHIT_MONDAY), med(CORPUS_CHRISTI), SWISS_NATIONAL, med(ASSUMPTION), med(ALL_SAINTS), med(IMMACULATE), CHRISTMAS, med(BOXING_DAY)],
  "CH-SG": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(WHIT_MONDAY), SWISS_NATIONAL, med(ALL_SAINTS), CHRISTMAS, med(BOXING_DAY)],
  "CH-GR": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(WHIT_MONDAY), SWISS_NATIONAL, CHRISTMAS, med(BOXING_DAY)],
  "CH-AG": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(WHIT_MONDAY), SWISS_NATIONAL, CHRISTMAS, med(BOXING_DAY)],
  "CH-TG": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(LABOUR_DAY), med(ASCENSION), med(WHIT_MONDAY), SWISS_NATIONAL, CHRISTMAS, med(BOXING_DAY)],
  "CH-TI": [NEW_YEAR, med(EPIPHANY), ST_JOSEPH, med(EASTER_MONDAY), med(LABOUR_DAY), med(ASCENSION), med(WHIT_MONDAY), med(CORPUS_CHRISTI), SWISS_NATIONAL, med(ASSUMPTION), med(ALL_SAINTS), med(IMMACULATE), CHRISTMAS, med(BOXING_DAY)],
  "CH-VD": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(WHIT_MONDAY), SWISS_NATIONAL,
    rule("federal-fast-monday", "Lundi du Jeûne fédéral", (y) => addDays(nthWeekday(y, 9, 0, 3), 1), { confidence: "medium" }),
    CHRISTMAS, med(BOXING_DAY)],
  "CH-VS": [NEW_YEAR, ST_JOSEPH, med(EASTER_MONDAY), med(ASCENSION), med(CORPUS_CHRISTI), SWISS_NATIONAL, med(ASSUMPTION), med(ALL_SAINTS), med(IMMACULATE), CHRISTMAS, med(BOXING_DAY)],
  "CH-NE": [NEW_YEAR, BERCHTOLD, rule("republic-day", "Republic Day (Neuchâtel)", (y) => fixed(y, 3, 1), { confidence: "medium" }),
    med(GOOD_FRIDAY), med(LABOUR_DAY), med(ASCENSION), SWISS_NATIONAL, CHRISTMAS, med(BOXING_DAY)],
  "CH-GE": [NEW_YEAR, med(GOOD_FRIDAY), med(EASTER_MONDAY), med(ASCENSION), med(WHIT_MONDAY), SWISS_NATIONAL,
    rule("jeune-genevois", "Jeûne genevois", (y) => addDays(nthWeekday(y, 9, 0, 1), 4), { confidence: "medium" }),
    CHRISTMAS, rule("restauration", "Restauration de la République", (y) => fixed(y, 12, 31), { confidence: "medium" })],
  "CH-JU": [NEW_YEAR, BERCHTOLD, med(GOOD_FRIDAY), med(EASTER_MONDAY), rule("jura-independence", "Jura Independence Day", (y) => fixed(y, 6, 23), { confidence: "medium" }),
    med(LABOUR_DAY), med(ASCENSION), med(WHIT_MONDAY), med(CORPUS_CHRISTI), SWISS_NATIONAL, med(ASSUMPTION), med(ALL_SAINTS), CHRISTMAS, med(BOXING_DAY)],
};

function swissHolidays(region: string | null, _year: number): { rules: HolidayRule[]; note: string } {
  if (!region) {
    return {
      rules: [NEW_YEAR, SWISS_NATIONAL, CHRISTMAS],
      note: "Only the federal holidays (1 Jan, 1 Aug, 25 Dec) apply nationwide; pass a canton code (e.g. CH-ZH) for the main cantonal holidays.",
    };
  }
  return {
    rules: SWISS_CANTONS[region] ?? [NEW_YEAR, SWISS_NATIONAL, CHRISTMAS],
    note: "Main cantonal holidays; municipal feasts and half-days vary, so cantonal entries are medium confidence. Verify against the cantonal calendar before booking leave.",
  };
}

function dutchHolidays(_region: string | null, _year: number): { rules: HolidayRule[]; note: string } {
  return {
    rules: [
      NEW_YEAR, GOOD_FRIDAY, EASTER_MONDAY,
      rule("kings-day", "King's Day", (y) => {
        const date = fixed(y, 4, 27);
        return weekday(date) === 0 ? fixed(y, 4, 26) : date;
      }, { note: "Celebrated on 26 April when 27 April is a Sunday." }),
      rule("liberation-day", "Liberation Day", (y) => fixed(y, 5, 5),
        { confidence: "medium", note: "Official public holiday, but a paid day off only in lustrum years (every 5 years) unless the collective agreement says otherwise." }),
      ASCENSION, WHIT_MONDAY, CHRISTMAS, BOXING_DAY,
    ],
    note: "National holidays; the Netherlands has no provincial public holidays (Carnaval in the south is not an official holiday).",
  };
}

const BUILDERS: Record<MarketCountryCode, (region: string | null, year: number) => { rules: HolidayRule[]; note: string }> = {
  DE: germanHolidays, IT: italianHolidays, AT: austrianHolidays, CH: swissHolidays, NL: dutchHolidays,
};

function normalizeCountry(country: string): MarketCountryCode | null {
  const code = country?.trim().toUpperCase() as MarketCountryCode;
  return SUPPORTED_MARKETS.some((m) => m.countryCode === code) ? code : null;
}

export function getPublicHolidays(
  country: string,
  region: string | null | undefined,
  year: number,
): CalendarResult {
  const countryCode = normalizeCountry(country);
  if (!countryCode) {
    return { events: [], supported: false, sourceName: "Roamly calendar rules", confidence: "low",
      note: `Country "${country}" is not a supported market (supported: DE, IT, AT, CH, NL).` };
  }
  if (!Number.isInteger(year) || year < 2026 || year > 2028) {
    return { events: [], supported: false, sourceName: SOURCES[countryCode].sourceName, confidence: "low",
      note: `Public-holiday rules are currently published for 2026-2028; ${year} is not covered yet.` };
  }
  const regionCode = region?.trim().toUpperCase() || null;
  const knownRegion = regionCode !== null && REGIONS[countryCode].some((r) => r.code === regionCode);
  const { rules, note } = BUILDERS[countryCode](knownRegion ? regionCode : null, year);
  const jurisdiction = knownRegion && regionCode ? regionCode : countryCode;
  const { sourceName, sourceUrl } = SOURCES[countryCode];
  const seen = new Set<string>();
  const events: CalendarEvent[] = [];
  for (const holiday of rules) {
    const date = holiday.date(year);
    const key = `${date}:${holiday.slug}`;
    if (seen.has(key)) continue;
    seen.add(key);
    events.push({
      id: `${jurisdiction.toLowerCase()}-${year}-${holiday.slug}`,
      name: holiday.name, startDate: date, endDate: date, kind: "public-holiday",
      jurisdiction, sourceName, sourceUrl,
      confidence: holiday.confidence ?? "high", note: holiday.note,
    });
  }
  events.sort((a, b) => a.startDate.localeCompare(b.startDate));
  const regionNote = regionCode && !knownRegion
    ? ` Region "${regionCode}" is not a known ${countryCode} region, so only national holidays are returned.`
    : "";
  return {
    events, supported: true, sourceName, sourceUrl,
    confidence: events.some((e) => e.confidence === "medium") ? "medium" : "high",
    note: note + regionNote,
  };
}

export function getSchoolHolidays(
  country: string,
  region: string | null | undefined,
  year: number,
): CalendarResult {
  const countryCode = normalizeCountry(country);
  const regionCode = region?.trim().toUpperCase() || null;
  if (countryCode === "DE" && year === 2027) {
    if (!regionCode || !REGIONS.DE.some((r) => r.code === regionCode)) {
      return { events: [], supported: false, sourceName: "Kultusministerkonferenz (KMK)", confidence: "low",
        note: "German school holidays differ per Land; pass a Land code (e.g. DE-BY) to get the verified 2027 dataset." };
    }
    const events = germanSchoolEventsForRegion2027(regionCode)
      .map((event) => ({ ...event, confidence: "high" as CalendarConfidence }));
    return {
      events, supported: true,
      sourceName: "Kultusministerkonferenz (KMK)",
      sourceUrl: events[0]?.sourceUrl, verifiedAt: events[0]?.verifiedAt,
      confidence: "high",
      note: "Verified KMK dataset for 2027. Individual schools may add movable closure days (bewegliche Ferientage).",
    };
  }
  const market = SUPPORTED_MARKETS.find((m) => m.countryCode === countryCode);
  return {
    events: [], supported: false,
    sourceName: "Roamly calendar data", confidence: "low",
    note: market
      ? `School holidays for ${countryCode}${regionCode ? ` / ${regionCode}` : ""} in ${year} are not loaded yet (${market.schoolHolidayCoverage}) No dates are shown rather than guessing official closures; add them manually or wait for a verified dataset.`
      : `Country "${country}" is not a supported market (supported: DE, IT, AT, CH, NL).`,
  };
}

export interface BuildHouseholdCalendarInput {
  year: number;
  countryCode: string;
  regionCode: string;
  adults: AdultAvailability[];
  children?: Array<{ id: string; name: string }>;
  /** Extra events (company closures, personal days) merged into the calendar. */
  extraEvents?: CalendarEvent[];
}

export interface BuiltHouseholdCalendar {
  calendar: HouseholdCalendar;
  publicHolidays: CalendarResult;
  schoolHolidays: CalendarResult;
  warnings: string[];
}

/** Assembles a HouseholdCalendar from the rule-based public holidays and,
 *  where a verified dataset exists, school holidays. Children only get
 *  closed dates when school data is supported; otherwise a warning says so
 *  explicitly (opportunity generation then treats school as open on
 *  weekdays, which is the safe default). */
export function buildHouseholdCalendar(input: BuildHouseholdCalendarInput): BuiltHouseholdCalendar {
  const publicHolidays = getPublicHolidays(input.countryCode, input.regionCode, input.year);
  const schoolHolidays = getSchoolHolidays(input.countryCode, input.regionCode, input.year);
  const warnings: string[] = [];
  if (!publicHolidays.supported) warnings.push(publicHolidays.note);
  const children = input.children ?? [];
  if (children.length > 0 && !schoolHolidays.supported) {
    warnings.push(
      `No verified school-holiday data for ${input.countryCode}/${input.regionCode} ${input.year}: ` +
      "children are treated as in school on every weekday except public holidays until closures are added manually.",
    );
  }
  const closedDates = schoolHolidays.supported
    ? [...new Set(schoolHolidays.events.flatMap((event) =>
        eachDate(event.startDate, event.endDate).filter((d) => d.startsWith(`${input.year}-`))))].sort()
    : [];
  const schoolCalendars: SchoolCalendar[] = children.map((child) => ({
    childId: child.id, childName: child.name, closedDates,
    sourceName: schoolHolidays.sourceName, sourceUrl: schoolHolidays.sourceUrl,
    verifiedAt: schoolHolidays.verifiedAt,
  }));
  const calendar: HouseholdCalendar = {
    year: input.year,
    countryCode: input.countryCode.toUpperCase(),
    regionCode: input.regionCode.toUpperCase(),
    adults: input.adults,
    schoolCalendars,
    events: [...publicHolidays.events, ...schoolHolidays.events, ...(input.extraEvents ?? [])],
  };
  return { calendar, publicHolidays, schoolHolidays, warnings };
}
