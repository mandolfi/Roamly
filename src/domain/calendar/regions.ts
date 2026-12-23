import { msg } from "@/i18n/core";
export type Country = "DE" | "AT" | "IT";
export type Region = { code: string; country: Country; name: string };

/** English source strings: show them with t(). */
export const COUNTRIES: Record<Country, string> = { DE: msg("Germany"), AT: msg("Austria"), IT: msg("Italy") };

export const REGIONS: Region[] = [
  { code: "DE-BW", country: "DE", name: "Baden-Württemberg" },
  { code: "DE-BY", country: "DE", name: "Bayern" },
  { code: "DE-BE", country: "DE", name: "Berlin" },
  { code: "DE-BB", country: "DE", name: "Brandenburg" },
  { code: "DE-HB", country: "DE", name: "Bremen" },
  { code: "DE-HH", country: "DE", name: "Hamburg" },
  { code: "DE-HE", country: "DE", name: "Hessen" },
  { code: "DE-MV", country: "DE", name: "Mecklenburg-Vorpommern" },
  { code: "DE-NI", country: "DE", name: "Niedersachsen" },
  { code: "DE-NW", country: "DE", name: "Nordrhein-Westfalen" },
  { code: "DE-RP", country: "DE", name: "Rheinland-Pfalz" },
  { code: "DE-SL", country: "DE", name: "Saarland" },
  { code: "DE-SN", country: "DE", name: "Sachsen" },
  { code: "DE-ST", country: "DE", name: "Sachsen-Anhalt" },
  { code: "DE-SH", country: "DE", name: "Schleswig-Holstein" },
  { code: "DE-TH", country: "DE", name: "Thüringen" },
  { code: "AT-1", country: "AT", name: "Burgenland" },
  { code: "AT-2", country: "AT", name: "Kärnten" },
  { code: "AT-3", country: "AT", name: "Niederösterreich" },
  { code: "AT-4", country: "AT", name: "Oberösterreich" },
  { code: "AT-5", country: "AT", name: "Salzburg" },
  { code: "AT-6", country: "AT", name: "Steiermark" },
  { code: "AT-7", country: "AT", name: "Tirol" },
  { code: "AT-8", country: "AT", name: "Vorarlberg" },
  { code: "AT-9", country: "AT", name: "Wien" },
  { code: "IT-65", country: "IT", name: "Abruzzo" },
  { code: "IT-77", country: "IT", name: "Basilicata" },
  { code: "IT-78", country: "IT", name: "Calabria" },
  { code: "IT-72", country: "IT", name: "Campania" },
  { code: "IT-45", country: "IT", name: "Emilia-Romagna" },
  { code: "IT-36", country: "IT", name: "Friuli-Venezia Giulia" },
  { code: "IT-62", country: "IT", name: "Lazio" },
  { code: "IT-42", country: "IT", name: "Liguria" },
  { code: "IT-25", country: "IT", name: "Lombardia" },
  { code: "IT-57", country: "IT", name: "Marche" },
  { code: "IT-67", country: "IT", name: "Molise" },
  { code: "IT-21", country: "IT", name: "Piemonte" },
  { code: "IT-75", country: "IT", name: "Puglia" },
  { code: "IT-88", country: "IT", name: "Sardegna" },
  { code: "IT-82", country: "IT", name: "Sicilia" },
  { code: "IT-52", country: "IT", name: "Toscana" },
  { code: "IT-32-BZ", country: "IT", name: "Alto Adige (Bolzano)" },
  { code: "IT-32-TN", country: "IT", name: "Trentino (Trento)" },
  { code: "IT-55", country: "IT", name: "Umbria" },
  { code: "IT-23", country: "IT", name: "Valle d'Aosta" },
  { code: "IT-34", country: "IT", name: "Veneto" },
];

export function regionByCode(code: string): Region | undefined {
  return REGIONS.find((r) => r.code === code);
}
