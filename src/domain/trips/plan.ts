import { cityName } from "./lodging";
import type { ISODate } from "../calendar/dates";
import { addDays } from "../calendar/dates";
import { transportScenarios, type Scenario, type TransportMode } from "./transport";
import type { Base, Lodging, Trip, TripDay } from "./types";

export type Pace = "calm" | "normal" | "full";
export type PlanPrefs = { pace: Pace; mode: TransportMode | "any"; lodging: Lodging["kind"] | "any"; mustSee: string };
export type TripPlan = { prefs: PlanPrefs; done: string[]; /** Lodging names already proposed or dismissed: never proposed again. */ seen?: string[]; /** The answers changed: the route step writes the days again. */ redo?: boolean };
export type TripEvent = { id: string; name: string; date: ISODate; url: string; note?: string; place?: string };

/** Lodging proposals wanted per base. */
export const TOP_LODGINGS = 3;

/** In the order the agent works. Lodging has one step per base, known once the route exists. */
export function planSteps(t: Trip): string[] {
  return ["transport", "route", "sights", "events", ...(t.bases.length ? t.bases.map((b) => `lodging:${b.id}`) : ["lodging"])];
}

export function nextStep(t: Trip): string | null {
  return t.plan ? planSteps(t).find((s) => !t.plan!.done.includes(s)) ?? null : null;
}

/** The mode the family asked for; otherwise the cheapest sensible one that is not far slower than the fastest. */
export function pickScenario(all: Scenario[], wanted: PlanPrefs["mode"]): Scenario | undefined {
  if (wanted !== "any") return all.find((s) => s.mode === wanted) ?? pickScenario(all, "any");
  const ok = all.filter((s) => s.sensible && s.mode !== "auto_soste");
  const fastest = Math.min(...ok.map((s) => s.hours));
  return ok.filter((s) => s.hours <= fastest + 4).sort((a, b) => a.cost - b.cost)[0] ?? ok[0];
}

export function scenariosFor(t: Trip, q: Pick<Parameters<typeof transportScenarios>[0], "home" | "homeCountry" | "party" | "rules">): Scenario[] {
  if (!t.destination) return [];
  return transportScenarios({ ...q, dest: t.destination, destCountry: t.destination.country, from: t.from, to: t.to, agent: t.travel, stops: t.stops, returnStops: t.returnStops, returnDirect: t.returnDirect });
}

/** Budget inputs that follow from the chosen way of getting there. */
export function transportBudget(t: Trip, s: Scenario): Pick<Trip, "transportMode" | "budget"> {
  const car = s.mode === "auto" || s.mode === "auto_soste";
  // For the car, fuel comes from the family's budget rule (km); tolls, vignettes and nights on the way are the "transport" part.
  const transport = car ? s.lines.filter((l) => l.kind !== "fuel").reduce((x, l) => x + l.amount, 0) : s.cost;
  return { transportMode: s.mode, budget: { ...t.budget, useCar: car, km: s.km ?? 0, transport: Math.round(transport) } };
}

/** The agent's bases made safe: inside the trip, in order, covering it without gaps. Empty means unusable. */
export function fitBases(t: Trip, raw: Array<Omit<Base, "id" | "lodgings">>): Array<Omit<Base, "id" | "lodgings">> {
  const sorted = raw.filter((b) => b.to > t.from && b.from < t.to).sort((a, b) => a.from.localeCompare(b.from));
  const out: typeof sorted = [];
  let start = t.from;
  for (const b of sorted) {
    const to = b.to > t.to ? t.to : b.to;
    if (to <= start) continue;
    out.push({ ...b, from: start, to });
    start = to;
  }
  if (out.length) out[out.length - 1].to = t.to;
  return out;
}

/** Keeps every day the family already filled in; adds the agent's days for the others. */
export function mergeDays(t: Trip, raw: Array<{ date: ISODate; stops: string[]; note: string }>): TripDay[] {
  const have = new Map(t.days.map((d) => [d.date, d]));
  const out: TripDay[] = [];
  for (let d = t.from; d <= t.to; d = addDays(d, 1)) {
    const mine = have.get(d);
    const theirs = raw.find((x) => x.date === d);
    const used = mine && (mine.stops.length || mine.note || mine.start || mine.end);
    if (mine && used) out.push(mine);
    else if (theirs) out.push({ ...(mine ?? { costs: {} }), date: d, stops: theirs.stops.slice(0, 20), note: theirs.note.slice(0, 1000) || undefined });
    else if (mine) out.push(mine);
  }
  return out;
}

/** The stay an event falls outside of, when it is in one of the trip's cities and dated while the family is in another. */
export function elsewhere(t: Pick<Trip, "bases">, e: { name: string; date: ISODate; place?: string }): Base | undefined {
  const where = (e.place || e.name).toLowerCase();
  const stays = t.bases.filter((b) => where.includes(cityName(b.place.name).toLowerCase()));
  return stays.some((b) => e.date >= b.from && e.date <= b.to) ? undefined : stays[0];
}

/** Only events with a source and a date inside the trip. */
export function validEvents(t: Trip, raw: Array<Omit<TripEvent, "id">>): Array<Omit<TripEvent, "id">> {
  return raw.filter((e) => e.name.trim() && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.date >= t.from && e.date <= t.to && /^https?:\/\/\S+$/.test(e.url) && !elsewhere(t, e));
}
