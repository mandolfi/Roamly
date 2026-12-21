import { recommendDestinations, type TravelProfileSignals } from "../discovery/catalog";
import { addDays, eachDate, inclusiveDays, isWeekend, weekday } from "./dates";
import type {
  CalendarEvent,
  ChildSchoolDays,
  HouseholdCalendar,
  Opportunity,
  OpportunityCostBreakdown,
} from "./types";

export interface OpportunityGenerationOptions {
  maxDays?: number;
  maxExtensionDays?: number;
  minimumDays?: number;
  estimatedDailyCostPerPersonEur?: number;
  adultsTravelling?: string[];
  childrenTravelling?: string[];
  /** Cap after dedupe/Pareto pruning (default 350). */
  maxCandidates?: number;
  /** Include plain weekend anchors (default true). */
  includeWeekends?: boolean;
  /** Assumed round-trip distance for the indicative CO2e estimate. */
  assumedRoundTripKm?: number;
  /** Optional profile used to fill destinationSuggestions. */
  travelProfile?: TravelProfileSignals | null;
}

interface Anchor {
  kind: string;
  name: string;
  startDate: string;
  endDate: string;
  eventId?: string;
}

const ANCHOR_PRIORITY: Record<string, number> = {
  "school-holiday": 4, "public-holiday": 3, "company-closure": 2, personal: 1, weekend: 0,
};

function costBreakdown(totalEur: number): OpportunityCostBreakdown {
  // Indicative split of the rough daily-cost estimate; components rounded to
  // ~€100 and adjusted so they always sum to the total.
  const shares = { transport: 0.3, accommodation: 0.45, activitiesFood: 0.25 };
  const rounded = {
    transport: Math.round((totalEur * shares.transport) / 100) * 100,
    accommodation: Math.round((totalEur * shares.accommodation) / 100) * 100,
    activitiesFood: Math.round((totalEur * shares.activitiesFood) / 100) * 100,
  };
  const diff = totalEur - (rounded.transport + rounded.accommodation + rounded.activitiesFood);
  rounded.accommodation = Math.max(0, rounded.accommodation + diff);
  const fix = totalEur - (rounded.transport + rounded.accommodation + rounded.activitiesFood);
  if (fix !== 0) rounded.transport = Math.max(0, rounded.transport + fix);
  return { ...rounded, total: totalEur };
}

/**
 * Generates candidate breaks around public holidays, school closures,
 * company closures, personal days and plain weekends.
 *
 * Child rule (audit fix): a child is included ONLY when every weekday of the
 * window is closed for that child (school closure or public holiday) or the
 * window contains no school weekday at all (pure weekend/holiday). A child
 * with even one open school day in the window is never included; the counts
 * are exposed via schoolDaysClosed / schoolDaysOpen / childSchoolDays.
 */
export function generateOpportunities(
  calendar: HouseholdCalendar,
  options: OpportunityGenerationOptions = {},
): Opportunity[] {
  const maxDays = options.maxDays ?? 10;
  const extension = options.maxExtensionDays ?? 3;
  const minimumDays = options.minimumDays ?? 3;
  const maxCandidates = options.maxCandidates ?? 350;
  const dailyCost = options.estimatedDailyCostPerPersonEur ?? 75;
  const roundTripKm = options.assumedRoundTripKm ?? 800;
  const adults = calendar.adults.filter(
    (a) => !options.adultsTravelling || options.adultsTravelling.includes(a.id));
  const children = calendar.schoolCalendars.filter(
    (c) => !options.childrenTravelling || options.childrenTravelling.includes(c.childId));
  const childClosed = children.map((c) => new Set(c.closedDates));

  const holidayDates = new Set<string>();
  const closureDates = new Set<string>();
  for (const event of calendar.events) {
    const target = event.kind === "public-holiday" ? holidayDates
      : event.kind === "company-closure" ? closureDates : null;
    if (target) for (const date of eachDate(event.startDate, event.endDate)) target.add(date);
  }

  const anchors: Anchor[] = calendar.events
    .filter((e) => e.kind !== undefined)
    .map((e: CalendarEvent) => ({
      kind: e.kind, name: e.name, startDate: e.startDate, endDate: e.endDate, eventId: e.id,
    }));
  if (options.includeWeekends ?? true) {
    // Every Saturday of the calendar year as a weekend anchor.
    let cursor = `${calendar.year}-01-01`;
    while (weekday(cursor) !== 6) cursor = addDays(cursor, 1);
    for (; cursor.startsWith(`${calendar.year}-`); cursor = addDays(cursor, 7)) {
      anchors.push({ kind: "weekend", name: "Weekend", startDate: cursor, endDate: addDays(cursor, 1) });
    }
  }

  interface Draft { opportunity: Opportunity; priority: number }
  const drafts = new Map<string, Draft>();

  for (const anchor of anchors) {
    const ranges: Array<{ startDate: string; endDate: string }> = [];
    if (anchor.kind === "school-holiday") {
      const lengths = [...new Set([minimumDays, Math.min(maxDays, 5), Math.min(maxDays, 7), maxDays])]
        .filter((n) => n >= minimumDays && n <= maxDays);
      // Starts: break start, each Saturday inside the break, and end-aligned
      // starts — enough variety without exploding the candidate count.
      const starts = new Set<string>([anchor.startDate]);
      for (let d = anchor.startDate; d <= anchor.endDate; d = addDays(d, 1)) {
        if (weekday(d) === 6) starts.add(d);
      }
      for (const length of lengths) starts.add(addDays(anchor.endDate, -(length - 1)));
      for (const start of starts) {
        for (const length of lengths) {
          const end = addDays(start, length - 1);
          if (start >= anchor.startDate && end <= anchor.endDate) ranges.push({ startDate: start, endDate: end });
        }
      }
    } else if (anchor.kind === "weekend") {
      // Sat-Sun, Fri-Sun, Sat-Mon, Fri-Mon (filtered by minimumDays/maxDays).
      ranges.push(
        { startDate: anchor.startDate, endDate: anchor.endDate },
        { startDate: addDays(anchor.startDate, -1), endDate: anchor.endDate },
        { startDate: anchor.startDate, endDate: addDays(anchor.endDate, 1) },
        { startDate: addDays(anchor.startDate, -1), endDate: addDays(anchor.endDate, 1) },
      );
    } else {
      for (let before = 0; before <= extension; before++) {
        for (let after = 0; after <= extension; after++) {
          ranges.push({ startDate: addDays(anchor.startDate, -before), endDate: addDays(anchor.endDate, after) });
        }
      }
    }

    for (const { startDate, endDate } of ranges) {
      const calendarDays = inclusiveDays(startDate, endDate);
      if (calendarDays < minimumDays || calendarDays > maxDays) continue;
      if (adults.some((a) => (a.unavailableDates ?? []).some((d) => d >= startDate && d <= endDate))) continue;
      const dates = eachDate(startDate, endDate);

      const leaveByAdult: Record<string, number> = {};
      for (const adult of adults) {
        leaveByAdult[adult.id] = dates.filter((date) =>
          adult.workingWeekdays.includes(weekday(date)) &&
          !holidayDates.has(date) && !closureDates.has(date)).length;
      }

      // --- child / school rule ---
      const childSchoolDays: Record<string, ChildSchoolDays> = {};
      const includedChildIds: string[] = [];
      children.forEach((child, index) => {
        let closed = 0, open = 0;
        for (const date of dates) {
          if (isWeekend(date)) continue;
          if (childClosed[index].has(date) || holidayDates.has(date)) closed++;
          else open++;
        }
        const included = open === 0;
        childSchoolDays[child.childId] = { closed, open, included };
        if (included) includedChildIds.push(child.childId);
      });
      const schoolDaysClosed = includedChildIds.length === 0 ? 0
        : Math.min(...includedChildIds.map((id) => childSchoolDays[id].closed));
      const schoolDaysOpen = dates.filter((date) =>
        !isWeekend(date) && !holidayDates.has(date) &&
        childClosed.some((closedSet) => !closedSet.has(date))).length;

      const personCount = Math.max(1, adults.length + includedChildIds.length);
      const estimatedCostEur = Math.ceil((calendarDays * personCount * dailyCost) / 100) * 100;
      // Indicative only: assumed round trip at a mixed car/rail factor.
      const estimatedCo2eKg = Math.round(roundTripKm * 0.07 * personCount);

      const explanation = [
        anchor.kind === "weekend"
          ? `Weekend break (${startDate}–${endDate}).`
          : `Includes ${anchor.name} (${anchor.startDate}–${anchor.endDate}).`,
        `${calendarDays} calendar days; leave is calculated per adult's working pattern.`,
        "Cost is an indicative estimate rounded to €100 (transport/accommodation/activities-food split), not a live quote.",
        `CO2e ≈ ${estimatedCo2eKg} kg is indicative, assuming a ~${roundTripKm} km round trip; it changes with destination and transport mode.`,
      ];
      if (children.length > 0) {
        explanation.push(includedChildIds.length === children.length
          ? "School is closed on every weekday of this window for all children."
          : includedChildIds.length > 0
            ? "Only children whose school is closed on every weekday of this window are included."
            : "Children are not included: school is open on at least one weekday of this window.");
      }

      const opportunity: Opportunity = {
        id: `opp-${startDate}-${endDate}`,
        title: anchor.kind === "weekend" ? "Weekend break" : `${anchor.name} break`,
        startDate, endDate, calendarDays, leaveByAdult,
        schoolDaysClosed, schoolDaysOpen, childSchoolDays,
        estimatedCostEur, costBreakdown: costBreakdown(estimatedCostEur),
        costConfidence: "rough", estimatedCo2eKg,
        anchorKinds: [anchor.kind],
        includedAdultIds: adults.map((a) => a.id),
        includedChildIds,
        eventIds: anchor.eventId ? [anchor.eventId] : [],
        explanation,
      };
      const key = `${startDate}/${endDate}`;
      const priority = ANCHOR_PRIORITY[anchor.kind] ?? 0;
      const existing = drafts.get(key);
      if (!existing) {
        drafts.set(key, { opportunity, priority });
      } else {
        // Same window from several anchors: merge provenance, keep the
        // most informative title.
        const merged = existing.opportunity;
        for (const id of opportunity.eventIds) if (!merged.eventIds.includes(id)) merged.eventIds.push(id);
        for (const kind of opportunity.anchorKinds ?? []) {
          if (!merged.anchorKinds?.includes(kind)) merged.anchorKinds?.push(kind);
        }
        if (priority > existing.priority) {
          merged.title = opportunity.title;
          merged.explanation[0] = opportunity.explanation[0];
          existing.priority = priority;
        }
      }
    }
  }

  let candidates = [...drafts.values()].map((d) => d.opportunity);

  // Pareto pruning: within the same start (or same end) date, drop windows
  // dominated on days / leave / cost / included children.
  const totalLeave = (o: Opportunity) => Object.values(o.leaveByAdult).reduce((a, b) => a + b, 0);
  const dominates = (a: Opportunity, b: Opportunity) =>
    a.calendarDays >= b.calendarDays && totalLeave(a) <= totalLeave(b) &&
    a.estimatedCostEur <= b.estimatedCostEur &&
    a.includedChildIds.length >= b.includedChildIds.length &&
    (a.calendarDays > b.calendarDays || totalLeave(a) < totalLeave(b) ||
     a.estimatedCostEur < b.estimatedCostEur || a.includedChildIds.length > b.includedChildIds.length);
  candidates = candidates.filter((candidate) =>
    !candidates.some((other) => other !== candidate &&
      (other.startDate === candidate.startDate || other.endDate === candidate.endDate) &&
      dominates(other, candidate)));

  // Cap with month diversity: round-robin over start months, best quality first.
  if (candidates.length > maxCandidates) {
    const quality = (o: Opportunity) =>
      o.calendarDays * 2 - totalLeave(o) - o.estimatedCostEur / 1000 +
      o.includedChildIds.length * 2 +
      Math.max(...(o.anchorKinds ?? ["weekend"]).map((k) => ANCHOR_PRIORITY[k] ?? 0));
    const byMonth = new Map<string, Opportunity[]>();
    for (const candidate of candidates) {
      const month = candidate.startDate.slice(0, 7);
      byMonth.set(month, [...(byMonth.get(month) ?? []), candidate]);
    }
    for (const list of byMonth.values()) list.sort((a, b) => quality(b) - quality(a));
    const kept: Opportunity[] = [];
    const months = [...byMonth.keys()].sort();
    let progressed = true;
    while (kept.length < maxCandidates && progressed) {
      progressed = false;
      for (const month of months) {
        const next = byMonth.get(month)?.shift();
        if (next && kept.length < maxCandidates) { kept.push(next); progressed = true; }
      }
    }
    candidates = kept;
  }

  candidates.sort((a, b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate));
  for (const candidate of candidates) {
    candidate.destinationSuggestions = recommendDestinations(
      candidate, options.travelProfile ?? null, 3).map((place) => place.name);
  }
  return candidates;
}
