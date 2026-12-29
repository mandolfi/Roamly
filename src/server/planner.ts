import "server-only";
import { eachDay, isWeekend, type ISODate } from "@/domain/calendar/dates";
import { estimateVariantBudget } from "@/domain/budget";
import { buildContext, isHoliday, isSchoolClosed, isWorkDay } from "@/domain/household/context";
import type { Household } from "@/domain/household/types";
import type { T } from "@/i18n/core";
import { calName } from "@/i18n/names";
import { findPeriods, type Period } from "@/domain/planner/periods";
import { yearSummary, type YearSummary } from "@/domain/planner/summary";
import { buildVariants, type Variant } from "@/domain/planner/variants";
import { tripTotals } from "@/domain/trips/totals";
import type { Trip } from "@/domain/trips/types";
import { boardFor, type DestinationSearch, type SearchPrefs } from "@/domain/search";

export type DayCell = { d: ISODate; we: boolean; hol?: string; school: boolean; trip?: string; leave: boolean };

export type TripLite = Pick<Trip, "id" | "title" | "from" | "to" | "status" | "type" | "periodId"> & { budget: number; booked: number };

export type PlannerData = {
  year: number;
  household: Pick<Household, "name" | "regionCode" | "homeCity"> & { adults: Array<{ id: string; name: string }> };
  days: DayCell[];
  periods: Array<Period & { variants: Variant[]; roughBudget: Record<string, number> }>;
  trips: TripLite[];
  /** Idea board per period id. */
  boards: Record<string, DestinationSearch>;
  /** Searches the free plan has left this year; null with the pass. */
  searchesLeft: number | null;
  agent: boolean;
  /** Preferences of the family's last search. */
  searchPrefs?: SearchPrefs;
  summary: YearSummary;
  school: { missing: boolean; coveredUntil: string | null; unverified: boolean; sources: string[] };
  deadlines: Array<{ tripId: string; tripTitle: string; title: string; cancelBy: string }>;
};

export function plannerData(
  h: Household, year: number, trips: Trip[], searches: DestinationSearch[] = [],
  opts: { searchesLeft: number | null; agent: boolean } = { searchesLeft: null, agent: false },
  t: T = (k) => k,
): PlannerData {
  const ctx = buildContext(h, [year - 1, year, year + 1]);
  const periods = findPeriods(h, year, ctx).map((p) => {
    const variants = buildVariants(p, h, ctx);
    const roughBudget: Record<string, number> = {};
    for (const v of variants) roughBudget[v.id] = estimateVariantBudget(h.budgetRules, { days: v.days, transport: 0, useCar: false, km: 0, lodging: true }).total;
    return {
      ...p, name: p.kind === "manual" ? p.name : calName(p.name, t),
      variants: variants.map((v) => ({ ...v, label: calName(v.label, t) })), roughBudget,
    };
  });
  const yearTrips = trips.filter((t) => t.from <= `${year}-12-31` && t.to >= `${year}-01-01`);
  const firstAdult = h.adults[0];
  const schoolKids = h.children.some((c) => c.attends === "school");
  const days: DayCell[] = eachDay(`${year}-01-01`, `${year}-12-31`).map((d) => {
    const trip = yearTrips.find((t) => t.status !== "idea" && d >= t.from && d <= t.to);
    return {
      d,
      we: isWeekend(d),
      hol: isHoliday(d, ctx) ? calName(ctx.holidays.get(d)!.name, t) : undefined,
      school: schoolKids && isSchoolClosed(d, ctx),
      trip: trip?.id,
      leave: !!trip && !!firstAdult && isWorkDay(firstAdult, d, ctx),
    };
  });
  const today = new Date().toISOString().slice(0, 10);
  const in14 = new Date(Date.now() + 14 * 86_400_000).toISOString().slice(0, 10);
  const deadlines = yearTrips.flatMap((t) =>
    t.bookings
      .filter((b) => b.status === "prenotato" && b.cancelBy && b.cancelBy >= today && b.cancelBy <= in14)
      .map((b) => ({ tripId: t.id, tripTitle: t.title, title: b.title, cancelBy: b.cancelBy! })),
  );
  return {
    year,
    household: { name: h.name, regionCode: h.regionCode, homeCity: h.homeCity, adults: h.adults.map((a) => ({ id: a.id, name: a.name })) },
    days,
    periods,
    trips: yearTrips.map((t) => {
      const tt = tripTotals(t, h.budgetRules);
      return { id: t.id, title: t.title, from: t.from, to: t.to, status: t.status, type: t.type, periodId: t.periodId, budget: tt.detailed ?? tt.planned, booked: tt.booked };
    }),
    boards: Object.fromEntries(periods.flatMap((p) => {
      const b = boardFor(searches, p.id);
      if (!b) return [];
      // A choice whose trip was deleted no longer holds: the period is open again.
      const gone = b.tripId && !trips.some((t) => t.id === b.tripId);
      return [[p.id, gone ? { ...b, tripId: undefined, chosenId: undefined } : b]];
    })),
    ...opts,
    searchPrefs: h.searchPrefs,
    summary: yearSummary(h, year, trips, ctx),
    school: ctx.schoolInfo[year],
    deadlines,
  };
}
