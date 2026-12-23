import { describe, expect, it } from "vitest";
import { DEFAULT_BUDGET_RULES } from "../household/types";
import { bookingWindow, countryCode, nightTrain, transportScenarios } from "./transport";

const munich = { lat: 48.137, lng: 11.575, name: "München" };
const rome = { lat: 41.903, lng: 12.496, name: "Roma" };
const party = { adults: 2, childAges: [7, 10] };

describe("transportScenarios", () => {
  const s = transportScenarios({ home: munich, dest: rome, homeCountry: "DE", destCountry: "Italia", from: "2027-03-20", to: "2027-03-29", party, rules: DEFAULT_BUDGET_RULES });
  const by = (m: string) => s.find((x) => x.mode === m)!;

  it("makes the plane fastest and the car adventure longest in days", () => {
    expect(by("aereo").hours).toBeLessThan(by("treno").hours);
    expect(by("aereo").hours).toBeLessThan(by("auto").hours);
    expect(by("auto_soste").extraDays).toBeGreaterThan(0);
  });

  it("charges Austrian vignette and Brenner toll for Germany to Italy by car", () => {
    expect(by("auto").lines.map((l) => l.label)).toEqual(expect.arrayContaining(["Vignette Austria", "Brenner toll (both ways)"]));
  });

  it("lets children under 15 ride the train free", () => {
    expect(by("treno").lines[0].label).toContain("2 paying");
  });

  it("prefers the agent's travel times", () => {
    const t = transportScenarios({ home: munich, dest: rome, homeCountry: "DE", destCountry: "Italia", from: "2027-03-20", to: "2027-03-29", party, rules: DEFAULT_BUDGET_RULES, agent: [{ mode: "treno", hours: 9.5 }] });
    expect(t.find((x) => x.mode === "treno")!.hours).toBe(9.5);
  });

  it("does not suggest flying a short distance", () => {
    const garda = { lat: 45.6, lng: 10.63, name: "Garda" };
    const t = transportScenarios({ home: munich, dest: garda, homeCountry: "DE", destCountry: "Italy", from: "2027-05-01", to: "2027-05-05", party, rules: DEFAULT_BUDGET_RULES });
    expect(t.find((x) => x.mode === "aereo")!.sensible).toBe(false);
  });
});

describe("countryCode", () => {
  it("reads Italian, English and German names", () => {
    expect([countryCode("Italia"), countryCode("Spain"), countryCode("Österreich"), countryCode("xx")]).toEqual(["IT", "ES", "AT", "XX"]);
  });
});

describe("car adventure, night trains, booking windows", () => {
  const base = { home: munich, dest: rome, homeCountry: "DE", destCountry: "Italia", from: "2027-03-20", to: "2027-03-29", party, rules: DEFAULT_BUDGET_RULES };
  it("counts nights from the planned stops, and halves them when driving straight home", () => {
    const stops = [{ lat: 45.44, lng: 10.99, name: "Verona" }, { lat: 43.77, lng: 11.25, name: "Firenze" }];
    const both = transportScenarios({ ...base, stops }).find((s) => s.mode === "auto_soste")!;
    const out = transportScenarios({ ...base, stops, returnDirect: true }).find((s) => s.mode === "auto_soste")!;
    expect(both.extraDays).toBe(4);
    expect(out.extraDays).toBe(2);
    expect(out.cost).toBeLessThan(both.cost);
  });
  it("offers the night train Munich to Rome, not Munich to Strasbourg", () => {
    expect(transportScenarios(base).some((s) => s.mode === "notte")).toBe(true);
    expect(nightTrain(munich, { lat: 48.57, lng: 7.75, name: "Strasbourg" })).toBeNull();
  });
  it("says when train tickets go on sale", () => {
    expect(bookingWindow("treno", "2027-03-20", "2026-12-23")).toMatchObject({ opens: "2026-09-21", open: true });
    expect(bookingWindow("notte", "2027-08-01", "2026-12-23")?.open).toBe(false);
    expect(bookingWindow("auto", "2027-08-01", "2026-12-23")).toBeNull();
  });
});
