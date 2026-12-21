import { eachDay } from "../calendar/dates";
import { leaveCostByYear, schoolDaysMissed, type PlanContext } from "../household/context";
import type { BudgetRules, Household } from "../household/types";
import { tripTotals } from "../trips/totals";
import type { Trip } from "../trips/types";

export type AdultSummary = { id: string; name: string; used: number; available: number };

export type YearSummary = {
  adults: AdultSummary[];
  travelDays: number;
  daysPerLeave: number;
  schoolDaysMissed: number;
  planned: number;
  booked: number;
  trips: number;
};

/** Trips that count for the year are those not in "idea" state. */
export function yearSummary(h: Household, year: number, trips: Trip[], ctx: PlanContext, rules: BudgetRules = h.budgetRules): YearSummary {
  const active = trips.filter((t) => t.status !== "idea");
  const adults = h.adults.map((a) => {
    let used = 0;
    for (const t of active) if (t.travellers.length === 0 || t.travellers.includes(a.id)) used += leaveCostByYear(a, t, ctx)[year] ?? 0;
    return { id: a.id, name: a.name, used, available: a.leavePerYear + a.carryOver };
  });
  const days = new Set<string>();
  for (const t of active) for (const d of eachDay(t.from, t.to)) if (d.startsWith(`${year}`)) days.add(d);
  const avgUsed = adults.length ? adults.reduce((s, a) => s + a.used, 0) / adults.length : 0;
  let planned = 0;
  let booked = 0;
  for (const t of active.filter((x) => x.year === year)) {
    const tt = tripTotals(t, rules);
    planned += tt.detailed ?? tt.planned;
    booked += tt.booked;
  }
  return {
    adults,
    travelDays: days.size,
    daysPerLeave: Math.round((days.size / Math.max(1, avgUsed)) * 10) / 10,
    schoolDaysMissed: active.reduce((s, t) => s + schoolDaysMissed(h, t, ctx), 0),
    planned: Math.round(planned),
    booked: Math.round(booked),
    trips: active.length,
  };
}
