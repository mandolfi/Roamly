import { describe, expect, it } from "vitest";
import { estimateTripEmissions } from "./emissions";

describe("trip emissions estimator", () => {
  it("compares rail and flight using published indicative factors", () => {
    const estimate = estimateTripEmissions([
      { id:"rail", fromStopId:"a", toStopId:"b", mode:"rail", distanceKm:500, travellers:2 },
      { id:"flight", fromStopId:"a", toStopId:"b", mode:"flight", distanceKm:500, travellers:2 },
    ]);
    expect(estimate.totalKgCo2e).toBe(185);
    expect(estimate.perTravellerKgCo2e).toBe(92.5);
  });
  it("divides car emissions by vehicle occupancy", () => {
    const estimate = estimateTripEmissions([
      { id:"car", fromStopId:"a", toStopId:"b", mode:"car", distanceKm:100, travellers:4, vehicleOccupancy:4, fuelType:"petrol" },
    ]);
    expect(estimate.totalKgCo2e).toBe(18);
  });
  it("does not invent emissions for an unsplit mixed leg", () => {
    const estimate = estimateTripEmissions([
      { id:"mixed", fromStopId:"a", toStopId:"b", mode:"mixed", distanceKm:500, travellers:2 },
    ]);
    expect(estimate.totalKgCo2e).toBe(0);
    expect(estimate.legs[0].note).toContain("must be split");
  });
});
