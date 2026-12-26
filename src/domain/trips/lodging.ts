import { haversineKm } from "../geo";
import { diffDays, type ISODate } from "../calendar/dates";
import type { Lodging } from "./types";

/** The four perks families care about. null/undefined = not known. */
export const PERKS = ["breakfast", "parking", "pool", "freeCancellation"] as const;
export type Perk = (typeof PERKS)[number];

export function nightsOf(from: ISODate, to: ISODate): number {
  return Math.max(1, diffDays(from, to));
}

/** Total for the stay: the exact price when the family entered it, otherwise the per-night estimate. */
export function lodgingTotal(l: Lodging, nights: number): { total: number; exact: boolean } | null {
  if (l.priceTotal != null) return { total: l.priceTotal, exact: true };
  // Zero is how a search says "no price found".
  if (l.priceFrom) return { total: l.priceFrom * nights, exact: false };
  return null;
}

export type BudgetFit = { kind: "within" | "above" | "over"; pct: number };

/** Compared with the family's lodging rule: within it, up to 20 % above, or clearly over. */
export function budgetFit(total: number, nights: number, perNight: number): BudgetFit | null {
  if (!perNight) return null;
  const pct = Math.round((total / (perNight * nights) - 1) * 100);
  if (pct <= 0) return { kind: "within", pct };
  return { kind: pct <= 20 ? "above" : "over", pct };
}

export type Party = { adults: number; childAges: number[] };
export type Area = { south: number; west: number; north: number; east: number };

/** Largest map area (diagonal, km) the agent searches in one go: beyond this the family zooms in. */
export const MAX_AREA_KM = 30;

export function areaDiagonalKm(a: Area): number {
  return haversineKm({ lat: a.south, lng: a.west }, { lat: a.north, lng: a.east });
}

export function inArea(p: { lat?: number; lng?: number }, a: Area): boolean {
  return p.lat != null && p.lng != null && p.lat >= a.south && p.lat <= a.north && p.lng >= a.west && p.lng <= a.east;
}

export function areaCenter(a: Area): { lat: number; lng: number } {
  return { lat: (a.south + a.north) / 2, lng: (a.west + a.east) / 2 };
}

export function validArea(a: unknown): a is Area {
  const o = a as Area;
  return !!o && [o.south, o.west, o.north, o.east].every((v) => typeof v === "number" && Number.isFinite(v))
    && o.south < o.north && o.west < o.east && Math.abs(o.south) <= 90 && Math.abs(o.north) <= 90 && Math.abs(o.west) <= 180 && Math.abs(o.east) <= 180;
}

/** Prefilled searches on the big platforms. Ages are what the platforms need to price family rooms. */
export function platformLinks(q: { place: string; from: ISODate; to: ISODate; party: Party; area?: Area }): Array<{ id: string; label: string; url: string }> {
  const { place, from, to, party } = q;
  const kids = party.childAges.length;
  const booking = new URL("https://www.booking.com/searchresults.html");
  booking.search = new URLSearchParams([
    ["ss", place], ["checkin", from], ["checkout", to], ["group_adults", String(party.adults)], ["group_children", String(kids)],
    ["no_rooms", "1"], ...party.childAges.map((a) => ["age", String(a)] as [string, string]),
  ]).toString();
  const airbnb = new URL(`https://www.airbnb.com/s/${encodeURIComponent(place)}/homes`);
  airbnb.search = new URLSearchParams({ checkin: from, checkout: to, adults: String(party.adults), children: String(kids) }).toString();
  if (q.area) {
    for (const [k, v] of Object.entries({ ne_lat: q.area.north, ne_lng: q.area.east, sw_lat: q.area.south, sw_lng: q.area.west })) airbnb.searchParams.set(k, v.toFixed(5));
    airbnb.searchParams.set("search_by_map", "true");
  }
  const vrbo = new URL("https://www.vrbo.com/search");
  vrbo.search = new URLSearchParams({
    destination: place, startDate: from, endDate: to, adults: String(party.adults),
    ...(kids ? { children: party.childAges.map((a) => `1_${a}`).join(",") } : {}),
  }).toString();
  return [
    { id: "booking", label: "Booking", url: booking.toString() },
    { id: "airbnb", label: "Airbnb", url: airbnb.toString() },
    { id: "vrbo", label: "Vrbo", url: vrbo.toString() },
  ];
}

type Pt = { lat?: number; lng?: number };

/** Straight-line km from a lodging to each address of interest; empty when the lodging is not on the map. */
export function spotDistances<S extends { lat: number; lng: number }>(l: Pt, spots: S[] = []): Array<{ spot: S; km: number }> {
  const { lat, lng } = l;
  return lat == null || lng == null ? [] : spots.map((spot) => ({ spot, km: haversineKm({ lat, lng }, spot) }));
}

/** "Madrid – Centro (Sol / …)" is "Madrid" to a booking site: a longer text makes it drop dates and guests. */
export const cityName = (place: string) => place.split(/\s[–—-]\s|\s\/\s|\(|,/)[0].trim() || place;

/** Only the name of the site, without the remarks a search may add to it. */
export const siteName = (s: string) => s.split(/[(,;]/)[0].trim() || s;
