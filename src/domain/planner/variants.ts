import { addDays, isWeekend, rangeDays, weekday, type ISODate, type Range } from "../calendar/dates";
import { isHoliday, leaveCost, schoolDaysMissed, type PlanContext } from "../household/context";
import type { Household } from "../household/types";
import type { Period } from "./periods";

export type Variant = {
  id: string;
  periodId: string;
  label: string;
  from: ISODate;
  to: ISODate;
  days: number;
  /** Leave days per adult id. */
  leave: Record<string, number>;
  schoolDaysMissed: number;
  /** Free days per leave day (average over adults). */
  yield: number;
  best: boolean;
};

/** How far custom dates may go outside a period; the family sees the cost (leave, school days lost). */
export const CUSTOM_OVERFLOW_DAYS = 4;

const SHORT = 10;
const TWO_WEEKS = 17;

function freeForAdults(d: ISODate, ctx: PlanContext): boolean {
  return isWeekend(d) || isHoliday(d, ctx);
}

/** Grow a window over adjacent weekend/holiday days, staying inside the period. */
function extend(r: Range, p: Period, ctx: PlanContext): Range {
  let { from, to } = r;
  while (addDays(from, -1) >= p.from && freeForAdults(addDays(from, -1), ctx)) from = addDays(from, -1);
  while (addDays(to, 1) <= p.to && freeForAdults(addDays(to, 1), ctx)) to = addDays(to, 1);
  return { from, to };
}

function nextSaturday(d: ISODate): ISODate {
  let x = d;
  while (weekday(x) !== 6) x = addDays(x, 1);
  return x;
}

function prevSunday(d: ISODate): ISODate {
  let x = d;
  while (weekday(x) !== 0) x = addDays(x, -1);
  return x;
}

export function makeVariant(r: Range, label: string, p: Period, h: Household, ctx: PlanContext): Variant {
  const leave: Record<string, number> = {};
  for (const a of h.adults) leave[a.id] = leaveCost(a, r, ctx);
  const avg = h.adults.length ? Object.values(leave).reduce((s, x) => s + x, 0) / h.adults.length : 0;
  const days = rangeDays(r);
  return {
    id: `${p.id}:${r.from}:${r.to}`,
    periodId: p.id,
    label,
    from: r.from,
    to: r.to,
    days,
    leave,
    schoolDaysMissed: schoolDaysMissed(h, r, ctx),
    yield: Math.round((days / Math.max(1, avg)) * 10) / 10,
    best: false,
  };
}

/** Saturday-to-Sunday window of `weeks` weeks starting at `sat`, moved earlier to fit the period. */
function weekWindow(sat: ISODate, weeks: number, p: Period): Range | null {
  let from = sat;
  let to = addDays(from, 7 * weeks + 1);
  while (to > p.to) {
    from = addDays(from, -7);
    to = addDays(to, -7);
  }
  if (from < p.from) {
    from = nextSaturday(p.from);
    to = addDays(from, 7 * weeks + 1);
    if (to > p.to) return null;
  }
  return { from, to };
}

function summerAnchor(p: Period): ISODate {
  const y = Number(p.to.slice(0, 4));
  const ferragosto = `${y}-08-16`;
  if (p.from <= `${y}-08-31` && p.to >= ferragosto) return nextSaturday(ferragosto);
  return nextSaturday(p.from);
}

/** At most 3 variants per period. */
export function buildVariants(p: Period, h: Household, ctx: PlanContext): Variant[] {
  const len = rangeDays(p);
  const windows: Array<[Range, string]> = [];
  if (p.kind !== "school" || len <= SHORT) {
    windows.push([{ from: p.from, to: p.to }, len <= 4 ? "Weekend lungo" : "Tutto il periodo"]);
  } else if (len <= TWO_WEEKS) {
    const sat1 = weekday(p.from) === 6 ? p.from : nextSaturday(p.from);
    const w1 = extend({ from: p.from, to: addDays(sat1, 8) > p.to ? p.to : addDays(sat1, 8) }, p, ctx);
    const sun2 = weekday(p.to) === 0 ? p.to : prevSunday(p.to);
    const w2 = extend({ from: addDays(sun2, -8) < p.from ? p.from : addDays(sun2, -8), to: p.to }, p, ctx);
    windows.push([w1, "1ª settimana"]);
    if (w2.from !== w1.from || w2.to !== w1.to) windows.push([w2, "2ª settimana"]);
    windows.push([{ from: p.from, to: p.to }, "Tutto il periodo"]);
  } else {
    const anchor = summerAnchor(p);
    for (const k of [1, 2, 3]) {
      const w = weekWindow(anchor, k, p);
      if (w) windows.push([extend(w, p, ctx), k === 1 ? "1 settimana" : `${k} settimane`]);
    }
    if (!windows.length) windows.push([{ from: p.from, to: p.to }, "Tutto il periodo"]);
  }
  const seen = new Set<string>();
  const vs = windows
    .filter(([r]) => { const k = `${r.from}:${r.to}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, 3)
    .map(([r, label]) => makeVariant(r, label, p, h, ctx))
    .filter((v) => v.schoolDaysMissed === 0);
  if (vs.length > 1) {
    const best = vs.reduce((a, b) => (b.yield > a.yield ? b : a));
    best.best = true;
  }
  return vs;
}

/** Move a variant by whole weeks inside its period; null if it would leave the period. */
export function shiftVariant(v: Variant, weeks: number, p: Period, h: Household, ctx: PlanContext): Variant | null {
  const from = addDays(v.from, 7 * weeks);
  const to = addDays(v.to, 7 * weeks);
  if (from < p.from || to > p.to) return null;
  const nv = makeVariant({ from, to }, v.label, p, h, ctx);
  return nv.schoolDaysMissed === 0 ? nv : null;
}
