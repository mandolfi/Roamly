import { addDays, type ISODate } from "../calendar/dates";
import type { Booking, BookingKind, Trip } from "./types";

/** Transport first (prices rise, seats go), then a place to sleep, car, tickets, insurance. */
const ORDER: BookingKind[] = ["volo", "treno", "alloggio", "auto", "biglietti", "assicurazione", "altro"];
/** "Later" hides an item for this long. */
export const LATER_DAYS = 7;

export type Waiting = { booking: Booking; until: ISODate; reason: "sale" | "later" };
export type Queue = { current?: Booking; done: number; total: number; waiting: Waiting[] };

export function bookingQueue(trip: Trip, today: ISODate): Queue {
  const open: Booking[] = [];
  const waiting: Waiting[] = [];
  for (const b of trip.bookings) {
    if (b.status === "prenotato") continue;
    if (b.bookFrom && b.bookFrom > today) waiting.push({ booking: b, until: b.bookFrom, reason: "sale" });
    else if (b.later && b.later > today) waiting.push({ booking: b, until: b.later, reason: "later" });
    else open.push(b);
  }
  // Skipped items come back after all the others, in the order they were skipped.
  open.sort((a, b) => (a.skipped ?? 0) - (b.skipped ?? 0) || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  return {
    current: open[0],
    done: trip.bookings.filter((b) => b.status === "prenotato").length,
    total: trip.bookings.length,
    waiting: waiting.sort((a, b) => a.until.localeCompare(b.until)),
  };
}

export const later = (today: ISODate) => addDays(today, LATER_DAYS);

/** The booked items in the order the family meets them: by date, transport before the rest on the same day. */
export function travelOrder(trip: Trip): Booking[] {
  return trip.bookings.filter((b) => b.status === "prenotato")
    .sort((a, b) => (a.on ?? trip.from).localeCompare(b.on ?? trip.from) || ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
}
