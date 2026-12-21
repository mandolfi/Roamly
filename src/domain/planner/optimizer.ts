import type {
  HouseholdCalendar,
  OptimizationMode,
  OptimizerConstraints,
  Opportunity,
  OptimizedPlan,
} from "./types";

/**
 * Annual-plan optimizer: exact branch-and-bound over the candidate set.
 *
 * Candidates are sorted by start date. Branching is include/exclude; including
 * a candidate jumps to the first candidate that starts after it ends, so
 * selected trips can never overlap. The upper bound is a weighted-interval-
 * scheduling DP over the remaining suffix (respecting non-overlap and the
 * remaining trip count, relaxing budget/leave), which makes the bound tight
 * enough that a few hundred candidates solve in well under a second.
 * A memo on (index, trips used, budget used, leave used) prunes states
 * revisited with a no-better score. If the node limit is ever hit,
 * `searchComplete` is false and the best plan found so far is returned.
 *
 * The three modes are genuinely different policies, not three weightings of
 * the same objective (weightings alone converged to near-identical plans):
 * - maximum-time-off: most calendar days away, many short trips welcome,
 *   budget spent to the last euro. When leave stays unused because the
 *   budget runs out first, the explanation says so and prices +€1,000.
 * - budget-conscious: hard spending cap at 85% of the annual budget — it
 *   deliberately keeps a reserve unspent — then most days within that cap,
 *   cheapest first. It must end up visibly cheaper than maximum-time-off.
 * - balanced: at most 6 trips, at least 5 days each (when such windows
 *   exist), strong bonus for trips the children can join and for school-
 *   holiday anchors, per-trip penalty, CO2e term: fewer, longer, together.
 */

const NODE_LIMIT = 2_000_000;

function overlaps(a: Opportunity, b: Opportunity): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

export function scoreOpportunity(
  item: Opportunity,
  mode: OptimizationMode,
  constraints: Pick<OptimizerConstraints, "costWeight" | "co2Weight" | "preferenceScoreByOpportunityId"> = {},
): number {
  const costWeight = constraints.costWeight ?? 1;
  const leave = Object.values(item.leaveByAdult).reduce((sum, days) => sum + days, 0);
  const efficiency = item.calendarDays / Math.max(1, leave);
  const cost = Math.max(1, item.estimatedCostEur);
  if (mode === "maximum-time-off") {
    // Lexicographic in practice: one more day away beats any cost saving.
    return item.calendarDays * 100 + efficiency - (cost / 1000) * costWeight;
  }
  if (mode === "budget-conscious") {
    // Within the 85% spending cap (see modePolicy): most days, then cheapest.
    return item.calendarDays * 100 - (cost / 20) * costWeight - leave * 0.5;
  }
  const preference = constraints.preferenceScoreByOpportunityId?.[item.id];
  const co2 = item.estimatedCo2eKg ?? item.calendarDays * 15;
  const childrenTogether = item.includedChildIds.length * 20;
  const schoolAnchor = item.anchorKinds?.includes("school-holiday") ? 8 : 0;
  const shortTripPenalty = Math.max(0, 5 - item.calendarDays) * 12;
  return item.calendarDays * 8 + efficiency * 2 + childrenTogether + schoolAnchor
    + (preference !== undefined ? Math.max(0, Math.min(1, preference)) * 15 : 0)
    - 18 // fixed per-trip penalty: fewer, longer trips
    - shortTripPenalty
    - (cost / Math.max(1, item.calendarDays)) * 0.03 * costWeight
    - co2 * 0.02 * (constraints.co2Weight ?? 1);
}

/** Per-mode hard policy on top of the caller's constraints. */
export function modePolicy(constraints: OptimizerConstraints): {
  budgetCapEur: number; maxTrips: number; minimumTripDays: number;
} {
  const maxTrips = constraints.maxTrips ?? 12;
  const minimumTripDays = constraints.minimumTripDays ?? 0;
  if (constraints.mode === "budget-conscious") {
    const cap = constraints.annualBudgetEur >= 500
      ? Math.floor((constraints.annualBudgetEur * 0.85) / 50) * 50
      : constraints.annualBudgetEur;
    return { budgetCapEur: cap, maxTrips, minimumTripDays };
  }
  if (constraints.mode === "balanced") {
    return {
      budgetCapEur: constraints.annualBudgetEur,
      maxTrips: Math.min(maxTrips, 6),
      minimumTripDays: Math.max(minimumTripDays, 5),
    };
  }
  return { budgetCapEur: constraints.annualBudgetEur, maxTrips, minimumTripDays };
}

interface SolveResult {
  selected: Opportunity[];
  score: number;
  searchComplete: boolean;
  preRejected: Map<string, string>;
}

function solve(
  calendar: HouseholdCalendar,
  opportunities: Opportunity[],
  constraints: OptimizerConstraints,
  allowance: Record<string, number>,
): SolveResult {
  const policy = modePolicy(constraints);
  const maxTrips = policy.maxTrips;
  const budgetCapEur = policy.budgetCapEur;
  // Balanced prefers >=5-day trips, but never returns an empty plan just
  // because only shorter windows exist.
  const minimumTripDays = opportunities.some(
    (item) => item.calendarDays >= policy.minimumTripDays && item.estimatedCostEur <= budgetCapEur)
    ? policy.minimumTripDays : (constraints.minimumTripDays ?? 0);
  const preRejected = new Map<string, string>();

  const scored = opportunities.map((item) => ({
    item, score: scoreOpportunity(item, constraints.mode, constraints),
  }));
  const candidates = scored.filter(({ item, score }) => {
    if (item.calendarDays < minimumTripDays) {
      preRejected.set(item.id, `Shorter than the minimum trip length of ${minimumTripDays} days.`);
      return false;
    }
    if (item.estimatedCostEur > budgetCapEur) {
      preRejected.set(item.id, constraints.mode === "budget-conscious"
        ? "Exceeds the budget-conscious spending cap (85% of the annual budget) on its own."
        : "Exceeds the annual budget on its own.");
      return false;
    }
    const overLeave = Object.entries(item.leaveByAdult)
      .find(([id, days]) => days > (allowance[id] ?? 0));
    if (overLeave) {
      preRejected.set(item.id, "Needs more leave than an adult's annual allowance on its own.");
      return false;
    }
    if (score <= 0) {
      preRejected.set(item.id, `Not worthwhile under the ${constraints.mode} objective (score ≤ 0).`);
      return false;
    }
    return true;
  }).sort((a, b) => a.item.startDate.localeCompare(b.item.startDate) || a.item.endDate.localeCompare(b.item.endDate));

  const n = candidates.length;
  // Candidates are sorted by start date, so every index in (i, next[i])
  // starts on/before candidates[i] ends (hence overlaps it), and every
  // index >= next[i] starts after it ends (hence cannot overlap it).
  const next = new Array<number>(n).fill(n);
  for (let i = 0; i < n; i++) {
    let lo = i + 1, hi = n;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (candidates[mid].item.startDate > candidates[i].item.endDate) hi = mid;
      else lo = mid + 1;
    }
    next[i] = lo;
  }
  // Upper bounds: two DP relaxations of the weighted-interval-scheduling
  // problem. boundByBudget[i][k][u] is the best score from suffix i with k
  // trips left and u budget units left (respecting non-overlap and budget,
  // relaxing leave); boundByLeave does the symmetric relaxation. The node
  // bound is the minimum of the two. Costs are floored to whole units so
  // the relaxation stays valid for arbitrary (non-round) prices; generated
  // candidates already cost multiples of €100, making the budget bound
  // essentially exact there. A plain interval bound ignoring budget/leave
  // is far too weak when those constraints bind (near-identical windows
  // shifted by a day make proving optimality combinatorially hard).
  const totalLeaveOf = (item: Opportunity) =>
    Object.values(item.leaveByAdult).reduce((sum, days) => sum + days, 0);
  const budgetUnitEur = budgetCapEur > 12_000
    ? Math.ceil(budgetCapEur / 120) : 100;
  const budgetUnitsTotal = Math.floor(budgetCapEur / budgetUnitEur);
  const totalAllowance = Object.values(allowance).reduce((sum, days) => sum + days, 0);
  const leaveScale = totalAllowance > 120 ? Math.ceil(totalAllowance / 120) : 1;
  const leaveUnitsTotal = Math.floor(totalAllowance / leaveScale);

  const buildBound = (unitsTotal: number, unitsOf: (item: Opportunity) => number) => {
    // table[i][k] is a Float64Array over remaining units.
    const table: Float64Array[][] = Array.from({ length: n + 1 }, () =>
      Array.from({ length: maxTrips + 1 }, () => new Float64Array(unitsTotal + 1)));
    for (let i = n - 1; i >= 0; i--) {
      const units = unitsOf(candidates[i].item);
      for (let k = 0; k <= maxTrips; k++) {
        const row = table[i][k], skip = table[i + 1][k];
        const take = k > 0 ? table[next[i]][k - 1] : null;
        for (let u = 0; u <= unitsTotal; u++) {
          let value = skip[u];
          if (take && u >= units) {
            const withItem = candidates[i].score + take[u - units];
            if (withItem > value) value = withItem;
          }
          row[u] = value;
        }
      }
    }
    return table;
  };
  const boundByBudget = buildBound(budgetUnitsTotal,
    (item) => Math.floor(item.estimatedCostEur / budgetUnitEur));
  const boundByLeave = buildBound(leaveUnitsTotal,
    (item) => Math.floor(totalLeaveOf(item) / leaveScale));
  const upperBound = (index: number, tripsLeft: number, remainingBudget: number, remainingLeave: number) => {
    const budgetUnits = Math.max(0, Math.min(budgetUnitsTotal, Math.floor(remainingBudget / budgetUnitEur)));
    const leaveUnits = Math.max(0, Math.min(leaveUnitsTotal, Math.floor(remainingLeave / leaveScale)));
    return Math.min(
      boundByBudget[index][tripsLeft][budgetUnits],
      boundByLeave[index][tripsLeft][leaveUnits],
    );
  };

  const adultIds = calendar.adults.map((a) => a.id);
  const usedLeave: Record<string, number> = Object.fromEntries(adultIds.map((id) => [id, 0]));
  const selected: Opportunity[] = [];
  let best: Opportunity[] = [];
  let bestScore = 0;

  // Greedy incumbents (by score, by value density, by leave efficiency) so
  // branch-and-bound starts pruning immediately.
  const greedyOrders = [
    [...candidates].sort((a, b) => b.score - a.score),
    [...candidates].sort((a, b) =>
      b.score / Math.max(1, b.item.estimatedCostEur) - a.score / Math.max(1, a.item.estimatedCostEur)),
    [...candidates].sort((a, b) =>
      b.score / Math.max(1, totalLeaveOf(b.item)) - a.score / Math.max(1, totalLeaveOf(a.item))),
  ];
  for (const order of greedyOrders) {
    const picked: Opportunity[] = [];
    const leave: Record<string, number> = Object.fromEntries(adultIds.map((id) => [id, 0]));
    let cost = 0, score = 0;
    for (const { item, score: itemScore } of order) {
      if (picked.length >= maxTrips) break;
      if (cost + item.estimatedCostEur > budgetCapEur) continue;
      if (picked.some((chosen) => overlaps(chosen, item))) continue;
      if (Object.entries(item.leaveByAdult)
        .some(([id, days]) => (leave[id] ?? 0) + days > (allowance[id] ?? 0))) continue;
      picked.push(item);
      cost += item.estimatedCostEur;
      score += itemScore;
      for (const [id, days] of Object.entries(item.leaveByAdult)) leave[id] = (leave[id] ?? 0) + days;
    }
    if (score > bestScore) { bestScore = score; best = picked; }
  }
  let nodes = 0;
  let searchComplete = true;
  const memo = new Map<string, number>();

  const visit = (index: number, cost: number, score: number): void => {
    if (!searchComplete) return;
    if (++nodes > NODE_LIMIT) { searchComplete = false; return; }
    if (score > bestScore) { bestScore = score; best = [...selected]; }
    if (index >= n || selected.length >= maxTrips) return;
    // Branch-and-bound: even the relaxed optimum cannot beat the incumbent.
    const remainingLeave = adultIds.reduce(
      (sum, id) => sum + (allowance[id] ?? 0) - (usedLeave[id] ?? 0), 0);
    if (score + upperBound(index, maxTrips - selected.length,
      budgetCapEur - cost, remainingLeave) <= bestScore + 1e-9) return;
    const memoKey = `${index}|${selected.length}|${cost}|${adultIds.map((id) => usedLeave[id] ?? 0).join(",")}`;
    if ((memo.get(memoKey) ?? -Infinity) >= score) return;
    memo.set(memoKey, score);

    const { item, score: itemScore } = candidates[index];
    const fitsBudget = cost + item.estimatedCostEur <= budgetCapEur;
    const fitsLeave = Object.entries(item.leaveByAdult)
      .every(([id, days]) => (usedLeave[id] ?? 0) + days <= (allowance[id] ?? 0));
    if (fitsBudget && fitsLeave) {
      selected.push(item);
      for (const [id, days] of Object.entries(item.leaveByAdult)) usedLeave[id] = (usedLeave[id] ?? 0) + days;
      visit(next[index], cost + item.estimatedCostEur, score + itemScore);
      selected.pop();
      for (const [id, days] of Object.entries(item.leaveByAdult)) usedLeave[id] -= days;
    }
    visit(index + 1, cost, score);
  };
  visit(0, 0, 0);
  return { selected: best, score: bestScore, searchComplete, preRejected };
}

const MODE_DESCRIPTIONS: Record<OptimizationMode, string> = {
  "maximum-time-off": "Maximum time off: the most calendar days away the budget can buy, short trips included.",
  "budget-conscious": "Budget-conscious: spends at most 85% of the annual budget and keeps the rest in reserve, then takes the most days that cap allows.",
  balanced: "Balanced: fewer, longer trips (at least 5 days when possible), children along whenever school is closed, lower CO2e.",
};

export function optimizeAnnualPlan(
  calendar: HouseholdCalendar,
  opportunities: Opportunity[],
  constraints: OptimizerConstraints,
): OptimizedPlan {
  const allowance = Object.fromEntries(calendar.adults.map((a) => [
    a.id, constraints.adultLeaveOverrides?.[a.id] ?? a.annualLeaveDays,
  ]));
  const maxTrips = constraints.maxTrips ?? 12;
  const result = solve(calendar, opportunities, constraints, allowance);
  const selected = [...result.selected].sort((a, b) => a.startDate.localeCompare(b.startDate));

  const totalCalendarDays = selected.reduce((sum, item) => sum + item.calendarDays, 0);
  const totalEstimatedCostEur = selected.reduce((sum, item) => sum + item.estimatedCostEur, 0);
  const leaveUsedByAdult: Record<string, number> =
    Object.fromEntries(calendar.adults.map((a) => [a.id, 0]));
  for (const item of selected) {
    for (const [adultId, days] of Object.entries(item.leaveByAdult)) {
      leaveUsedByAdult[adultId] = (leaveUsedByAdult[adultId] ?? 0) + days;
    }
  }
  const unusedBudgetEur = constraints.annualBudgetEur - totalEstimatedCostEur;

  const selectedIds = new Set(selected.map((item) => item.id));
  const rejected = opportunities.filter((item) => !selectedIds.has(item.id)).map((item) => {
    let reason = result.preRejected.get(item.id);
    if (!reason) {
      if (selected.some((chosen) => overlaps(chosen, item))) {
        reason = "Overlaps another selected trip.";
      } else if (selected.length >= maxTrips) {
        reason = `The plan already uses the maximum of ${maxTrips} trips.`;
      } else if (item.estimatedCostEur > unusedBudgetEur) {
        reason = "Would exceed the remaining annual budget.";
      } else if (Object.entries(item.leaveByAdult)
        .some(([id, days]) => (leaveUsedByAdult[id] ?? 0) + days > (allowance[id] ?? 0))) {
        reason = "Would exceed an adult's remaining leave allowance.";
      } else {
        reason = `Lower value than the selected alternatives under the ${constraints.mode} objective.`;
      }
    }
    return { opportunityId: item.id, reason };
  });

  const explanations: string[] = [MODE_DESCRIPTIONS[constraints.mode]];
  if (selected.length === 0) {
    explanations.push("No trip fits the current budget, leave allowances and trip-length limits.");
  } else {
    explanations.push(
      `${selected.length} trip(s), ${totalCalendarDays} calendar days, ` +
      `estimated €${totalEstimatedCostEur} of €${constraints.annualBudgetEur} budget ` +
      `(€${unusedBudgetEur} unused). Costs are indicative estimates, not quotes.`);
    for (const adult of calendar.adults) {
      explanations.push(
        `${adult.name}: ${leaveUsedByAdult[adult.id] ?? 0} of ${allowance[adult.id] ?? 0} leave days used.`);
    }
    if (constraints.mode === "budget-conscious" && constraints.annualBudgetEur >= 500) {
      explanations.push(
        `Reserve kept unspent on purpose: €${unusedBudgetEur} of the €${constraints.annualBudgetEur} budget ` +
        `(spending cap €${modePolicy(constraints).budgetCapEur}).`);
    }
    if (constraints.mode === "balanced") {
      const withChildren = selected.filter((item) => item.includedChildIds.length > 0).length;
      explanations.push(
        `Average trip length ${(totalCalendarDays / selected.length).toFixed(1)} days` +
        (withChildren > 0 ? `; children join ${withChildren} of ${selected.length} trips.` : "."));
    }
    const unusedLeave = calendar.adults.map((adult) => ({
      name: adult.name,
      days: (allowance[adult.id] ?? 0) - (leaveUsedByAdult[adult.id] ?? 0),
    })).filter((entry) => entry.days > 0);
    if (unusedBudgetEur < Math.min(...opportunities.map((o) => o.estimatedCostEur), Infinity)) {
      explanations.push("The annual budget is the binding constraint: no further candidate fits the remaining budget.");
      if (constraints.mode === "maximum-time-off" && unusedLeave.length > 0) {
        const richer = solve(calendar, opportunities,
          { ...constraints, annualBudgetEur: constraints.annualBudgetEur + 1000 }, allowance);
        const richerDays = richer.selected.reduce((sum, item) => sum + item.calendarDays, 0);
        explanations.push(
          `Budget, not leave, is the limit: ${unusedLeave.map((e) => `${e.name} keeps ${e.days} leave days unused`).join(", ")}` +
          (richerDays > totalCalendarDays
            ? ` — +€1,000 of budget would buy about ${richerDays - totalCalendarDays} more days away.`
            : "."));
      }
    }
    if (selected.length >= maxTrips) {
      explanations.push(`The maximum of ${maxTrips} trips is the binding constraint.`);
    }
    // Trade-offs versus the other modes (same constraints, other objective).
    for (const otherMode of (["maximum-time-off", "budget-conscious", "balanced"] as OptimizationMode[])
      .filter((mode) => mode !== constraints.mode)) {
      const other = solve(calendar, opportunities, { ...constraints, mode: otherMode }, allowance);
      const otherDays = other.selected.reduce((sum, item) => sum + item.calendarDays, 0);
      const otherCost = other.selected.reduce((sum, item) => sum + item.estimatedCostEur, 0);
      if (otherDays !== totalCalendarDays || otherCost !== totalEstimatedCostEur) {
        explanations.push(
          `Trade-off: ${otherMode} would give ${otherDays} days for an estimated €${otherCost} ` +
          `(${otherDays - totalCalendarDays >= 0 ? "+" : ""}${otherDays - totalCalendarDays} days, ` +
          `${otherCost - totalEstimatedCostEur >= 0 ? "+" : "−"}€${Math.abs(otherCost - totalEstimatedCostEur)}).`);
      }
    }
  }
  if (!result.searchComplete) {
    explanations.push("Search hit its node limit; this is the best plan found, not a proven optimum.");
  }

  return {
    selected,
    totalCalendarDays,
    totalEstimatedCostEur,
    leaveUsedByAdult,
    unusedBudgetEur,
    score: Math.round(result.score * 100) / 100,
    mode: constraints.mode,
    rejected,
    searchComplete: result.searchComplete,
    explanations,
  };
}
