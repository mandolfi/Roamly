import { describe, expect, it } from "vitest";
import { fitBases, mergeDays, nextStep, pickScenario, validEvents } from "./plan";
import type { Scenario } from "./transport";
import type { Trip } from "./types";

const place = { name: "X", lat: 0, lng: 0 };
const trip = (p: Partial<Trip> = {}) => ({ from: "2027-05-01", to: "2027-05-05", bases: [], days: [], ...p }) as unknown as Trip;
const s = (mode: Scenario["mode"], cost: number, hours: number, sensible = true) => ({ mode, cost, hours, sensible, lines: [], notes: [], extraDays: 0 }) as Scenario;

describe("trip plan", () => {
  it("resumes at the first step not done, one lodging step per base", () => {
    const t = trip({ plan: { prefs: { pace: "normal", mode: "any", lodging: "any", mustSee: "" }, done: ["transport", "route", "sights", "events", "lodging:a"] }, bases: [{ id: "a" }, { id: "b" }] as Trip["bases"] });
    expect(nextStep(t)).toBe("lodging:b");
    expect(nextStep(trip())).toBeNull();
  });
  it("picks the asked mode, else cheap without being far slower", () => {
    const all = [s("aereo", 900, 4), s("treno", 300, 7), s("auto", 100, 12)];
    expect(pickScenario(all, "any")?.mode).toBe("treno");
    expect(pickScenario(all, "auto")?.mode).toBe("auto");
  });
  it("makes the agent's bases cover the trip", () => {
    const out = fitBases(trip(), [{ place, from: "2027-05-03", to: "2027-05-09" }, { place, from: "2027-04-28", to: "2027-05-02" }]);
    expect(out.map((b) => [b.from, b.to])).toEqual([["2027-05-01", "2027-05-02"], ["2027-05-02", "2027-05-05"]]);
  });
  it("never overwrites a day the family filled", () => {
    const t = trip({ days: [{ date: "2027-05-01", stops: ["Ours"], costs: {} }] });
    const out = mergeDays(t, [{ date: "2027-05-01", stops: ["Theirs"], note: "" }, { date: "2027-05-02", stops: ["Museum"], note: "n" }]);
    expect(out.map((d) => d.stops[0])).toEqual(["Ours", "Museum"]);
  });
  it("drops events without source or outside the dates", () => {
    const e = (date: string, url: string) => ({ name: "Fair", date, url });
    expect(validEvents(trip(), [e("2027-05-02", "https://x.example/a"), e("2027-06-02", "https://x.example/b"), e("2027-05-03", "")])).toHaveLength(1);
  });
});
