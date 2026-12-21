import { describe, expect, it } from "vitest";
import {
  EMISSIONS_METHODOLOGY,
  compareTransportModes,
  estimateTripEmissions,
} from "./emissions";

describe("trip emissions estimator", () => {
  it("compares rail and flight using published indicative factors", () => {
    const estimate = estimateTripEmissions([
      { id: "rail", fromStopId: "a", toStopId: "b", mode: "rail", distanceKm: 500, travellers: 2 },
      { id: "flight", fromStopId: "a", toStopId: "b", mode: "flight", distanceKm: 500, travellers: 2 },
    ]);
    expect(estimate.totalKgCo2e).toBe(185);
    expect(estimate.perTravellerKgCo2e).toBe(92.5);
    expect(estimate.methodologyVersion).toBe(EMISSIONS_METHODOLOGY.version);
    expect(estimate.uncertaintyPercent).toBeGreaterThan(0);
  });
  it("divides car emissions by vehicle occupancy", () => {
    const estimate = estimateTripEmissions([
      { id: "car", fromStopId: "a", toStopId: "b", mode: "car", distanceKm: 100, travellers: 4, vehicleOccupancy: 4, fuelType: "petrol" },
    ]);
    expect(estimate.totalKgCo2e).toBe(18);
  });
  it("does not invent emissions for an unsplit mixed leg", () => {
    const estimate = estimateTripEmissions([
      { id: "mixed", fromStopId: "a", toStopId: "b", mode: "mixed", distanceKm: 500, travellers: 2 },
    ]);
    expect(estimate.totalKgCo2e).toBe(0);
    expect(estimate.legs[0].note).toContain("must be split");
  });
  it("counts walking as explicitly zero", () => {
    const estimate = estimateTripEmissions([
      { id: "walk", fromStopId: "a", toStopId: "b", mode: "walk", distanceKm: 12, travellers: 2 },
    ]);
    expect(estimate.totalKgCo2e).toBe(0);
    expect(estimate.legs[0].factorKgPerPassengerKm).toBe(0);
  });
});

describe("transport mode comparison", () => {
  it("orders modes cleanest-first with savings vs flight and car", () => {
    const comparison = compareTransportModes(800, 2, 2);
    expect(comparison.map((c) => c.mode)).toEqual(
      ["walk", "bike", "rail", "car", "bus", "ferry", "flight"]);
    const rail = comparison.find((c) => c.mode === "rail");
    const flight = comparison.find((c) => c.mode === "flight");
    expect(rail?.kgCo2ePerPerson).toBe(28);
    expect(flight?.kgCo2ePerPerson).toBe(120);
    expect(rail?.savingVsFlightKgPerPerson).toBe(92);
    expect(rail?.savingVsFlightPercent).toBe(77);
    expect(rail?.totalKgCo2e).toBe(56);
    expect(comparison.every((c) => c.uncertaintyPercent === EMISSIONS_METHODOLOGY.uncertaintyPercent)).toBe(true);
  });
  it("car emissions per person fall as occupancy rises", () => {
    const solo = compareTransportModes(400, 1, 1).find((c) => c.mode === "car");
    const shared = compareTransportModes(400, 4, 4).find((c) => c.mode === "car");
    expect(solo?.kgCo2ePerPerson).toBe(72);
    expect(shared?.kgCo2ePerPerson).toBe(18);
    expect(shared?.savingVsFlightPercent).toBeGreaterThan(solo?.savingVsFlightPercent ?? 0);
  });
  it("exposes a versioned methodology with assumptions and uncertainty", () => {
    expect(EMISSIONS_METHODOLOGY.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(EMISSIONS_METHODOLOGY.source.length).toBeGreaterThan(20);
    expect(EMISSIONS_METHODOLOGY.assumptions.length).toBeGreaterThan(2);
    expect(EMISSIONS_METHODOLOGY.uncertainty).toContain("±");
  });
});
