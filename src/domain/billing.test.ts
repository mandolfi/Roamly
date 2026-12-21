import { describe, expect, it } from "vitest";
import { can, type Purchase } from "./billing";

const p = (o: Partial<Purchase>): Purchase => ({ id: "p", householdId: "h", kind: "year", amount: 39, createdAt: "", simulated: true, ...o });

describe("can", () => {
  it("free searches until quota", () => {
    expect(can("destinationSearch", { year: 2027, purchases: [], searchesUsed: 2 })).toEqual({ ok: true });
    expect(can("destinationSearch", { year: 2027, purchases: [], searchesUsed: 3 })).toEqual({ ok: false, reason: "quota" });
  });
  it("paid features need a pass", () => {
    expect(can("tripPlanning", { year: 2027, tripId: "t", purchases: [], searchesUsed: 0 })).toEqual({ ok: false, reason: "paywall" });
  });
  it("year pass is scoped to its year", () => {
    const purchases = [p({ year: 2027 })];
    expect(can("pdf", { year: 2027, tripId: "t", purchases, searchesUsed: 9 }).ok).toBe(true);
    expect(can("pdf", { year: 2028, tripId: "t", purchases, searchesUsed: 0 }).ok).toBe(false);
  });
  it("trip purchase unlocks only that trip", () => {
    const purchases = [p({ kind: "trip", tripId: "t1", amount: 12 })];
    expect(can("lodging", { year: 2027, tripId: "t1", purchases, searchesUsed: 0 }).ok).toBe(true);
    expect(can("lodging", { year: 2027, tripId: "t2", purchases, searchesUsed: 0 }).ok).toBe(false);
  });
});
