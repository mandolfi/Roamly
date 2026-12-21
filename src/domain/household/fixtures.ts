import { DEFAULT_BUDGET_RULES, type Adult, type Child, type Household } from "./types";

/** Test fixtures (fictional family, Bavaria). */
export const adult = (over: Partial<Adult> = {}): Adult => ({
  id: "a1", name: "A", leavePerYear: 30, carryOver: 0, workDays: [1, 2, 3, 4, 5], companyClosures: [], ...over,
});
export const child = (over: Partial<Child> = {}): Child => ({
  id: "c1", name: "C", birthYear: 2016, attends: "school", canSkip: false, manualClosures: [], manualOpenDays: [], ...over,
});
export const household = (over: Partial<Household> = {}): Household => ({
  id: "h1", name: "Famiglia", regionCode: "DE-BY", homeCity: "München", adults: [adult(), adult({ id: "a2" })],
  children: [child(), child({ id: "c2", birthYear: 2020 })], budgetRules: DEFAULT_BUDGET_RULES, visited: [],
  preferredTypes: [], manualPeriods: [], locale: "it", createdAt: "2026-12-21", ...over,
});

