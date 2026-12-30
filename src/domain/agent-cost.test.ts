import { describe, expect, it } from "vitest";
import { capUsd, noUsage, totalUsd, usd, DEFAULT_CAP_USD } from "./agent-cost";

describe("agent cost", () => {
  it("prices tokens and searches", () => {
    expect(usd({ input: 1_000_000, output: 100_000, cacheRead: 1_000_000, cacheWrite: 0, searches: 5 })).toBe(3.15);
    expect(usd(noUsage())).toBe(0);
    expect(totalUsd([{ ...noUsage(), task: "a", at: "", ms: 1, usd: 1.005 }, { ...noUsage(), task: "b", at: "", ms: 1, usd: 2 }])).toBeCloseTo(3, 1);
  });
  it("prices the chosen model, and Haiku's long requests five times more", () => {
    const u = { ...noUsage("claude-haiku-5-5"), input: 1_000_000 };
    expect(usd(u)).toBe(0.1);
    expect(usd({ ...u, long: true })).toBe(0.5);
    expect(usd({ ...u, model: "claude-opus-5-5" })).toBe(4);
  });
  it("reads the ceiling from the environment, ignoring nonsense", () => {
    expect(capUsd(undefined)).toBe(DEFAULT_CAP_USD);
    expect(capUsd("5")).toBe(5);
    expect(capUsd("0")).toBe(0);
    expect(capUsd("abc")).toBe(DEFAULT_CAP_USD);
  });
});
