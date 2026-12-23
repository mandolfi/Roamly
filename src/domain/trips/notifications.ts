import { addDays, type ISODate } from "../calendar/dates";
import { cancelDate } from "./reminders";
import type { Trip } from "./types";

export type Notice = {
  /** Stable per event, so a dismissed one stays away. */
  id: string;
  kind: "sale" | "cancel" | "start";
  tripId: string;
  tripTitle: string;
  /** The booking's title, for sale and cancel notices. */
  title?: string;
  date: ISODate;
  /** Bookings still open, for start notices. */
  open?: number;
};

/** What the family should know today, most urgent date first. Worked out from the trips; nothing is scheduled. */
export function notifications(trips: Trip[], today: ISODate): Notice[] {
  const out: Notice[] = [];
  for (const t of trips) {
    if (t.to < today) continue;
    const base = { tripId: t.id, tripTitle: t.title };
    for (const b of t.bookings) {
      if (b.status === "da_prenotare") {
        if (b.bookFrom && b.bookFrom <= today && today <= t.from) out.push({ ...base, id: `sale:${b.id}:${b.bookFrom}`, kind: "sale", title: b.title, date: b.bookFrom });
        continue;
      }
      const last = cancelDate(b, t);
      // Two reminders: from 7 days before, and again from 2 days before (dismissing the first keeps the second).
      if (last && last >= today && last <= addDays(today, 7)) {
        out.push({ ...base, id: `cancel${last <= addDays(today, 2) ? 2 : 7}:${b.id}:${last}`, kind: "cancel", title: b.title, date: last });
      }
    }
    const open = t.bookings.filter((b) => b.status === "da_prenotare").length;
    if (open && t.from >= today && t.from <= addDays(today, 14)) out.push({ ...base, id: `start:${t.id}:${t.from}`, kind: "start", date: t.from, open });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
