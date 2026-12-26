import type { Place, Trip } from "./types";

export const byCar = (mode: Trip["transportMode"]) => mode === "auto" || mode === "auto_soste";

/** Stops matter when the family drives, or for a tour whose way of travelling is still open. */
export const hasRoadRoute = (t: Pick<Trip, "transportMode" | "type" | "stops">) =>
  t.transportMode ? byCar(t.transportMode) : t.type === "roadtrip" || t.stops.length > 0;

/** Stops on the way back: none when driving straight home, else their own list, else the way out reversed. */
export function returnStopsOf(t: Pick<Trip, "stops" | "returnStops" | "returnDirect">): Place[] {
  if (t.returnDirect) return [];
  return t.returnStops ?? [...t.stops].reverse();
}

type Stop = Place & { why?: string };
const pick = (s: Stop): Place => ({ name: s.name, lat: s.lat, lng: s.lng });

/** Adds the agent's stopovers without losing or repeating the family's own. */
export function withStops(t: Trip, found: { stops: Stop[]; back: Stop[] }): Trip {
  const add = (have: Place[], more: Stop[]) => [...have, ...more.filter((s) => !have.some((h) => h.name === s.name)).map(pick)];
  const next = { ...t, stops: add(t.stops, found.stops) };
  if (!t.returnDirect && found.back.length) next.returnStops = add(t.returnStops ?? [], found.back);
  return next;
}
