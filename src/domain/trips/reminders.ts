import type { ISODate } from "../calendar/dates";
import type { Booking, Trip } from "./types";

/** The chosen lodging a lodging booking stands for: its base is named in the booking's title. */
function baseOf(b: Booking, t: Trip) {
  if (b.kind !== "alloggio") return undefined;
  return t.bases.find((x) => b.title.includes(x.place.name)) ?? (t.bases.length === 1 ? t.bases[0] : undefined);
}

/** When the booked thing happens. Null when nothing tells (e.g. a museum ticket with no date yet). */
export function bookingDates(b: Booking, t: Trip): { from: ISODate; to: ISODate } | null {
  if (b.on) return { from: b.on, to: b.until && b.until > b.on ? b.until : b.on };
  const base = baseOf(b, t);
  if (base) return { from: base.from, to: base.to };
  if (b.kind === "volo" || b.kind === "treno") return { from: t.from, to: t.from };
  if (b.kind === "auto" || b.kind === "assicurazione") return { from: t.from, to: t.to };
  return null;
}

/** Last day of free cancellation: typed on the booking, else read on the chosen lodging. */
export function cancelDate(b: Booking, t: Trip): ISODate | null {
  return b.cancelBy ?? baseOf(b, t)?.lodgings.find((l) => l.chosen)?.freeCancellationUntil ?? null;
}
