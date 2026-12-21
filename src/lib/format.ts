const MONTHS = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
export const MONTHS_LONG = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];

export function fmtDay(d: string): string {
  return `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
}

export function fmtRange(a: string, b: string): string {
  if (a === b) return fmtDay(a);
  if (a.slice(0, 7) === b.slice(0, 7)) return `${Number(a.slice(8, 10))} – ${fmtDay(b)}`;
  return `${fmtDay(a)} – ${fmtDay(b)}`;
}

export function fmtDate(d: string): string {
  return `${fmtDay(d)} ${d.slice(0, 4)}`;
}

export const STATUS_LABEL: Record<string, string> = {
  idea: "Idea", scelto: "Scelto", in_pianificazione: "In pianificazione", pianificato: "Pianificato", prenotato: "Prenotato", fatto: "Fatto",
};

export const TYPE_LABEL: Record<string, string> = {
  citta: "Città", mare: "Mare", montagna: "Montagna", roadtrip: "Road trip", campeggio: "Campeggio", altro: "Altro",
};
