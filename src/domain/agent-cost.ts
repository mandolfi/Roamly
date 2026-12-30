/** List prices per million tokens. */
const PRICES = {
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
} as const;
export type ModelId = keyof typeof PRICES;
export const MODELS = Object.keys(PRICES) as ModelId[];
export const DEFAULT_MODEL: ModelId = "claude-sonnet-5-5";
export const isModel = (m: unknown): m is ModelId => MODELS.includes(m as ModelId);
/** Haiku costs five times more for a request over this many tokens. */
export const HAIKU_LONG = 100_000;
export const PRICE_PER_SEARCH = 0.01;
/** Default monthly ceiling per family, in USD (override with ROAMLY_AGENT_CAP_USD). */
export const DEFAULT_CAP_USD = 20;

export type Usage = {
  input: number; output: number; cacheRead: number; cacheWrite: number; searches: number;
  model?: ModelId;
  /** Some request of the run was over HAIKU_LONG. */
  long?: boolean;
};
export type AgentRun = Usage & { task: string; tripId?: string; at: string; ms: number; usd: number; /** Paid with the family’s own key. */ own?: boolean };

export const noUsage = (model?: ModelId): Usage => ({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0, searches: 0, model });

/** What a run costs: an estimate, not the invoice. */
export function usd(u: Usage): number {
  const model = u.model ?? DEFAULT_MODEL;
  const p = PRICES[model];
  const rate = model === "claude-haiku-5-5" && u.long ? 5 : 1;
  const tokens = (u.input * p.input + u.output * p.output + u.cacheRead * p.cacheRead + u.cacheWrite * p.cacheWrite) * rate;
  return Math.round((tokens / 1_000_000 + u.searches * PRICE_PER_SEARCH) * 10_000) / 10_000;
}

export const totalUsd = (runs: AgentRun[]) => Math.round(runs.reduce((s, r) => s + r.usd, 0) * 100) / 100;

export function capUsd(env = process.env.ROAMLY_AGENT_CAP_USD): number {
  const n = Number(env);
  return env && Number.isFinite(n) && n >= 0 ? n : DEFAULT_CAP_USD;
}
