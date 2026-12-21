import { describe, expect, it } from "vitest";
import { buildHouseholdCalendar } from "./calendars/index";
import { generateOpportunities } from "./opportunities";
import type { HouseholdCalendar } from "./types";

// Ascension Day 2027-05-06 (Thursday). The child's school is closed only on
// Friday 2027-05-07 (bridge day); Monday 2027-05-10 school is open.
const calendar: HouseholdCalendar = {
  year: 2027, countryCode: "DE", regionCode: "DE-BY",
  adults: [{ id: "a", name: "Alex", annualLeaveDays: 30, workingWeekdays: [1, 2, 3, 4, 5] }],
  schoolCalendars: [{
    childId: "kid", childName: "Kid", closedDates: ["2027-05-07"], sourceName: "test",
  }],
  events: [
    { id: "ascension", name: "Ascension Day", startDate: "2027-05-06", endDate: "2027-05-06", kind: "public-holiday", jurisdiction: "DE-BY", sourceName: "test" },
    { id: "closure", name: "Company closure", startDate: "2027-12-27", endDate: "2027-12-30", kind: "company-closure", jurisdiction: "DE-BY", sourceName: "test" },
  ],
};

describe("opportunity generation", () => {
  it("audit regression: never includes a child when school is open on any weekday", () => {
    const opportunities = generateOpportunities(calendar, { maxDays: 10, maxExtensionDays: 4, minimumDays: 2 });
    for (const opportunity of opportunities) {
      if (opportunity.includedChildIds.includes("kid")) {
        expect(opportunity.childSchoolDays?.kid.open).toBe(0);
      }
    }
    // Thu-Mon includes Monday 2027-05-10, when school is open: child excluded.
    const thuMon = opportunities.find((o) => o.startDate === "2027-05-06" && o.endDate === "2027-05-10");
    expect(thuMon).toBeDefined();
    expect(thuMon?.includedChildIds).not.toContain("kid");
    expect(thuMon?.childSchoolDays?.kid.open).toBe(1);
    expect(thuMon?.schoolDaysOpen).toBeGreaterThan(0);
    // Thu-Sun: Thu holiday, Fri school closure, weekend: child included.
    const thuSun = opportunities.find((o) => o.startDate === "2027-05-06" && o.endDate === "2027-05-09");
    expect(thuSun?.includedChildIds).toContain("kid");
    expect(thuSun?.schoolDaysClosed).toBe(2);
    expect(thuSun?.schoolDaysOpen).toBe(0);
    // Pure weekend (Sat-Sun, no school weekday): child included.
    const weekend = opportunities.find((o) => o.startDate === "2027-05-08" && o.endDate === "2027-05-09");
    expect(weekend?.includedChildIds).toContain("kid");
    // Fri-Sun in a normal week: Friday school open, child excluded.
    const normalWeekend = opportunities.find((o) => o.startDate === "2027-05-14" && o.endDate === "2027-05-16");
    expect(normalWeekend?.includedChildIds).not.toContain("kid");
  });

  it("uses weekends and company closures as anchors", () => {
    const opportunities = generateOpportunities(calendar, { maxDays: 10, minimumDays: 3 });
    expect(opportunities.some((o) => o.anchorKinds?.includes("weekend"))).toBe(true);
    const closure = opportunities.find((o) => o.anchorKinds?.includes("company-closure")
      && o.startDate === "2027-12-27" && o.endDate === "2027-12-30");
    expect(closure).toBeDefined();
    expect(closure?.leaveByAdult.a).toBe(0);
  });

  it("adds a rounded cost breakdown, indicative CO2e and destination names", () => {
    const opportunities = generateOpportunities(calendar, { maxDays: 7, minimumDays: 3 });
    for (const opportunity of opportunities) {
      const breakdown = opportunity.costBreakdown;
      expect(breakdown).toBeDefined();
      expect((breakdown?.transport ?? 0) + (breakdown?.accommodation ?? 0)
        + (breakdown?.activitiesFood ?? 0)).toBe(opportunity.estimatedCostEur);
      expect(breakdown?.total).toBe(opportunity.estimatedCostEur);
      expect(opportunity.estimatedCo2eKg).toBeGreaterThan(0);
      expect(opportunity.destinationSuggestions).toHaveLength(3);
      expect(opportunity.explanation.join(" ")).toContain("indicative");
    }
  });

  it("prunes a full Bavarian year to a few hundred candidates", () => {
    const { calendar: bavaria } = buildHouseholdCalendar({
      year: 2027, countryCode: "DE", regionCode: "DE-BY",
      adults: [
        { id: "a", name: "Alex", annualLeaveDays: 30, workingWeekdays: [1, 2, 3, 4, 5] },
        { id: "b", name: "Sam", annualLeaveDays: 30, workingWeekdays: [1, 2, 3, 4, 5] },
      ],
      children: [{ id: "kid", name: "Kid" }],
    });
    const opportunities = generateOpportunities(bavaria, { maxDays: 14, minimumDays: 3 });
    expect(opportunities.length).toBeGreaterThan(50);
    expect(opportunities.length).toBeLessThanOrEqual(350);
    // No duplicate windows.
    expect(new Set(opportunities.map((o) => `${o.startDate}/${o.endDate}`)).size)
      .toBe(opportunities.length);
  });
});

describe("children count changes windows and costs", () => {
  const withChildren = (count: number) => {
    const { calendar: bavaria } = buildHouseholdCalendar({
      year: 2027, countryCode: "DE", regionCode: "DE-BY",
      adults: [
        { id: "a", name: "Alex", annualLeaveDays: 30, workingWeekdays: [1, 2, 3, 4, 5] },
        { id: "b", name: "Sam", annualLeaveDays: 30, workingWeekdays: [1, 2, 3, 4, 5] },
      ],
      children: Array.from({ length: count }, (_, i) => ({ id: `kid-${i + 1}`, name: `Kid ${i + 1}` })),
    });
    return generateOpportunities(bavaria, { maxDays: 14, minimumDays: 3 });
  };
  // A school-holiday window every child can join (Easter holidays 2027).
  const familyWindow = (count: number) => withChildren(count)
    .find((o) => o.startDate === "2027-03-27" && o.endDate === "2027-04-02");

  it("0/1/2/3 children: included counts and estimated cost grow per child", () => {
    const windows = [0, 1, 2, 3].map(familyWindow);
    for (const [count, window] of windows.entries()) {
      expect(window, `window for ${count} children`).toBeDefined();
      expect(window?.includedChildIds).toHaveLength(count);
    }
    const costs = windows.map((w) => w?.estimatedCostEur ?? 0);
    expect(costs[1]).toBeGreaterThan(costs[0]);
    expect(costs[2]).toBeGreaterThan(costs[1]);
    expect(costs[3]).toBeGreaterThan(costs[2]);
    const co2 = windows.map((w) => w?.estimatedCo2eKg ?? 0);
    expect(co2[3]).toBeGreaterThan(co2[0]);
  });
});
