import { describe, expect, it } from "vitest";
import { generateOpportunities } from "./opportunities";
import { buildHouseholdCalendar } from "./calendars";
import { optimizeAnnualPlan } from "./optimizer";
import type { HouseholdCalendar, Opportunity } from "./types";

const calendar: HouseholdCalendar = {
  year: 2027, countryCode: "DE", regionCode: "DE-BY",
  adults: [
    { id: "a", name: "Alex", annualLeaveDays: 5, workingWeekdays: [1, 2, 3, 4, 5] },
    { id: "b", name: "Sam", annualLeaveDays: 3, workingWeekdays: [1, 2, 3, 4, 5] },
  ],
  schoolCalendars: [],
  events: [
    { id: "easter", name: "Easter Monday", startDate: "2027-03-29", endDate: "2027-03-29", kind: "public-holiday", jurisdiction: "DE-BY", sourceName: "test" },
    { id: "ascension", name: "Ascension", startDate: "2027-05-06", endDate: "2027-05-06", kind: "public-holiday", jurisdiction: "DE-BY", sourceName: "test" },
  ],
};

const opp = (partial: Partial<Opportunity> & Pick<Opportunity, "id" | "startDate" | "endDate" | "calendarDays" | "estimatedCostEur">): Opportunity => ({
  title: partial.id, leaveByAdult: { a: 2, b: 2 }, schoolDaysClosed: 0,
  costConfidence: "rough", includedAdultIds: ["a", "b"], includedChildIds: [],
  eventIds: [], explanation: [], ...partial,
});

describe("annual planner domain", () => {
  it("generates date windows and calculates leave separately for each adult", () => {
    const opportunities = generateOpportunities(calendar, { maxDays: 5, maxExtensionDays: 2 });
    expect(opportunities.length).toBeGreaterThan(0);
    const easterWindow = opportunities.find((x) => x.startDate === "2027-03-27" && x.endDate === "2027-03-30");
    expect(easterWindow?.leaveByAdult.a).toBe(1);
    expect(easterWindow?.leaveByAdult.b).toBe(1);
  });

  it("never selects overlapping trips or exceeds individual leave and annual budget", () => {
    const candidates: Opportunity[] = [
      opp({ id: "one", startDate: "2027-05-01", endDate: "2027-05-04", calendarDays: 4, estimatedCostEur: 400 }),
      opp({ id: "overlap", startDate: "2027-05-03", endDate: "2027-05-06", calendarDays: 4, estimatedCostEur: 300 }),
      opp({ id: "two", startDate: "2027-06-10", endDate: "2027-06-12", calendarDays: 3, estimatedCostEur: 250, leaveByAdult: { a: 1, b: 1 } }),
    ];
    const plan = optimizeAnnualPlan(calendar, candidates, { mode: "balanced", annualBudgetEur: 700 });
    for (let i = 0; i < plan.selected.length; i++) for (let j = i + 1; j < plan.selected.length; j++) {
      const a = plan.selected[i], b = plan.selected[j];
      expect(a.endDate < b.startDate || b.endDate < a.startDate).toBe(true);
    }
    expect(plan.totalEstimatedCostEur).toBeLessThanOrEqual(700);
    expect(plan.leaveUsedByAdult.a).toBeLessThanOrEqual(5);
    expect(plan.leaveUsedByAdult.b).toBeLessThanOrEqual(3);
    expect(plan.selected.filter((x) => x.id === "one" || x.id === "overlap")).toHaveLength(1);
    expect(plan.searchComplete).toBe(true);
    expect(plan.explanations?.join(" ")).toContain("Balanced");
    expect(plan.rejected).toHaveLength(candidates.length - plan.selected.length);
    expect(plan.rejected.every((r) => r.reason.length > 0)).toBe(true);
  });

  it("rejects malformed dates", () => {
    expect(() => generateOpportunities({ ...calendar, events: [{ ...calendar.events[0], startDate: "2027-02-30" }] })).toThrow();
  });
});

describe("optimizer modes are genuinely distinct", () => {
  const roomyCalendar: HouseholdCalendar = {
    ...calendar,
    adults: calendar.adults.map((a) => ({ ...a, annualLeaveDays: 30 })),
  };
  // One long expensive trip vs two cheaper trips that both overlap it.
  const candidates: Opportunity[] = [
    opp({ id: "long-expensive", startDate: "2027-05-01", endDate: "2027-05-14", calendarDays: 14, estimatedCostEur: 4000, leaveByAdult: { a: 10, b: 10 }, estimatedCo2eKg: 400 }),
    opp({ id: "cheap-1", startDate: "2027-05-01", endDate: "2027-05-06", calendarDays: 6, estimatedCostEur: 800, leaveByAdult: { a: 4, b: 4 }, estimatedCo2eKg: 80 }),
    opp({ id: "cheap-2", startDate: "2027-05-08", endDate: "2027-05-13", calendarDays: 6, estimatedCostEur: 800, leaveByAdult: { a: 4, b: 4 }, estimatedCo2eKg: 80 }),
  ];

  it("maximum-time-off picks the most days, budget-conscious picks the cheaper plan", () => {
    const maxTime = optimizeAnnualPlan(roomyCalendar, candidates, { mode: "maximum-time-off", annualBudgetEur: 4000 });
    const budget = optimizeAnnualPlan(roomyCalendar, candidates, { mode: "budget-conscious", annualBudgetEur: 4000 });
    expect(maxTime.selected.map((o) => o.id)).toEqual(["long-expensive"]);
    expect(maxTime.totalCalendarDays).toBe(14);
    expect(budget.selected.map((o) => o.id)).toEqual(["cheap-1", "cheap-2"]);
    expect(budget.totalEstimatedCostEur).toBeLessThan(maxTime.totalEstimatedCostEur);
    expect(budget.explanations?.join(" ")).toContain("Trade-off");
  });

  it("balanced mode follows preference scores and CO2e", () => {
    const pair: Opportunity[] = [
      opp({ id: "preferred-pricey", startDate: "2027-07-01", endDate: "2027-07-07", calendarDays: 7, estimatedCostEur: 2000, leaveByAdult: { a: 5, b: 5 }, estimatedCo2eKg: 500 }),
      opp({ id: "cheap-clean", startDate: "2027-07-01", endDate: "2027-07-07", calendarDays: 7, estimatedCostEur: 700, leaveByAdult: { a: 5, b: 5 }, estimatedCo2eKg: 60 }),
    ];
    const noPreference = optimizeAnnualPlan(roomyCalendar, pair, { mode: "balanced", annualBudgetEur: 4000 });
    expect(noPreference.selected.map((o) => o.id)).toEqual(["cheap-clean"]);
    const plan = optimizeAnnualPlan(roomyCalendar, pair, {
      mode: "balanced", annualBudgetEur: 4000,
      preferenceScoreByOpportunityId: { "preferred-pricey": 1, "cheap-clean": 0 },
    });
    expect(plan.selected.map((o) => o.id)).toEqual(["preferred-pricey"]);
  });

  it("respects maxTrips and minimumTripDays with explicit rejected reasons", () => {
    const plan = optimizeAnnualPlan(roomyCalendar, candidates, {
      mode: "maximum-time-off", annualBudgetEur: 10000, maxTrips: 1, minimumTripDays: 7,
    });
    expect(plan.selected.map((o) => o.id)).toEqual(["long-expensive"]);
    expect(plan.rejected.find((r) => r.opportunityId === "cheap-1")?.reason)
      .toContain("minimum trip length");
  });

  it("solves 350 candidates in under 2 seconds", () => {
    let seed = 42;
    const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const many: Opportunity[] = Array.from({ length: 350 }, (_, i) => {
      const startOffset = Math.floor(random() * 340);
      const days = 3 + Math.floor(random() * 12);
      const start = new Date(Date.UTC(2027, 0, 1 + startOffset));
      const end = new Date(start.getTime() + (days - 1) * 86_400_000);
      const fmt = (d: Date) => d.toISOString().slice(0, 10);
      const leave = Math.ceil(days * 0.6);
      return opp({
        id: `cand-${i}`, startDate: fmt(start), endDate: fmt(end), calendarDays: days,
        estimatedCostEur: 300 + Math.floor(random() * 2700),
        leaveByAdult: { a: leave, b: leave },
        estimatedCo2eKg: 50 + Math.floor(random() * 300),
      });
    });
    const started = performance.now();
    const plan = optimizeAnnualPlan(roomyCalendar, many, {
      mode: "balanced", annualBudgetEur: 6000, maxTrips: 8, minimumTripDays: 3,
    });
    const elapsed = performance.now() - started;
    expect(elapsed).toBeLessThan(2000);
    expect(plan.searchComplete).toBe(true);
    expect(plan.selected.length).toBeLessThanOrEqual(8);
    expect(plan.totalEstimatedCostEur).toBeLessThanOrEqual(6000);
    expect(plan.leaveUsedByAdult.a).toBeLessThanOrEqual(30);
    for (let i = 0; i < plan.selected.length; i++) for (let j = i + 1; j < plan.selected.length; j++) {
      const a = plan.selected[i], b = plan.selected[j];
      expect(a.endDate < b.startDate || b.endDate < a.startDate).toBe(true);
    }
  });
});

describe("demo household at €5,000 budget (Marco's screenshot)", () => {
  const built = buildHouseholdCalendar({
    year: 2027, countryCode: "DE", regionCode: "DE-BY",
    adults: [
      { id: "adult-1", name: "Anna", annualLeaveDays: 30, workingWeekdays: [1, 2, 3, 4, 5], unavailableDates: [] },
      { id: "adult-2", name: "Ben", annualLeaveDays: 28, workingWeekdays: [1, 2, 3, 4, 5], unavailableDates: [] },
    ],
    children: [{ id: "child-1", name: "Mia" }, { id: "child-2", name: "Leo" }],
    extraEvents: [],
  });
  const opportunities = generateOpportunities(built.calendar, { maxDays: 14, maxExtensionDays: 4, minimumDays: 3 });
  const plans = Object.fromEntries(
    (["maximum-time-off", "budget-conscious", "balanced"] as const).map((mode) => [
      mode, optimizeAnnualPlan(built.calendar, opportunities, { mode, annualBudgetEur: 5000, maxTrips: 8 }),
    ]));
  const co2 = (mode: keyof typeof plans) =>
    plans[mode].selected.reduce((sum, o) => sum + (o.estimatedCo2eKg ?? 0), 0);

  it("the three modes differ materially, not just in the label", () => {
    const max = plans["maximum-time-off"], budget = plans["budget-conscious"], balanced = plans.balanced;
    // Budget keeps a real reserve: at least 10% cheaper than Maximum.
    expect(budget.totalEstimatedCostEur).toBeLessThanOrEqual(max.totalEstimatedCostEur * 0.9);
    expect(budget.unusedBudgetEur).toBeGreaterThanOrEqual(750);
    // Maximum really is the most days away.
    expect(max.totalCalendarDays).toBeGreaterThan(budget.totalCalendarDays);
    expect(max.totalCalendarDays).toBeGreaterThan(balanced.totalCalendarDays);
    // Balanced is structurally different: fewer, longer trips, children along, less CO2e.
    expect(balanced.selected.length).toBeLessThan(max.selected.length);
    expect(balanced.totalCalendarDays / balanced.selected.length)
      .toBeGreaterThan(max.totalCalendarDays / max.selected.length + 1.5);
    expect(balanced.selected.some((o) => o.includedChildIds.length > 0)).toBe(true);
    expect(co2("balanced")).toBeLessThan(co2("maximum-time-off"));
    // No two modes select the same set of trips.
    const signatures = Object.values(plans).map((plan) =>
      plan.selected.map((o) => o.id).sort().join("|"));
    expect(new Set(signatures).size).toBe(3);
  });

  it("maximum explains that budget, not leave, is the limit", () => {
    const max = plans["maximum-time-off"];
    expect(max.leaveUsedByAdult["adult-1"]).toBeLessThan(30);
    expect(max.explanations?.join(" ")).toContain("Budget, not leave, is the limit");
    expect(max.explanations?.join(" ")).toContain("+€1,000");
  });
});
