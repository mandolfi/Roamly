import { eachDate } from "./dates";
import type { HouseholdCalendar, OptimizedPlan, OptimizationMode, OptimizerConstraints, Opportunity } from "./types";

function overlaps(a: Opportunity, b: Opportunity): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}
function scoreOpportunity(item: Opportunity, mode: OptimizationMode, costWeight: number): number {
  const leave = Object.values(item.leaveByAdult).reduce((sum, days) => sum + days, 0);
  const efficiency = item.calendarDays / Math.max(1, leave);
  const costPerDay = item.estimatedCostEur / Math.max(1, item.calendarDays);
  if (mode === "maximum-time-off") return item.calendarDays * 100 + efficiency * 12 - costPerDay * 0.015 * costWeight;
  if (mode === "budget-conscious") return item.calendarDays * 100 + efficiency * 30 - costPerDay * 0.15 * costWeight;
  return item.calendarDays * 100 + efficiency * 35 - item.estimatedCostEur * 0.035 * costWeight;
}

/** Exact branch-and-bound search over the generated candidate set. */
export function optimizeAnnualPlan(
  calendar: HouseholdCalendar,
  opportunities: Opportunity[],
  constraints: OptimizerConstraints,
): OptimizedPlan {
  const allowance = Object.fromEntries(calendar.adults.map(a => [
    a.id, constraints.adultLeaveOverrides?.[a.id] ?? a.annualLeaveDays,
  ]));
  const maxTrips = constraints.maxTrips ?? 12;
  const costWeight = constraints.costWeight ?? 1;
  const candidates = [...opportunities].sort((a,b) =>
    scoreOpportunity(b, constraints.mode, costWeight) - scoreOpportunity(a, constraints.mode, costWeight));
  let best: Opportunity[] = [];
  let bestScore = 0;
  let visitedNodes = 0;
  const nodeLimit = 250_000;
  const usedLeave: Record<string, number> = Object.fromEntries(calendar.adults.map(a => [a.id, 0]));
  const selected: Opportunity[] = [];

  const visit = (index: number, cost: number, score: number) => {
    if (visitedNodes++ >= nodeLimit) return;
    if (selected.length > 0 && score > bestScore) {
      best = [...selected]; bestScore = score; bestCost = cost;
    }
    if (index >= candidates.length || selected.length >= maxTrips) return;
    for (let i = index; i < candidates.length; i++) {
      if (visitedNodes >= nodeLimit) return;
      const item = candidates[i];
      if (cost + item.estimatedCostEur > constraints.annualBudgetEur) continue;
      if (selected.some(current => overlaps(current, item))) continue;
      const leave = item.leaveByAdult;
      if (Object.entries(leave).some(([adultId, days]) => (usedLeave[adultId] ?? 0) + days > (allowance[adultId] ?? 0))) continue;
      selected.push(item);
      for (const [adultId, days] of Object.entries(leave)) usedLeave[adultId] = (usedLeave[adultId] ?? 0) + days;
      visit(i + 1, cost + item.estimatedCostEur, score + scoreOpportunity(item, constraints.mode, costWeight));
      selected.pop();
      for (const [adultId, days] of Object.entries(leave)) usedLeave[adultId] -= days;
    }
  };
  visit(0, 0, 0);

  const totalCalendarDays = best.reduce((sum,item) => sum + item.calendarDays, 0);
  const totalEstimatedCostEur = best.reduce((sum,item) => sum + item.estimatedCostEur, 0);
  const leaveUsedByAdult: Record<string, number> = Object.fromEntries(calendar.adults.map(a => [a.id, 0]));
  for (const item of best) for (const [adultId, days] of Object.entries(item.leaveByAdult)) {
    leaveUsedByAdult[adultId] = (leaveUsedByAdult[adultId] ?? 0) + days;
  }
  const selectedIds = new Set(best.map(item => item.id));
  const rejected = opportunities.filter(item => !selectedIds.has(item.id)).map(item => {
    let reason = "Not selected by the objective score.";
    if (item.estimatedCostEur > constraints.annualBudgetEur) reason = "Exceeds the annual budget on its own.";
    else if (best.some(chosen => overlaps(chosen, item))) reason = "Overlaps another selected trip.";
    else if (Object.entries(item.leaveByAdult).some(([id,days]) => (leaveUsedByAdult[id] ?? 0) + days > (allowance[id] ?? 0))) reason = "Would exceed an adult's remaining leave allowance.";
    return { opportunityId: item.id, reason };
  });
  return {
    selected: best.sort((a,b)=>a.startDate.localeCompare(b.startDate)),
    totalCalendarDays,
    totalEstimatedCostEur,
    leaveUsedByAdult,
    unusedBudgetEur: constraints.annualBudgetEur - totalEstimatedCostEur,
    score: bestScore,
    mode: constraints.mode,
    rejected,
    searchComplete: visitedNodes < nodeLimit,
  };
}
