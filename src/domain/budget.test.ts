import { describe, expect, it } from "vitest";
import { estimateVariantBudget } from "./budget";
import { DEFAULT_BUDGET_RULES } from "./household/types";

describe("estimateVariantBudget", () => {
  it("matches the spreadsheet (9-day road trip)", () => {
    expect(estimateVariantBudget(DEFAULT_BUDGET_RULES, { days: 9, transport: 800, useCar: true, km: 1500, lodging: true }))
      .toEqual({ transport: 800, car: 270, fuel: 247.5, lodging: 1600, spending: 1800, total: 4717.5 });
  });
  it("city weekend by plane, no car", () => {
    expect(estimateVariantBudget({ ...DEFAULT_BUDGET_RULES, spendPerDay: 200 }, { days: 3, transport: 1200, useCar: false, km: 0, lodging: true }).total).toBe(2200);
  });
});
