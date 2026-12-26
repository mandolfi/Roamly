import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { capUsd, noUsage, totalUsd, usd, type AgentRun, type Usage } from "@/domain/agent-cost";
import { msg } from "@/i18n/core";
import type { Store } from "@/server/store";

export class BudgetError extends Error {}

/** What to tell the family when a run failed: a refused key or an empty account will not mend by trying again. */
export function noAnswer(e: unknown) {
  const status = (e as { status?: number } | null)?.status;
  const unavailable = status === 401 || status === 403 || (status === 400 && /credit balance/i.test((e as Error).message));
  return unavailable ? msg("The agent is not available at the moment. Trying again now will not help.") : msg("The agent did not answer. Try again in a moment.");
}

/** The run being measured; runAgent adds what each model response used. */
export const meter = new AsyncLocalStorage<Usage>();

const key = (householdId: string, month: string) => `cost:${householdId}:${month}`;
const thisMonth = () => new Date().toISOString().slice(0, 7);

export async function monthRuns(store: Store, householdId: string, month = thisMonth()): Promise<AgentRun[]> {
  return (await store.kvGet<AgentRun[]>(key(householdId, month))) ?? [];
}

/** Runs an agent task for a family: refuses over the monthly ceiling, records the cost even when the task fails. */
export async function metered<T>(ctx: { store: Store; householdId: string; task: string; tripId?: string }, fn: () => Promise<T>): Promise<T> {
  const month = thisMonth();
  if (totalUsd(await monthRuns(ctx.store, ctx.householdId, month)) >= capUsd()) throw new BudgetError("Monthly agent ceiling reached");
  const usage = noUsage();
  const started = Date.now();
  try {
    return await meter.run(usage, fn);
  } finally {
    const run: AgentRun = { ...usage, task: ctx.task, tripId: ctx.tripId, at: new Date().toISOString(), ms: Date.now() - started, usd: usd(usage) };
    console.log("agent-run", JSON.stringify({ household: ctx.householdId, ...run }));
    try {
      // Read again: other runs may have finished meanwhile.
      await ctx.store.kvSet(key(ctx.householdId, month), [...(await monthRuns(ctx.store, ctx.householdId, month)), run].slice(-1000));
    } catch (e) {
      console.error("agent-run not saved", e);
    }
  }
}
