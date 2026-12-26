import { eachDay } from "../calendar/dates";
import { mergeDays } from "./plan";
import { cityName } from "./lodging";
import { isJourney } from "./travel";
import type { Poi, Trip, TripDay } from "./types";

/** Words too common to tell two activities apart. */
const COMMON = new Set("museum museo park parque walk tour trip boat with from over near evening morning city town centre center visit castle palace beach market open house tower hall gate sankt saint plaza piazza".split(" "));

const words = (s: string, ignore: Set<string>) => s.replace(/\([^)]*\)/g, " ").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  .split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4 && !COMMON.has(w) && !ignore.has(w));

/** City names are in half the activities of a trip: they say nothing about which one it is. */
export function placeWords(t: Pick<Trip, "destination" | "bases">): Set<string> {
  return new Set([t.destination?.name, ...t.bases.map((b) => b.place.name)].flatMap((n) => (n ? words(cityName(n), new Set()) : [])));
}

/** "Vasa Museum (Vasamuseet)" in the list is "Vasa Museum" in the day: same activity. */
export function sameActivity(a: string, b: string, ignore: Set<string> = new Set()): boolean {
  const plain = (s: string) => s.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  const x = plain(a), y = plain(b);
  if (x === y) return true;
  if (isJourney(a) || isJourney(b)) return false;
  const other = new Set(words(b, ignore));
  return words(a, ignore).some((w) => other.has(w));
}

/** The day each activity is on: what the day-by-day plan says wins over what the list remembers. */
export function scheduled(t: Pick<Trip, "from" | "to" | "days" | "pois" | "destination" | "bases">): Poi[] {
  const dates = eachDay(t.from, t.to);
  const ignore = placeWords(t);
  return t.pois.map((p) => {
    const found = t.days.find((d) => d.stops.some((s) => sameActivity(p.name, s, ignore)));
    const day = found ? dates.indexOf(found.date) : p.day;
    return day === p.day || day === -1 ? p : { ...p, day };
  });
}

/** Moves an activity (by its name) to a day, or off the days, keeping the day-by-day plan and the list in step. */
export function moveActivity(t: Pick<Trip, "from" | "to" | "days" | "pois" | "destination" | "bases">, name: string, target: number | null): { days: TripDay[]; pois: Poi[] } {
  const dates = eachDay(t.from, t.to);
  const ignore = placeWords(t);
  const is = (s: string) => sameActivity(name, s, ignore);
  // The words already in the plan are the family's or the agent's: keep them.
  const text = t.days.flatMap((d) => d.stops).find(is) ?? name;
  let days: TripDay[] = t.days.map((d) => (d.stops.some(is) ? { ...d, stops: d.stops.filter((s) => !is(s)), edited: true } : d));
  if (target != null && dates[target]) {
    const date = dates[target];
    if (!days.some((d) => d.date === date)) days = [...days, { date, stops: [], costs: {} }].sort((a, b) => a.date.localeCompare(b.date));
    days = days.map((d) => (d.date === date ? { ...d, stops: [...d.stops, text].slice(0, 20), edited: true } : d));
  }
  const pois = t.pois.map((p) => (sameActivity(p.name, name, ignore) ? { ...p, day: target ?? undefined } : p));
  return { days, pois };
}

/** The agent's new days replace the ones the family did not edit; an empty day keeps its costs. */
export function rewriteDays(t: Trip, raw: Parameters<typeof mergeDays>[1]): Pick<Trip, "days" | "pois"> {
  const ignore = placeWords(t);
  const dropped = t.days.filter((d) => !d.edited).flatMap((d) => d.stops);
  const days = mergeDays({ ...t, days: t.days.map((d) => (d.edited ? d : { date: d.date, costs: d.costs, km: d.km, driveHours: d.driveHours, stops: [] })) }, raw);
  // An activity that was only in the old text loses its day.
  const pois = t.pois.map((p) => (dropped.some((s) => sameActivity(p.name, s, ignore)) ? { ...p, day: undefined } : p));
  return { days, pois };
}
