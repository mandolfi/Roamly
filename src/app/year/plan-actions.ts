"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getT } from "@/i18n";
import { pickVariants } from "@/domain/planner/year-pick";
import { yearSummary } from "@/domain/planner/summary";
import { buildContext } from "@/domain/household/context";
import { agentEnabled } from "@/server/agent/core";
import { BudgetError, metered } from "@/server/agent/meter";
import { proposeYear } from "@/server/agent/tasks";
import { check } from "@/server/billing";
import { toCard, tripFromCard } from "@/server/cards";
import { requireHousehold } from "@/server/session";
import { openPeriods, proposalKey, type YearProposal } from "@/server/year-proposal";

const validYear = (y: number) => Number.isInteger(y) && y >= 2025 && y <= 2035;

export type PlanResult = { ok: true } | { ok: false; message: string };

/** Asks the agent for one destination per open period, or a different one for a single period. */
export async function proposeYearAction(year: number, onlyPeriod?: string): Promise<PlanResult> {
  const { t } = await getT();
  const { household, store } = await requireHousehold(`/year/${year}/plan`);
  if (!validYear(year) || !agentEnabled()) return { ok: false, message: t("The agent is not active on this installation yet.") };
  if (!(await check(store, household.id, "tripPlanning", year)).pass) return { ok: false, message: t("This needs the Year Pass or the Single trip.") };

  const trips = await store.listTrips(household.id);
  const open = openPeriods(household, year, trips);
  const previous = await store.kvGet<YearProposal>(proposalKey(household.id, year));
  const wanted = onlyPeriod ? open.filter((p) => p.id === onlyPeriod) : open.slice(0, 12);
  if (!wanted.length) return { ok: false, message: t("Every period already has a trip.") };

  const summary = yearSummary(household, year, trips, buildContext(household, [year - 1, year, year + 1]));
  const picked = pickVariants(wanted.map((p) => ({ periodId: p.id, variants: p.variants })), Object.fromEntries(summary.adults.map((a) => [a.id, a.available - a.used])));
  const slots = wanted.map((p) => {
    const v = p.variants.find((x) => x.id === picked[p.id])!;
    return { periodId: p.id, name: p.name, from: v.from, to: v.to, days: v.days };
  });
  const seen = previous?.seen ?? [];
  const prefs = household.searchPrefs ?? { modes: [] };
  let out;
  try {
    out = await metered({ store, householdId: household.id, task: "year" }, () => proposeYear({ household, year, slots, avoid: [...seen, ...trips.map((x) => x.title)], prefs }));
  } catch (e) {
    console.error("proposeYear", e);
    if (e instanceof BudgetError) return { ok: false, message: t("The agent has reached this month’s limit for your family. It starts again next month.") };
    return { ok: false, message: t("The agent did not answer. Try again in a moment.") };
  }
  const fresh = slots.flatMap((s) => {
    const d = out.items.find((x) => x.periodId === s.periodId);
    return d ? [{ periodId: s.periodId, type: d.type, card: toCard(household, d, d.type, s.days, prefs) }] : [];
  });
  const items = onlyPeriod ? (previous?.items ?? []).map((i) => fresh.find((f) => f.periodId === i.periodId) ?? i) : fresh;
  await store.kvSet(proposalKey(household.id, year), { items, seen: [...seen, ...fresh.map((f) => f.card.name)].slice(-60) } satisfies YearProposal);
  revalidatePath(`/year/${year}/plan`);
  return { ok: true };
}

/** Creates a chosen trip for every period the family kept. Nothing exists before this. */
export async function acceptYearAction(year: number, choices: Array<{ periodId: string; variantId: string }>): Promise<PlanResult> {
  const { t } = await getT();
  const { household, store } = await requireHousehold(`/year/${year}/plan`);
  if (!validYear(year)) return { ok: false, message: t("Invalid data") };
  const proposal = await store.kvGet<YearProposal>(proposalKey(household.id, year));
  const open = openPeriods(household, year, await store.listTrips(household.id));
  let created = 0;
  for (const c of choices.slice(0, 12)) {
    const item = proposal?.items.find((i) => i.periodId === c.periodId);
    // Dates always come from the app's own calendar, never from the page.
    const v = open.find((p) => p.id === c.periodId)?.variants.find((x) => x.id === c.variantId);
    if (!item || !v) continue;
    await store.saveTrip(tripFromCard(item.card, {
      householdId: household.id, year, periodId: c.periodId, from: v.from, to: v.to, type: item.type,
      decision: t("Destination chosen with the agent: {name}", { name: item.card.name }),
    }));
    created++;
  }
  if (!created) return { ok: false, message: t("Nothing to create.") };
  await store.kvSet(proposalKey(household.id, year), { items: [], seen: proposal?.seen ?? [] } satisfies YearProposal);
  revalidatePath(`/year/${year}`);
  revalidatePath("/trips");
  redirect("/trips");
}
