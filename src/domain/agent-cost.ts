/** What an agent run costs us. List prices per million tokens of the model in use; an estimate, not the invoice. */
export const PRICE_PER_M = { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 } as const;
export const PRICE_PER_SEARCH = 0.01;
/** Default monthly ceiling per family, in USD (override with ROAMLY_AGENT_CAP_USD). */
export const DEFAULT_CAP_USD = 20;

export type Usage = { input: number; output: number; cacheRead: number; cacheWrite: number; searches: number };
export type AgentRun = Usage & { task: string; tripId?: string; at: string; ms: number; usd: number };

export const noUsage = (): Usage => ({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0, searches: 0 });

export function usd(u: Usage): number {
  const tokens = u.input * PRICE_PER_M.input + u.output * PRICE_PER_M.output + u.cacheRead * PRICE_PER_M.cacheRead + u.cacheWrite * PRICE_PER_M.cacheWrite;
  return Math.round((tokens / 1_000_000 + u.searches * PRICE_PER_SEARCH) * 10_000) / 10_000;
}

export const totalUsd = (runs: AgentRun[]) => Math.round(runs.reduce((s, r) => s + r.usd, 0) * 100) / 100;

export function capUsd(env = process.env.ROAMLY_AGENT_CAP_USD): number {
  const n = Number(env);
  return env && Number.isFinite(n) && n >= 0 ? n : DEFAULT_CAP_USD;
}
