import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { capUsd, DEFAULT_MODEL, noUsage, totalUsd, usd, type AgentRun, type Usage } from "@/domain/agent-cost";
import { msg } from "@/i18n/core";
import { aiSettings, decryptKey } from "./settings";
import type { Store } from "@/server/store";

export class BudgetError extends Error {}

/** What to tell the family when a run failed: a refused key or an empty account will not mend by trying again. */
export function noAnswer(e: unknown) {
  const status = (e as { status?: number } | null)?.status;
  const unavailable = status === 401 || status === 403 || (status === 400 && /credit balance/i.test((e as Error).message));
  if (unavailable && (e as { ownKey?: boolean }).ownKey) return msg("Anthropic refused your key, or its credit is used up. Check it in Account.");
  return unavailable ? msg("The agent is not available at the moment. Trying again now will not help.") : msg("The agent did not answer. Try again in a moment.");
}

/** The run being measured; runAgent adds what each model response used. */
export const meter = new AsyncLocalStorage<Usage>();
/** The family's own Anthropic key, when the run is theirs. */
export const ownKey = new AsyncLocalStorage<string>();

const key = (householdId: string, month: string) => `cost:${householdId}:${month}`;
const thisMonth = () => new Date().toISOString().slice(0, 7);

export async function monthRuns(store: Store, householdId: string, month = thisMonth()): Promise<AgentRun[]> {
  return (await store.kvGet<AgentRun[]>(key(householdId, month))) ?? [];
}

/** Runs an agent task for a family: refuses over the monthly ceiling, records the cost even when the task fails. */
export async function metered<T>(ctx: { store: Store; householdId: string; task: string; tripId?: string }, fn: () => Promise<T>): Promise<T> {
  const month = thisMonth();
  const ai = await aiSettings(ctx.store, ctx.householdId);
  if (ai.mode === "claude") throw new Error("This family uses its own Claude");
  const theirs = ai.mode === "own" && ai.keyEnc ? decryptKey(ai.keyEnc) : undefined;
  const runs = await monthRuns(ctx.store, ctx.householdId, month);
  if (ai.limitUsd !== undefined && totalUsd(runs) >= ai.limitUsd) throw new BudgetError(msg("You have reached the monthly spending limit you set. Raise it in Account."));
  // Our ceiling protects our account, so runs on the family's key do not count.
  if (!theirs && totalUsd(runs.filter((r) => !r.own)) >= capUsd()) throw new BudgetError(msg("The agent has reached this month’s limit for your family. It starts again next month."));
  const usage = noUsage(ai.model ?? DEFAULT_MODEL);
  const started = Date.now();
  try {
    return await meter.run(usage, () => (theirs ? ownKey.run(theirs, fn) : fn()));
  } catch (e) {
    if (theirs && e && typeof e === "object") Object.assign(e, { ownKey: true });
    throw e;
  } finally {
    const run: AgentRun = { ...usage, task: ctx.task, tripId: ctx.tripId, at: new Date().toISOString(), ms: Date.now() - started, usd: usd(usage), own: theirs ? true : undefined };
    console.log("agent-run", JSON.stringify({ household: ctx.householdId, ...run }));
    try {
      // Read again: other runs may have finished meanwhile.
      await ctx.store.kvSet(key(ctx.householdId, month), [...(await monthRuns(ctx.store, ctx.householdId, month)), run].slice(-1000));
    } catch (e) {
      console.error("agent-run not saved", e);
    }
  }
}
