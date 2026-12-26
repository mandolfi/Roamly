import { returnStopsOf } from "./route";
import type { ISODate } from "../calendar/dates";
import type { BudgetRules } from "../household/types";
import { msg, type T } from "@/i18n/core";
import { lodgingTotal, nightsOf } from "./lodging";
import { bookingWindow, type Scenario } from "./transport";
import type { Base, Booking, Lodging, Trip } from "./types";

type Ctx = { t: T; range: (from: ISODate, to: ISODate) => string; today: ISODate; rules: BudgetRules };

/** What choosing a way of getting there means for the checklist. */
export function transportBookings(trip: Trip, s: Scenario, c: Pick<Ctx, "t" | "today" | "rules">, id: (n: number) => string): Booking[] {
  const tr = c.t;
  if (s.mode === "auto" || s.mode === "auto_soste") {
    const vignettes = s.lines.filter((l) => l.kind === "vignette").map((l) => ({ kind: "auto" as const, title: l.label, seenPrice: Math.round(l.amount) }));
    // One lodging per night on the way: at each planned stop, otherwise a generic line.
    const nights = s.mode !== "auto_soste" ? [] : trip.stops.length
      ? [...trip.stops, ...returnStopsOf(trip)].map((p, i) => ({
        kind: "alloggio" as const, title: i < trip.stops.length ? tr("Night in {place} (outbound)", { place: p.name }) : tr("Night in {place} (return)", { place: p.name }), seenPrice: c.rules.lodgingPerNight,
      }))
      : s.lines.filter((l) => l.kind === "nights").map((l) => ({ kind: "alloggio" as const, title: l.label, seenPrice: Math.round(l.amount) }));
    return [...vignettes, ...nights].map((r, n) => ({ ...r, id: id(n), status: "da_prenotare" as const }));
  }
  return [{
    id: id(0), kind: s.mode === "aereo" ? "volo" : "treno", status: "da_prenotare", seenPrice: s.cost,
    on: trip.from, until: trip.to,
    title: s.mode === "aereo" ? tr("Flights, return") : s.mode === "notte" ? tr("Night train, return") : tr("Train, return"),
    bookFrom: bookingWindow(s.mode, trip.from, c.today)?.opens,
  }];
}

export function lodgingTitle(t: T, b: Base, l: Lodging): string {
  return `${t("Lodging {place}", { place: b.place.name })}: ${l.name}`;
}

/** Puts the chosen lodging in the checklist: its open row is updated in place, a booked one is left as it is. */
export function withLodging(bookings: Booking[], b: Base, l: Lodging, c: Pick<Ctx, "t" | "range">, id: () => string): Booking[] {
  const title = lodgingTitle(c.t, b, l);
  if (bookings.some((k) => k.title === title)) return bookings;
  // Rows for this base: linked, or the generic and earlier ones (also written in another language).
  const prefixes = [c.t("Lodging {place}", { place: b.place.name }), `Alloggio ${b.place.name}`];
  const mine = (k: Booking) => k.kind === "alloggio" && (k.baseId === b.id || prefixes.some((p) => k.title === p || k.title.startsWith(`${p}:`)));
  const open = bookings.find((k) => mine(k) && k.status === "da_prenotare");
  const row: Booking = {
    id: open?.id ?? id(), baseId: b.id, kind: "alloggio", title, dates: c.range(b.from, b.to), on: b.from, until: b.to, url: l.url || undefined,
    seenPrice: lodgingTotal(l, nightsOf(b.from, b.to))?.total, status: "da_prenotare", cancelBy: l.freeCancellationUntil,
  };
  const at = open ? bookings.indexOf(open) : bookings.length;
  return [...bookings.slice(0, at), row, ...bookings.slice(at).filter((k) => !(mine(k) && k.status === "da_prenotare"))];
}

export type Extra = { key: string; title: string; on?: ISODate; url?: string; price?: number };

/** Sights and events the family may want tickets for. */
export function extras(trip: Trip): Extra[] {
  return [
    ...(trip.events ?? []).map((e) => ({ key: `ev-${e.id}`, title: e.name, on: e.date, url: e.url })),
    ...trip.pois.filter((p) => p.category !== "ristorante" && p.category !== "natura").map((p) => ({ key: `poi-${p.id}`, title: p.name, url: p.url, price: p.price })),
  ];
}

export type Selection = { lodging: Record<string, string>; extras: string[] };

/**
 * The checklist the accepted plan produces: transport, one lodging per base, the tickets ticked, insurance.
 * Rows the family already has (booked or not) stay.
 */
export function bookingList(trip: Trip, scenario: Scenario | undefined, pick: Selection, c: Ctx, id: () => string): Booking[] {
  const tr = c.t;
  let out = [...trip.bookings];
  const add = (row: Booking) => { if (!out.some((k) => k.id === row.id || k.title === row.title)) out.push(row); };
  // Transport is added only when the family has no flight, train or way-there row yet.
  if (scenario && !out.some((k) => k.kind === "volo" || k.kind === "treno" || k.id.startsWith("tr-"))) {
    for (const row of transportBookings(trip, scenario, c, (n) => `tr-plan-${n}`)) add(row);
  }
  for (const b of trip.bases) {
    const l = b.lodgings.find((x) => x.id === pick.lodging[b.id]);
    if (l) out = withLodging(out, b, l, c, id);
  }
  for (const e of extras(trip)) {
    if (pick.extras.includes(e.key)) add({ id: id(), kind: "biglietti", title: tr("Tickets: {name}", { name: e.title }), on: e.on, url: e.url, seenPrice: e.price, status: "da_prenotare" });
  }
  const insurance = msg("Travel insurance");
  if (!out.some((k) => k.kind === "assicurazione")) add({ id: id(), kind: "assicurazione", title: tr(insurance), status: "da_prenotare" });
  return out;
}

export const listCost = (rows: Booking[]) => rows.reduce((s, b) => s + (b.realPrice ?? b.seenPrice ?? 0), 0);
