import { transportBookings } from "@/domain/trips/booking-list";
import { transportBudget } from "@/domain/trips/plan";
import type { T } from "@/i18n/core";
import type { TripPatch } from "@/domain/trips/schema";
import type { Scenario } from "@/domain/trips/transport";
import type { BudgetRules } from "@/domain/household/types";
import type { Trip } from "@/domain/trips/types";
import { uid } from "./fields";

/** Budget and checklist rows that follow from a way of getting there. Rows already booked are kept. */
export function transportPatch(trip: Trip, s: Scenario, c: { t: T; rules: BudgetRules }): TripPatch {
  const kept = trip.bookings.filter((b) => !b.id.startsWith("tr-") || b.status === "prenotato");
  const today = new Date().toISOString().slice(0, 10);
  const rows = transportBookings(trip, s, { t: c.t, today, rules: c.rules }, () => `tr-${uid()}`)
    .filter((r) => !kept.some((k) => k.title === r.title));
  return { ...transportBudget(trip, s), bookings: [...kept, ...rows] };
}
