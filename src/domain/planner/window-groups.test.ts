import { describe, expect, it } from "vitest";
import { assignDiverseDestinations, groupOpportunities, rankWindowGroups } from "./window-groups";
import type { Opportunity } from "./types";

function opp(partial: Partial<Opportunity> & Pick<Opportunity, "title" | "startDate" | "endDate" | "calendarDays">): Opportunity {
  return {
    id: `opp-${partial.startDate}-${partial.endDate}`,
    leaveByAdult: { a: 2, b: 2 },
    schoolDaysClosed: 0,
    estimatedCostEur: partial.calendarDays * 200,
    costConfidence: "rough",
    estimatedCo2eKg: 100,
    anchorKinds: ["public-holiday"],
    includedAdultIds: ["a", "b"],
    includedChildIds: [],
    eventIds: [],
    explanation: [],
    ...partial,
  };
}

describe("window grouping", () => {
  it("collapses length variants of the same anchor into one group", () => {
    const variants = [5, 6, 7, 8, 9].map((days) => opp({
      title: "New Year's Day break",
      startDate: "2026-12-28",
      endDate: `2027-01-0${days - 4}`,
      calendarDays: days,
    }));
    const groups = groupOpportunities(variants);
    expect(groups).toHaveLength(1);
    expect(groups[0].variants.map((v) => v.calendarDays)).toEqual([5, 6, 7, 8, 9]);
    expect(groups[0].variants).toContain(groups[0].recommended);
  });

  it("keeps one variant per length (best start wins)", () => {
    const groups = groupOpportunities([
      opp({ title: "Easter break", startDate: "2027-03-25", endDate: "2027-03-31", calendarDays: 7, leaveByAdult: { a: 4, b: 4 } }),
      opp({ title: "Easter break", startDate: "2027-03-26", endDate: "2027-04-01", calendarDays: 7, leaveByAdult: { a: 3, b: 3 } }),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].variants).toHaveLength(1);
    expect(groups[0].variants[0].startDate).toBe("2027-03-26");
  });

  it("groups plain weekends per month, not per year", () => {
    const groups = groupOpportunities([
      opp({ title: "Weekend break", startDate: "2027-02-06", endDate: "2027-02-08", calendarDays: 3, anchorKinds: ["weekend"] }),
      opp({ title: "Weekend break", startDate: "2027-05-08", endDate: "2027-05-10", calendarDays: 3, anchorKinds: ["weekend"] }),
    ]);
    expect(groups).toHaveLength(2);
  });

  it("shortlist spreads across months instead of clustering at New Year", () => {
    const anchors: Array<[string, string]> = [
      ["New Year's Day break", "2026-12-28"], ["Epiphany break", "2027-01-06"],
      ["Carnival break", "2027-02-15"], ["Easter break", "2027-03-26"],
      ["Labour Day break", "2027-05-01"], ["Ascension break", "2027-05-06"],
      ["Pentecost break", "2027-05-15"], ["Corpus Christi break", "2027-05-27"],
      ["Summer break", "2027-08-02"], ["Autumn break", "2027-10-25"],
      ["All Saints break", "2027-11-01"], ["Christmas break", "2027-12-23"],
      ["New Year's Eve break", "2027-12-29"],
    ];
    const groups = groupOpportunities(anchors.map(([title, startDate]) => opp({
      title, startDate, endDate: startDate, calendarDays: 7, includedChildIds: ["kid"],
    })));
    const shortlist = rankWindowGroups(groups, 12);
    const months = new Set(shortlist.map((g) => g.month));
    expect(shortlist).toHaveLength(12);
    expect(months.size).toBeGreaterThanOrEqual(8);
    // Chronological display order.
    const starts = shortlist.map((g) => g.recommended.startDate);
    expect([...starts].sort()).toEqual(starts);
  });

  it("lead destinations do not repeat while fresh options exist", () => {
    const groups = groupOpportunities([
      opp({ title: "A break", startDate: "2027-01-06", endDate: "2027-01-10", calendarDays: 5 }),
      opp({ title: "B break", startDate: "2027-03-26", endDate: "2027-03-30", calendarDays: 5 }),
      opp({ title: "C break", startDate: "2027-08-02", endDate: "2027-08-06", calendarDays: 5 }),
    ]);
    const assigned = assignDiverseDestinations(groups, () => [
      { name: "Vienna" }, { name: "Lake Garda" }, { name: "Allgäu" },
    ]);
    expect([...assigned.values()].map((d) => d?.name)).toEqual(["Vienna", "Lake Garda", "Allgäu"]);
  });
});
