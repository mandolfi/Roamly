import { transportBookings } from "@/domain/trips/booking-list";
import { transportBudget } from "@/domain/trips/plan";
import { msg, type T } from "@/i18n/core";
import { byCar } from "@/domain/trips/route";
import { LOCAL_ID, retravel, travelEnds } from "@/domain/trips/travel";
import type { TripPatch } from "@/domain/trips/schema";
import type { Scenario } from "@/domain/trips/transport";
import type { BudgetRules } from "@/domain/household/types";
import type { Trip } from "@/domain/trips/types";
const uid = () => crypto.randomUUID().slice(0, 8);

/** Budget and checklist rows that follow from a way of getting there. Rows already booked are kept. */
export function transportPatch(trip: Trip, s: Scenario, c: { t: T; rules: BudgetRules; home?: string }): TripPatch {
  const kept = trip.bookings.filter((b) => !b.id.startsWith("tr-") || b.status === "prenotato");
  const today = new Date().toISOString().slice(0, 10);
  const rows = transportBookings(trip, s, { t: c.t, today, rules: c.rules }, () => `tr-${uid()}`)
    .filter((r) => !kept.some((k) => k.title === r.title));
  const patch: TripPatch = { ...transportBudget(trip, s), bookings: [...kept, ...rows] };
  if (s.mode !== trip.transportMode) {
    // The new way has its own times; a car makes rentals and local trains pointless.
    patch.arriveAt = "";
    patch.leaveAt = "";
    if (byCar(s.mode)) patch.bookings = patch.bookings!.filter((b) => !b.id.startsWith(LOCAL_ID) || b.status === "prenotato");
    if (c.home && trip.days.length) {
      const ends = travelEnds(trip);
      const label = c.t({ aereo: msg("Flight"), treno: msg("Train"), notte: msg("Night train"), auto: msg("Drive"), auto_soste: msg("Drive") }[s.mode]);
      patch.days = retravel(trip.days, { home: c.home, ...ends, first: trip.from, last: trip.to, label });
    }
  }
  return patch;
}
