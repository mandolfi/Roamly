import { describe, expect, it } from "vitest";
import { buildContext, isChildFree, leaveCost } from "./context";
import { adult, child, household } from "./fixtures";

describe("leaveCost (Bavaria)", () => {
  const ctx = buildContext(household(), [2026, 2027]);
  const a = adult();
  it.each([
    ["2027-03-20", "2027-03-29", 4],
    ["2027-03-20", "2027-04-04", 8],
    ["2027-03-26", "2027-04-04", 4],
    ["2027-02-06", "2027-02-14", 5],
    ["2027-08-21", "2027-08-29", 5],
    ["2027-10-30", "2027-11-01", 0],
    ["2027-10-30", "2027-11-07", 4],
    ["2026-03-28", "2026-04-06", 4],
    ["2026-03-28", "2026-04-12", 8],
    ["2026-06-04", "2026-06-07", 1],
  ])("%s..%s = %d", (from, to, n) => {
    expect(leaveCost(a, { from, to }, ctx)).toBe(n);
  });
  it("part-time Mon–Thu pays no Friday", () => {
    expect(leaveCost(adult({ workDays: [1, 2, 3, 4] }), { from: "2027-02-06", to: "2027-02-14" }, ctx)).toBe(4);
  });
  it("company closure costs nothing", () => {
    const b = adult({ companyClosures: [{ from: "2027-08-23", to: "2027-08-27" }] });
    expect(leaveCost(b, { from: "2027-08-21", to: "2027-08-29" }, ctx)).toBe(0);
  });
});

describe("isChildFree", () => {
  const ctx = buildContext(household(), [2027]);
  it("school day vs holiday vs weekend", () => {
    expect(isChildFree(child(), "2027-03-23", ctx)).toBe(true);
    expect(isChildFree(child(), "2027-03-16", ctx)).toBe(false);
    expect(isChildFree(child(), "2027-03-13", ctx)).toBe(true);
    expect(isChildFree(child(), "2027-05-06", ctx)).toBe(true);
  });
  it("Kita child uses only manual closures", () => {
    const k = child({ attends: "kita", manualClosures: [{ from: "2027-08-09", to: "2027-08-27" }] });
    expect(isChildFree(k, "2027-08-02", ctx)).toBe(false);
    expect(isChildFree(k, "2027-08-10", ctx)).toBe(true);
  });
  it("manual open day overrides dataset", () => {
    expect(isChildFree(child({ manualOpenDays: ["2027-11-17"] }), "2027-11-17", ctx)).toBe(false);
  });
});
