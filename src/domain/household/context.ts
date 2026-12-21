import { eachDay, inRange, isWeekend, weekday, type ISODate, type Range } from "../calendar/dates";
import { publicHolidays, type Holiday } from "../calendar/holidays";
import { schoolClosures, type SchoolBlock } from "../calendar/school";
import type { Adult, Child, Household } from "./types";

/** Everything date logic needs about a household, precomputed for a set of years. */
export type PlanContext = {
  holidays: Map<ISODate, Holiday>;
  school: SchoolBlock[];
  /** Per year: whether school data is missing/partial, and its notes. */
  schoolInfo: Record<number, { missing: boolean; coveredUntil: ISODate | null; unverified: boolean; sources: string[] }>;
};

export function buildContext(h: Household, years: number[]): PlanContext {
  const holidays = new Map<ISODate, Holiday>();
  const school: SchoolBlock[] = [];
  const schoolInfo: PlanContext["schoolInfo"] = {};
  for (const y of years) {
    for (const hd of publicHolidays(h.regionCode, y)) holidays.set(hd.date, hd);
    const s = schoolClosures(h.regionCode, y);
    school.push(...s.blocks);
    schoolInfo[y] = { missing: s.missing, coveredUntil: s.coveredUntil, unverified: s.unverified, sources: s.sources };
  }
  return { holidays, school, schoolInfo };
}

export function isHoliday(d: ISODate, ctx: PlanContext): boolean {
  return ctx.holidays.has(d);
}

export function isSchoolClosed(d: ISODate, ctx: PlanContext): boolean {
  return ctx.school.some((b) => d >= b.from && d <= b.to);
}

/** Is the child free on this day (no school/Kita attendance expected)? */
export function isChildFree(c: Child, d: ISODate, ctx: PlanContext): boolean {
  if (isWeekend(d) || isHoliday(d, ctx)) return true;
  if (c.manualClosures.some((r) => inRange(d, r))) return true;
  if (c.attends === "none") return true;
  if (c.attends !== "school") return false;
  if (c.manualOpenDays.includes(d)) return false;
  return isSchoolClosed(d, ctx);
}

export function isWorkDay(a: Adult, d: ISODate, ctx: PlanContext): boolean {
  const wd = weekday(d) === 0 ? 7 : weekday(d);
  if (!a.workDays.includes(wd)) return false;
  if (isHoliday(d, ctx)) return false;
  return !a.companyClosures.some((r) => inRange(d, r));
}

/** Leave days an adult spends to be free over the whole range. */
export function leaveCost(a: Adult, r: Range, ctx: PlanContext): number {
  return eachDay(r.from, r.to).filter((d) => isWorkDay(a, d, ctx)).length;
}

/** Leave cost split by calendar year (for periods across New Year). */
export function leaveCostByYear(a: Adult, r: Range, ctx: PlanContext): Record<number, number> {
  const out: Record<number, number> = {};
  for (const d of eachDay(r.from, r.to)) {
    if (!isWorkDay(a, d, ctx)) continue;
    const y = Number(d.slice(0, 4));
    out[y] = (out[y] ?? 0) + 1;
  }
  return out;
}

/** School days a constrained child would miss over the range. */
export function schoolDaysMissed(h: Household, r: Range, ctx: PlanContext): number {
  let n = 0;
  for (const d of eachDay(r.from, r.to)) {
    if (h.children.some((c) => c.attends !== "none" && !c.canSkip && !isChildFree(c, d, ctx))) n++;
  }
  return n;
}
