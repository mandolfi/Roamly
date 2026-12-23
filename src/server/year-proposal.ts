import "server-only";
import { estimateVariantBudget } from "@/domain/budget";
import { buildContext } from "@/domain/household/context";
import type { Household, TripType } from "@/domain/household/types";
import { findPeriods, type Period } from "@/domain/planner/periods";
import { yearSummary } from "@/domain/planner/summary";
import { pickVariants } from "@/domain/planner/year-pick";
import { buildVariants, type Variant } from "@/domain/planner/variants";
import type { DestinationCard } from "@/domain/search";
import type { Trip } from "@/domain/trips/types";
import { calName } from "@/i18n/names";
import type { T } from "@/i18n/core";

/** What the agent proposed, kept until the family accepts or asks again. */
export type YearProposal = { items: Array<{ periodId: string; type: TripType; card: DestinationCard }>; seen: string[] };

export const proposalKey = (householdId: string, year: number) => `yearplan:${householdId}:${year}`;

export type OpenPeriod = Period & { variants: Variant[] };

/** Periods still to plan: upcoming, without a trip, with at least one option that costs no school day. */
export function openPeriods(h: Household, year: number, trips: Trip[], today = new Date().toISOString().slice(0, 10)): OpenPeriod[] {
  const ctx = buildContext(h, [year - 1, year, year + 1]);
  return findPeriods(h, year, ctx)
    .filter((p) => p.from >= today && !trips.some((t) => t.from <= p.to && p.from <= t.to))
    .map((p) => ({ ...p, variants: buildVariants(p, h, ctx) }))
    .filter((p) => p.variants.length > 0);
}

export type ProposalView = {
  rows: Array<{
    periodId: string; period: string; type: TripType; card: DestinationCard;
    /** The length that fits the leave best. */
    suggested: string;
    options: Array<{ id: string; label: string; from: string; to: string; leave: Record<string, number>; budget: number }>;
  }>;
  /** Leave already used by existing trips, and what each adult has. */
  adults: Array<{ id: string; name: string; used: number; available: number }>;
  planned: number;
  annualBudget?: number;
};

/** The proposal with every number computed by the app: dates, leave and budget per option. */
export function proposalView(h: Household, year: number, trips: Trip[], p: YearProposal, t: T): ProposalView {
  const periods = new Map(openPeriods(h, year, trips).map((x) => [x.id, x]));
  const summary = yearSummary(h, year, trips, buildContext(h, [year - 1, year, year + 1]));
  const left = Object.fromEntries(summary.adults.map((a) => [a.id, a.available - a.used]));
  const suggested = pickVariants(p.items.flatMap((i) => {
    const period = periods.get(i.periodId);
    return period ? [{ periodId: i.periodId, variants: period.variants }] : [];
  }), left);
  return {
    rows: p.items.flatMap((i) => {
      const period = periods.get(i.periodId);
      if (!period) return [];
      return [{
        periodId: i.periodId, type: i.type, card: i.card, suggested: suggested[i.periodId],
        period: period.kind === "manual" ? period.name : calName(period.name, t),
        options: period.variants.map((v) => ({
          id: v.id, label: calName(v.label, t), from: v.from, to: v.to, leave: v.leave,
          budget: estimateVariantBudget(h.budgetRules, { days: v.days, lodging: true, ...i.card.budgetInput }).total,
        })),
      }];
    }),
    adults: summary.adults,
    planned: summary.planned,
    annualBudget: h.annualBudget,
  };
}
