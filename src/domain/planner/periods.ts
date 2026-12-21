import { addDays, isWeekend, type ISODate } from "../calendar/dates";
import { isChildFree, isHoliday, isSchoolClosed, type PlanContext } from "../household/context";
import { isConstrained, type Child, type Household } from "../household/types";

export type PeriodKind = "school" | "bridge" | "manual";

export type Period = { id: string; kind: PeriodKind; name: string; from: ISODate; to: ISODate };

/** Children whose availability defines the periods. */
export function relevantChildren(h: Household): Child[] {
  const constrained = h.children.filter(isConstrained);
  if (constrained.length) return constrained;
  return h.children.filter((c) => c.attends !== "none");
}

function familyFree(kids: Child[], d: ISODate, ctx: PlanContext): boolean {
  return kids.every((c) => isChildFree(c, d, ctx));
}

/** A day that is free only because of a closure (not a weekend/public holiday). */
function isClosureDay(kids: Child[], d: ISODate, ctx: PlanContext): boolean {
  return !isWeekend(d) && !isHoliday(d, ctx) && familyFree(kids, d, ctx);
}

function blockName(from: ISODate, to: ISODate, ctx: PlanContext): string {
  const b = ctx.school.find((x) => x.from <= to && x.to >= from && x.to >= x.from);
  return b?.name ?? "Chiusura";
}

/** Free periods overlapping the calendar year: school closures, bridges, manual periods. Sorted, non-overlapping. */
export function findPeriods(h: Household, year: number, ctx: PlanContext): Period[] {
  const kids = relevantChildren(h);
  const start = addDays(`${year}-01-01`, -20);
  const end = addDays(`${year}-12-31`, 20);
  const out: Period[] = [];

  // Runs of consecutive free days.
  let runStart: ISODate | null = null;
  const free = (d: ISODate) => (kids.length ? familyFree(kids, d, ctx) : isWeekend(d) || isHoliday(d, ctx));
  const flush = (runEnd: ISODate) => {
    if (!runStart) return;
    const from = runStart;
    runStart = null;
    if (from > `${year}-12-31` || runEnd < `${year}-01-01`) return;
    const days = Math.round((Date.parse(runEnd) - Date.parse(from)) / 86_400_000) + 1;
    let hasClosure = false;
    let hasHoliday = false;
    for (let d = from; d <= runEnd; d = addDays(d, 1)) {
      if (kids.length && isClosureDay(kids, d, ctx)) hasClosure = true;
      if (!isWeekend(d) && isHoliday(d, ctx)) hasHoliday = true;
    }
    if (hasClosure && days >= 3) {
      const name = blockName(from, runEnd, ctx);
      out.push({ id: `school:${from}`, kind: "school", name, from, to: runEnd });
    } else if (hasHoliday && days >= 3) {
      let name = "Ponte";
      for (let d = from; d <= runEnd; d = addDays(d, 1)) {
        const hd = ctx.holidays.get(d);
        if (hd && !isWeekend(d)) { name = hd.name; break; }
      }
      out.push({ id: `bridge:${from}`, kind: "bridge", name, from, to: runEnd });
    }
  };
  for (let d = start; d <= end; d = addDays(d, 1)) {
    if (free(d)) { if (!runStart) runStart = d; }
    else flush(addDays(d, -1));
  }
  flush(end);

  for (const m of h.manualPeriods) {
    if (m.to < `${year}-01-01` || m.from > `${year}-12-31`) continue;
    if (out.some((p) => p.from <= m.to && m.from <= p.to)) continue;
    out.push({ id: `manual:${m.id}`, kind: "manual", name: m.name, from: m.from, to: m.to });
  }
  return out.sort((a, b) => a.from.localeCompare(b.from));
}

export { isSchoolClosed };
