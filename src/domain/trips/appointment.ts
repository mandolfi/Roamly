import type { T } from "@/i18n/core";
import type { Appointment } from "./calendar-file";
import { bookingDates, cancelDate } from "./reminders";
import type { Booking, Trip } from "./types";

export type What = "event" | "cancel";

/** The appointment for a booked item: the thing itself, or the last day to cancel it. Null when there is no date. */
export function appointment(b: Booking, t: Trip, what: What, tr: T): Appointment | null {
  const common = { uid: `${b.id}-${what}`, location: t.destination?.name, url: b.url || undefined };
  if (what === "event") {
    const d = bookingDates(b, t);
    return d ? { ...common, ...d, title: b.title } : null;
  }
  const last = cancelDate(b, t);
  return last ? { ...common, from: last, to: last, title: tr("Last day to cancel: {title}", { title: b.title }), alertDaysBefore: 2 } : null;
}
