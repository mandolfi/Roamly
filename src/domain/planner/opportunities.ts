import { addDays, eachDate, inclusiveDays, isWeekend } from "./dates";
import type { HouseholdCalendar, Opportunity } from "./types";

export interface OpportunityGenerationOptions {
  maxDays?: number;
  maxExtensionDays?: number;
  minimumDays?: number;
  estimatedDailyCostPerPersonEur?: number;
  adultsTravelling?: string[];
  childrenTravelling?: string[];
}

/**
 * Builds candidate breaks around validated calendar events. Dates are local date-only
 * values; no timezone conversion is performed. This generator proposes windows, it
 * does not claim that a destination, transport or inventory is available.
 */
export function generateOpportunities(
  calendar: HouseholdCalendar,
  options: OpportunityGenerationOptions = {},
): Opportunity[] {
  const maxDays = options.maxDays ?? 10;
  const extension = options.maxExtensionDays ?? 3;
  const minimumDays = options.minimumDays ?? 3;
  const dailyCost = options.estimatedDailyCostPerPersonEur ?? 75;
  const adults = calendar.adults.filter(a => !options.adultsTravelling || options.adultsTravelling.includes(a.id));
  const children = calendar.schoolCalendars.filter(c => !options.childrenTravelling || options.childrenTravelling.includes(c.childId));
  const publicHolidays = calendar.events.filter(e => e.kind === "public-holiday");
  const candidates = new Map<string, Opportunity>();

  for (const event of publicHolidays) {
    for (let before = 0; before <= extension; before++) {
      for (let after = 0; after <= extension; after++) {
        const startDate = addDays(event.startDate, -before);
        const endDate = addDays(event.endDate, after);
        const calendarDays = inclusiveDays(startDate, endDate);
        if (calendarDays < minimumDays || calendarDays > maxDays) continue;
        const dates = eachDate(startDate, endDate);
        const leaveByAdult: Record<string, number> = {};
        let invalid = false;
        for (const adult of adults) {
          const unavailable = new Set(adult.unavailableDates ?? []);
          const leave = dates.filter(date => adult.workingWeekdays.includes(new Date(date + "T00:00:00Z").getUTCDay())
            && !unavailable.has(date)
            && !calendar.events.some(e => e.kind === "public-holiday" && date >= e.startDate && date <= e.endDate)
            && !calendar.events.some(e => e.kind === "company-closure" && date >= e.startDate && date <= e.endDate)).length;
          leaveByAdult[adult.id] = leave;
        }
        // A date explicitly marked as a personal unavailability is a hard conflict.
        if (adults.some(a => (a.unavailableDates ?? []).some(d => d >= startDate && d <= endDate))) invalid = true;
        if (invalid) continue;
        const schoolDaysClosed = dates.filter(date => children.length > 0 && children.every(child => child.closedDates.includes(date))).length;
        const personCount = adults.length + children.length;
        const estimatedCostEur = Math.ceil((calendarDays * Math.max(1, personCount) * dailyCost) / 100) * 100;
        const key = `${startDate}/${endDate}`;
        const explanation = [
          `Includes ${event.name} (${event.startDate}–${event.endDate}).`,
          `${calendarDays} calendar days away; leave is calculated separately for each adult's working pattern.`,
          "Budget is a configurable planning estimate, rounded up to €100; it is not a live quote.",
        ];
        const opportunity: Opportunity = {
          id: `opp-${startDate}-${endDate}`,
          title: `${event.name} break`,
          startDate, endDate, calendarDays, leaveByAdult, schoolDaysClosed,
          estimatedCostEur, costConfidence: "rough",
          includedAdultIds: adults.map(a => a.id),
          includedChildIds: children.map(c => c.childId),
          eventIds: [event.id], explanation,
        };
        const existing = candidates.get(key);
        if (!existing || Object.values(leaveByAdult).reduce((a,b)=>a+b,0) < Object.values(existing.leaveByAdult).reduce((a,b)=>a+b,0)) {
          candidates.set(key, opportunity);
        }
      }
    }
  }
  return [...candidates.values()].filter(o => Object.values(o.leaveByAdult).every(n => Number.isFinite(n)))
    .sort((a,b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate));
}
