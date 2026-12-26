import { LOCAL_ID } from "./travel";
import { rangeDays } from "../calendar/dates";
import { estimateVariantBudget } from "../budget";
import type { BudgetRules } from "../household/types";
import type { Trip } from "./types";

export type TripTotals = { planned: number; detailed: number | null; booked: number; toBook: number; diff: number };

/** Planned = rough estimate; detailed = from day costs + chosen lodgings when present; booked = real prices. */
export function tripTotals(t: Trip, rules: BudgetRules): TripTotals {
  const days = rangeDays({ from: t.from, to: t.to });
  // Getting around on the spot comes on top of the way there.
  const local = t.bookings.filter((b) => b.id.startsWith(LOCAL_ID)).reduce((s, b) => s + (b.seenPrice ?? 0), 0);
  const planned = estimateVariantBudget(rules, { days, ...t.budget }).total + local;
  const dayCosts = t.days.reduce((s, d) => s + Object.values(d.costs).reduce((a, b) => a + (b ?? 0), 0), 0);
  const lodging = t.bases.reduce((s, b) => {
    const c = b.lodgings.find((l) => l.chosen);
    return s + (c?.priceTotal ?? 0);
  }, 0);
  const detailed = dayCosts + lodging > 0 ? Math.round((dayCosts + lodging + t.budget.transport + local) * 100) / 100 : null;
  const booked = t.bookings.filter((b) => b.status === "prenotato").reduce((s, b) => s + (b.realPrice ?? b.seenPrice ?? 0), 0);
  const toBook = t.bookings.filter((b) => b.status === "da_prenotare").reduce((s, b) => s + (b.seenPrice ?? 0), 0);
  const reference = detailed ?? planned;
  return { planned, detailed, booked, toBook, diff: Math.round((booked - reference) * 100) / 100 };
}
