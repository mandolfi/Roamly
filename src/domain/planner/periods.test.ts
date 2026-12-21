import { describe, expect, it } from "vitest";
import { buildContext } from "../household/context";
import { child, household } from "../household/fixtures";
import { findPeriods } from "./periods";
import { buildVariants, shiftVariant } from "./variants";

const h = household();
const ctx = buildContext(h, [2026, 2027, 2028]);
const periods = findPeriods(h, 2027, ctx);
const byName = (n: string) => periods.find((p) => p.name === n)!;

describe("findPeriods Bavaria 2027", () => {
  it("finds the school periods with weekends attached", () => {
    expect(byName("Pasqua")).toMatchObject({ kind: "school", from: "2027-03-20", to: "2027-04-04" });
    expect(byName("Carnevale")).toMatchObject({ from: "2027-02-06", to: "2027-02-14" });
    expect(byName("Estate")).toMatchObject({ from: "2027-07-31", to: "2027-09-13" });
  });
  it("Christmas 2027 crosses into 2028 and appears in both years", () => {
    const x = periods.filter((p) => p.name === "Natale").map((p) => p.from);
    expect(x).toContain("2027-12-24");
    const p2028 = findPeriods(h, 2028, ctx).find((p) => p.from === "2027-12-24");
    expect(p2028).toBeDefined();
  });
  it("finds a 3-day bridge for a Monday holiday outside school periods", () => {
    // 4 Oct is not a German holiday; Labour Day 2027 is Saturday; 3 Oct 2027 is Sunday.
    // 2026: Whit Monday 25 May → Sat 23 – Mon 25.
    const p = findPeriods(h, 2026, ctx).find((x) => x.from === "2026-05-23");
    expect(p).toMatchObject({ kind: "bridge", to: "2026-05-25" });
  });
  it("no 4-day Ascension bridge when school is open on Friday (2026)", () => {
    const p = findPeriods(h, 2026, ctx).find((x) => x.from <= "2026-05-14" && x.to >= "2026-05-14");
    expect(p).toBeUndefined();
  });
  it("periods are sorted and never overlap", () => {
    for (let i = 1; i < periods.length; i++) expect(periods[i].from > periods[i - 1].to).toBe(true);
  });
});

describe("buildVariants", () => {
  const v = (n: string) => buildVariants(byName(n), h, ctx);
  it("Pasqua: 1st week, 2nd week, both", () => {
    expect(v("Pasqua").map((x) => [x.from, x.to, x.days, x.leave.a1])).toEqual([
      ["2027-03-20", "2027-03-29", 10, 4],
      ["2027-03-26", "2027-04-04", 10, 4],
      ["2027-03-20", "2027-04-04", 16, 8],
    ]);
  });
  it("short period: one variant", () => {
    expect(v("Carnevale").map((x) => [x.from, x.to, x.leave.a1])).toEqual([["2027-02-06", "2027-02-14", 5]]);
  });
  it("summer: 1/2/3 weeks from the first Saturday after 15 August", () => {
    expect(v("Estate").map((x) => [x.from, x.to, x.leave.a1])).toEqual([
      ["2027-08-21", "2027-08-29", 5],
      ["2027-08-21", "2027-09-05", 10],
      ["2027-08-21", "2027-09-12", 15],
    ]);
  });
  it("never more than 3, never school days missed, one best", () => {
    for (const p of periods) {
      const vs = buildVariants(p, h, ctx);
      expect(vs.length).toBeGreaterThan(0);
      expect(vs.length).toBeLessThanOrEqual(3);
      for (const x of vs) expect(x.schoolDaysMissed, `${p.name} ${x.from}`).toBe(0);
      if (vs.length > 1) expect(vs.filter((x) => x.best).length).toBe(1);
    }
  });
  it("shiftVariant moves by a week inside the period", () => {
    const first = v("Estate")[0];
    expect(shiftVariant(first, -1, byName("Estate"), h, ctx)).toMatchObject({ from: "2027-08-14", to: "2027-08-22" });
    expect(shiftVariant(first, 3, byName("Estate"), h, ctx)).toBeNull();
  });
});

describe("children configurations", () => {
  it("Kita child who can skip does not block periods", () => {
    const h2 = household({ children: [child(), child({ id: "k", attends: "kita", canSkip: true })] });
    expect(findPeriods(h2, 2027, buildContext(h2, [2026, 2027, 2028])).some((p) => p.name === "Pasqua")).toBe(true);
  });
  it("Kita child who cannot skip blocks school periods without Kita closure", () => {
    const h2 = household({ children: [child({ id: "k", attends: "kita", canSkip: false })] });
    const p = findPeriods(h2, 2027, buildContext(h2, [2026, 2027, 2028]));
    expect(p.some((x) => x.kind === "school")).toBe(false);
  });
  it("missing school data: no throw, bridges only", () => {
    const h2 = household({ regionCode: "DE-BE" });
    const p = findPeriods(h2, 2030, buildContext(h2, [2029, 2030, 2031]));
    expect(p.every((x) => x.kind !== "school")).toBe(true);
  });
  it("manual periods are included", () => {
    const h2 = household({ manualPeriods: [{ id: "m1", name: "Weekend al lago", from: "2027-06-12", to: "2027-06-13" }] });
    expect(findPeriods(h2, 2027, buildContext(h2, [2026, 2027, 2028])).find((p) => p.kind === "manual")).toMatchObject({ from: "2027-06-12" });
  });
});
