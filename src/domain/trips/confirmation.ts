import { addDays, type ISODate } from "../calendar/dates";
import type { Booking, Trip } from "./types";

export const MAX_PDF_BYTES = 4 * 1024 * 1024;
export const MAX_TEXT = 40_000;

/** What can be read out of a confirmation. Anything not found stays empty. */
export type Confirmation = {
  provider: string; number: string; from?: ISODate; to?: ISODate; names: string[]; people?: number; place: string;
  price?: number; currency: string; cancelBy?: ISODate;
};

export type Warning =
  | { kind: "date"; found: ISODate }
  | { kind: "place"; found: string }
  | { kind: "people"; found: number; expected: number }
  | { kind: "price"; found: number; expected: number }
  | { kind: "currency"; found: string };

const isDate = (s?: string): s is ISODate => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** The agent's fields, cut to size and with nonsense removed. */
export function cleanConfirmation(raw: {
  provider: string; number: string; from: string; to: string; names: string[]; people: number; place: string; price: number; currency: string; cancelBy: string;
}): Confirmation {
  const from = isDate(raw.from) ? raw.from : undefined;
  return {
    provider: raw.provider.trim().slice(0, 100), number: raw.number.trim().slice(0, 80),
    from, to: isDate(raw.to) && (!from || raw.to >= from) ? raw.to : undefined,
    names: raw.names.map((n) => n.trim().slice(0, 80)).filter(Boolean).slice(0, 12),
    people: raw.people > 0 && raw.people < 50 ? Math.round(raw.people) : undefined,
    place: raw.place.trim().slice(0, 200),
    price: raw.price > 0 && raw.price < 1_000_000 ? Math.round(raw.price * 100) / 100 : undefined,
    currency: raw.currency.trim().toUpperCase().slice(0, 3),
    cancelBy: isDate(raw.cancelBy) ? raw.cancelBy : undefined,
  };
}

/** Things the family should look at before saving. Never blocks. */
export function confirmationWarnings(c: Confirmation, booking: Booking, trip: Trip, q: { people: number; home: string }): Warning[] {
  const out: Warning[] = [];
  // A night train or an early flight may leave the day before, a return may land the day after.
  const lo = addDays(booking.on ?? trip.from, -1);
  const hi = addDays(booking.until ?? booking.on ?? trip.to, 1);
  for (const d of [c.from, c.to]) {
    if (d && (d < lo || d > hi)) { out.push({ kind: "date", found: d }); break; }
  }
  const places = [trip.destination?.name, ...trip.bases.map((b) => b.place.name), ...trip.stops.map((s) => s.name), q.home]
    .filter((x): x is string => !!x).map((x) => x.toLowerCase());
  if (c.place && places.length && !places.some((p) => c.place.toLowerCase().includes(p))) out.push({ kind: "place", found: c.place });
  const people = c.people ?? (c.names.length > 1 ? c.names.length : undefined);
  if (people && people !== q.people && booking.kind !== "auto") out.push({ kind: "people", found: people, expected: q.people });
  if (c.price != null && c.currency && c.currency !== "EUR") out.push({ kind: "currency", found: c.currency });
  else if (c.price != null && booking.seenPrice && c.price > booking.seenPrice * 1.1) out.push({ kind: "price", found: c.price, expected: booking.seenPrice });
  return out;
}
