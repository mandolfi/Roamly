import type { BudgetRules } from "./household/types";

export type VariantBudgetInput = {
  days: number;
  /** Flight/train total for the family. */
  transport: number;
  useCar: boolean;
  km: number;
  lodging: boolean;
};

export type BudgetBreakdown = { transport: number; car: number; fuel: number; lodging: number; spending: number; total: number };

const r2 = (x: number) => Math.round(x * 100) / 100;

/** The founder's spreadsheet rule: transport + car/day + fuel + lodging/night + spending/day. */
export function estimateVariantBudget(rules: BudgetRules, i: VariantBudgetInput): BudgetBreakdown {
  const nights = Math.max(0, i.days - 1);
  const car = i.useCar ? rules.carPerDay * i.days : 0;
  const fuel = i.useCar ? r2((i.km * rules.litersPer100 * rules.fuelPrice) / 100) : 0;
  const lodging = i.lodging ? rules.lodgingPerNight * nights : 0;
  const spending = rules.spendPerDay * i.days;
  const transport = i.transport;
  return { transport, car, fuel, lodging, spending, total: r2(transport + car + fuel + lodging + spending) };
}
