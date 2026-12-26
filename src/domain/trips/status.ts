import type { ISODate } from "../calendar/dates";
import type { Trip } from "./types";

export type Choice = "transport" | "lodging";

const booked = (t: Trip, kinds: string[]) => t.bookings.some((b) => kinds.includes(b.kind) && b.status === "prenotato");

/** What is still to be decided before a trip counts as planned. A day trip needs no bed. */
export function missingChoices(t: Trip): Choice[] {
  const transport = !!t.transportMode || booked(t, ["volo", "treno", "auto"]);
  const lodging = t.from === t.to || booked(t, ["alloggio"]) || (t.bases.length > 0 && t.bases.every((b) => b.lodgings.some((l) => l.chosen)));
  return [...(transport ? [] : ["transport" as const]), ...(lodging ? [] : ["lodging" as const])];
}

/** The status that follows from what the family has done so far. */
export function deriveStatus(t: Trip, today: ISODate): Trip["status"] {
  if (!t.destination) return "idea";
  if (t.to < today) return "fatto";
  const missing = missingChoices(t);
  if (!missing.length) return t.bookings.length && t.bookings.every((b) => b.status === "prenotato") ? "prenotato" : "pianificato";
  const started = missing.length < 2 || !!t.plan || t.bases.length > 0 || t.pois.length > 0 || t.days.length > 0 || t.bookings.some((b) => b.status === "prenotato");
  return started ? "in_pianificazione" : "scelto";
}

/** Automatic unless the family set the status by hand. */
export function withStatus(t: Trip, today: ISODate = new Date().toISOString().slice(0, 10)): Trip {
  if (t.statusManual) return t;
  const status = deriveStatus(t, today);
  return status === t.status ? t : { ...t, status };
}
