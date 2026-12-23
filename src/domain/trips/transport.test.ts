import { describe, expect, it } from "vitest";
import { DEFAULT_BUDGET_RULES } from "../household/types";
import { countryCode, transportScenarios } from "./transport";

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
