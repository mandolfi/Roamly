import { addDays } from "../calendar/dates";
import { haversineKm } from "../geo";
import type { Party } from "./lodging";
import { cityName } from "./lodging";
import { byCar } from "./route";
import type { Base, Trip, TripDay } from "./types";


const clock = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60) % 60).padStart(2, "0")}`;

/** When the family gets there and leaves again, until they say otherwise. `hours` is the way there, door to door. */
export function travelTimes(t: Pick<Trip, "transportMode" | "arriveAt" | "leaveAt">, hours?: number): { arrive: string; leave: string } {
  const usual = t.transportMode === "aereo" ? { arrive: "13:00", leave: "15:00" }
    : t.transportMode === "notte" ? { arrive: "09:00", leave: "19:00" }
    : { arrive: clock(Math.min(8 + (hours ?? 6), 22)), leave: "10:00" };
  return { arrive: t.arriveAt || usual.arrive, leave: t.leaveAt || usual.leave };
}

/** A stop that is the journey itself, as the agent or the family writes it. */
const JOURNEY = /^(night train|train|flight|fly|drive|car|volo|treno|auto|in auto|flug|zug|nachtzug|fahrt|autofahrt)\b/i;

export const isJourney = (stop: string) => JOURNEY.test(stop);

/** The airport or station a transfer just before leads to: the journey home starts there. */
const HUB = /[–-]\s*([^–-]+?)\s+(airport|flughafen|aeroporto)\b/i;

/** After a change of transport, the first and last day say the new way. Days the family edited stay. */
export function retravel(days: TripDay[], q: { home: string; arrive: string; depart: string; first: string; last: string; label: string }): TripDay[] {
  return days.map((d) => {
    if (d.edited) return d;
    const stops = [...d.stops];
    if (d.date === q.first && JOURNEY.test(stops[0] ?? "")) stops[0] = `${q.label}: ${q.home} – ${q.arrive}`;
    const end = stops.length - 1;
    if (d.date === q.last && JOURNEY.test(stops[end] ?? "")) stops[end] = `${q.label}: ${stops[end - 1]?.match(HUB)?.[1] ?? q.depart} – ${q.home}`;
    return { ...d, stops };
  });
}

/** Where the journey there ends and the journey home starts: the first and last place slept in. */
export function travelEnds(t: Pick<Trip, "bases" | "destination">): { arrive: string; depart: string } {
  const fallback = cityName(t.destination?.name ?? "");
  const at = (b?: Base) => (b ? cityName(b.place.name) : fallback);
  return { arrive: at(t.bases[0]), depart: at(t.bases.at(-1)) };
}

export type Leg = { from: Base; to: Base; date: string };

/** Moves between places during the trip. */
export function legs(bases: Base[]): Leg[] {
  return bases.slice(1).flatMap((to, i) => {
    const from = bases[i];
    return haversineKm(from.place, to.place) > 30 ? [{ from, to, date: to.from }] : [];
  });
}

export const LOCAL_ID = "loc-";
export type Local = "noleggio" | "treno";

const RENTAL_PER_DAY = 55;
const RAIL_PER_KM = 0.12;

/** Rough figures for getting around: road km from straight lines, a family rental car or rail fares. */
export function localEstimate(mode: Local, l: Leg, party: Party, fuelPerKm: number) {
  const km = Math.round(haversineKm(l.from.place, l.to.place) * 1.25);
  return mode === "noleggio"
    ? { km, hours: km / 80, cost: Math.round(km * fuelPerKm) }
    : { km, hours: km / 90, cost: Math.round(km * RAIL_PER_KM * (party.adults + party.childAges.length * 0.5)) };
}

export const rentalDays = (l: Leg[], from: string, to: string) => {
  if (!l.length) return 0;
  let n = 1;
  for (let d = from; d < to; d = addDays(d, 1)) n++;
  return n;
};
export const rentalCost = (days: number) => days * RENTAL_PER_DAY;

/** A drive brings its own car: no local transport then. */
export const needsLocal = (t: Pick<Trip, "bases" | "transportMode">) => !byCar(t.transportMode) && legs(t.bases).length > 0;

