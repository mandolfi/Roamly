import type { Opportunity } from "./types";

/**
 * Presentation layer for candidate windows.
 *
 * generateOpportunities() intentionally returns every length variant around
 * every anchor (the optimizer needs them). Showing that raw list is
 * unusable: the same New Year's break appears as 5/6/7/8/9-day cards.
 * This module groups variants by anchor, picks a recommended variant per
 * group, and ranks groups for display with real diversity across the year
 * (different months/anchors) instead of chronological duplicates.
 */
export interface WindowGroup {
  /** Stable key: anchor title (+ month for plain weekends). */
  key: string;
  title: string;
  /** One variant per calendar-day length, sorted by length. */
  variants: Opportunity[];
  /** Best-scoring variant; the card default. */
  recommended: Opportunity;
  /** Start month (YYYY-MM) of the recommended variant. */
  month: string;
  score: number;
}

const ANCHOR_WEIGHT: Record<string, number> = {
  "school-holiday": 3, "public-holiday": 2.5, "company-closure": 1.5, personal: 1, weekend: 0,
};

export function totalLeave(o: Opportunity): number {
  return Object.values(o.leaveByAdult).reduce((a, b) => a + b, 0);
}

/**
 * How good a single window is as a family break: more days away per leave
 * day, children included, anchored on a real holiday, cheaper per day.
 * Diminishing returns on length so a 14-day window does not always win.
 */
export function windowScore(o: Opportunity): number {
  const leave = totalLeave(o);
  const anchor = Math.max(0, ...(o.anchorKinds ?? []).map((k) => ANCHOR_WEIGHT[k] ?? 0));
  const schoolFamily = (o.anchorKinds ?? []).includes("school-holiday") && o.includedChildIds.length > 0;
  return (
    Math.log(o.calendarDays) * (schoolFamily ? 8.5 : 6)
    - leave * 0.55
    + o.includedChildIds.length * 1.6
    + anchor
    - o.estimatedCostEur / 1600
  );
}

function groupKey(o: Opportunity): string {
  const title = o.title.trim().toLowerCase();
  // Plain weekends repeat all year: one group per month, not one per year.
  if ((o.anchorKinds ?? []).includes("weekend") && title.includes("weekend")) {
    return `${title}|${o.startDate.slice(0, 7)}`;
  }
  return title;
}

/** Group length variants of the same anchor into one card each. */
export function groupOpportunities(opportunities: Opportunity[]): WindowGroup[] {
  const byKey = new Map<string, Opportunity[]>();
  for (const o of opportunities) {
    const key = groupKey(o);
    byKey.set(key, [...(byKey.get(key) ?? []), o]);
  }
  const groups: WindowGroup[] = [];
  for (const [key, list] of byKey) {
    // One variant per length: keep the best-scoring start for that length.
    const byLength = new Map<number, Opportunity>();
    for (const o of list) {
      const existing = byLength.get(o.calendarDays);
      if (!existing || windowScore(o) > windowScore(existing)) byLength.set(o.calendarDays, o);
    }
    const variants = [...byLength.values()].sort((a, b) => a.calendarDays - b.calendarDays);
    const recommended = variants.reduce((best, o) => (windowScore(o) > windowScore(best) ? o : best), variants[0]);
    groups.push({
      key,
      title: recommended.title,
      variants,
      recommended,
      month: recommended.startDate.slice(0, 7),
      score: windowScore(recommended),
    });
  }
  return groups.sort((a, b) => a.recommended.startDate.localeCompare(b.recommended.startDate));
}

/**
 * Pick the default shortlist: greedy by score with diversity penalties so
 * the list reads like a year plan (different months, spread-out anchors),
 * not the same break repeated. Returned in chronological order.
 */
export function rankWindowGroups(groups: WindowGroup[], limit = 12): WindowGroup[] {
  const remaining = [...groups];
  const picked: WindowGroup[] = [];
  const monthCount = new Map<string, number>();
  while (picked.length < limit && remaining.length > 0) {
    let bestIndex = 0;
    let bestValue = -Infinity;
    remaining.forEach((group, index) => {
      const sameMonth = monthCount.get(group.month) ?? 0;
      // Penalise crowding the same month and sitting right next to an
      // already-picked window (e.g. Christmas + New Year back to back
      // is fine once, not as half the list).
      const overlapsPicked = picked.some((p) =>
        group.recommended.startDate <= p.recommended.endDate &&
        p.recommended.startDate <= group.recommended.endDate);
      const nearPicked = picked.some((p) => {
        const gap = Math.abs(Date.parse(group.recommended.startDate) - Date.parse(p.recommended.startDate)) / 86400000;
        return gap < 21;
      }) ? 3.5 : 0;
      const value = group.score - sameMonth * 3.2 - nearPicked - (overlapsPicked ? 14 : 0);
      if (value > bestValue) { bestValue = value; bestIndex = index; }
    });
    const [chosen] = remaining.splice(bestIndex, 1);
    picked.push(chosen);
    monthCount.set(chosen.month, (monthCount.get(chosen.month) ?? 0) + 1);
  }
  return picked.sort((a, b) => a.recommended.startDate.localeCompare(b.recommended.startDate));
}

/**
 * Assign a lead destination per group avoiding repeats in the visible
 * list: walk groups in display order, prefer the best suggestion whose
 * name has not been used yet (falling back to the best overall).
 */
export function assignDiverseDestinations<T extends { name: string }>(
  groups: WindowGroup[],
  suggestionsFor: (group: WindowGroup) => T[],
): Map<string, T | undefined> {
  const used = new Set<string>();
  const result = new Map<string, T | undefined>();
  for (const group of groups) {
    const suggestions = suggestionsFor(group);
    const fresh = suggestions.find((s) => !used.has(s.name));
    const chosen = fresh ?? suggestions[0];
    if (chosen) used.add(chosen.name);
    result.set(group.key, chosen);
  }
  return result;
}
