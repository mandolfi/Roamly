import { describe, expect, it } from "vitest";
import { applyPrefs, boardFor, type DestinationCard, type DestinationSearch } from "./search";

const s = (id: string, periodId: string, updatedAt: string) => ({ id, periodId, updatedAt }) as DestinationSearch;

describe("boardFor", () => {
  it("picks the most recently updated search of the period", () => {
    const list = [s("a", "p1", "2027-01-01"), s("b", "p1", "2027-02-01"), s("c", "p2", "2027-03-01")];
    expect(boardFor(list, "p1")?.id).toBe("b");
    expect(boardFor(list, "p3")).toBeUndefined();
  });
});



const card = (name: string, travel: DestinationCard["travel"], budget = 1000): DestinationCard => ({
  id: name, name, country: "", why: "", travel, budget, budgetInput: { transport: 0, useCar: false, km: 0 }, visited: false, sources: [],
});

describe("applyPrefs", () => {
  const rome = card("Rome", [{ mode: "auto", hours: 9.5 }, { mode: "treno", hours: 11 }, { mode: "aereo", hours: 1.5 }], 2400);
  const garda = card("Garda", [{ mode: "auto", hours: 4.5 }, { mode: "treno", hours: 5.5 }], 1200);

  it("drops destinations no allowed mode reaches within the time limit", () => {
    const r = applyPrefs([rome, garda], { modes: ["treno"], maxHours: 8 });
    expect(r.kept.map((c) => c.name)).toEqual(["Garda"]);
    expect(r.dropped).toBe(1);
  });

  it("puts the preferred mode first", () => {
    const r = applyPrefs([rome], { modes: ["aereo"] });
    expect(r.kept[0].travel[0].mode).toBe("aereo");
  });

  it("does not cap the drive for a car adventure", () => {
    expect(applyPrefs([rome], { modes: ["auto_soste"], maxHours: 5 }).kept).toHaveLength(1);
  });

  it("respects the budget cap", () => {
    expect(applyPrefs([rome, garda], { modes: [], maxBudget: 1500 }).kept.map((c) => c.name)).toEqual(["Garda"]);
  });
});
