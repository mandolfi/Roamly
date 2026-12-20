import { describe, expect, it } from "vitest";
import { generateOpportunities } from "./opportunities";
import { optimizeAnnualPlan } from "./optimizer";
import type { HouseholdCalendar, Opportunity } from "./types";

const calendar: HouseholdCalendar = {
  year: 2027, countryCode: "DE", regionCode: "DE-BY",
  adults: [
    { id:"a", name:"Alex", annualLeaveDays:5, workingWeekdays:[1,2,3,4,5] },
    { id:"b", name:"Sam", annualLeaveDays:3, workingWeekdays:[1,2,3,4,5] },
  ],
  schoolCalendars: [],
  events: [
    { id:"easter", name:"Easter Monday", startDate:"2027-03-29", endDate:"2027-03-29", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"test" },
    { id:"ascension", name:"Ascension", startDate:"2027-05-06", endDate:"2027-05-06", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"test" },
  ],
};

describe("annual planner domain", () => {
  it("generates date windows and calculates leave separately for each adult", () => {
    const opportunities = generateOpportunities(calendar, { maxDays: 5, maxExtensionDays: 2 });
    expect(opportunities.length).toBeGreaterThan(0);
    const easterWindow = opportunities.find(x => x.startDate === "2027-03-27" && x.endDate === "2027-03-30");
    expect(easterWindow?.leaveByAdult.a).toBe(1);
    expect(easterWindow?.leaveByAdult.b).toBe(1);
  });

  it("never selects overlapping trips or exceeds individual leave and annual budget", () => {
    const candidates: Opportunity[] = [
      { id:"one", title:"One", startDate:"2027-05-01", endDate:"2027-05-04", calendarDays:4, leaveByAdult:{a:2,b:2}, schoolDaysClosed:0, estimatedCostEur:400, costConfidence:"rough", includedAdultIds:["a","b"], includedChildIds:[], eventIds:[], explanation:[] },
      { id:"overlap", title:"Overlap", startDate:"2027-05-03", endDate:"2027-05-06", calendarDays:4, leaveByAdult:{a:2,b:2}, schoolDaysClosed:0, estimatedCostEur:300, costConfidence:"rough", includedAdultIds:["a","b"], includedChildIds:[], eventIds:[], explanation:[] },
      { id:"two", title:"Two", startDate:"2027-06-10", endDate:"2027-06-12", calendarDays:3, leaveByAdult:{a:1,b:1}, schoolDaysClosed:0, estimatedCostEur:250, costConfidence:"rough", includedAdultIds:["a","b"], includedChildIds:[], eventIds:[], explanation:[] },
    ];
    const plan = optimizeAnnualPlan(calendar, candidates, { mode:"balanced", annualBudgetEur:700 });
    for (let i=0;i<plan.selected.length;i++) for (let j=i+1;j<plan.selected.length;j++) {\n      const a=plan.selected[i], b=plan.selected[j];\n      expect(a.endDate < b.startDate || b.endDate < a.startDate).toBe(true);\n    }
    expect(plan.totalEstimatedCostEur).toBeLessThanOrEqual(700);
    expect(plan.leaveUsedByAdult.a).toBeLessThanOrEqual(5);
    expect(plan.leaveUsedByAdult.b).toBeLessThanOrEqual(3);
    expect(plan.selected.filter(x=>x.id==="one" || x.id==="overlap")).toHaveLength(1);
  });

  it("rejects malformed dates", () => {
    expect(() => generateOpportunities({ ...calendar, events:[{ ...calendar.events[0], startDate:"2027-02-30" }] })).toThrow();
  });
});
