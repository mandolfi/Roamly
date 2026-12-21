import { describe, expect, it } from "vitest";
import type { Opportunity } from "../planner/types";
import { DESTINATION_CATALOG, findAlternatives, getDestination, recommendDestinations } from "./catalog";

const opportunity: Opportunity = {
  id: "test", title: "Summer break", startDate: "2027-07-10", endDate: "2027-07-16",
  calendarDays: 7, leaveByAdult: { a: 5 }, schoolDaysClosed: 5, estimatedCostEur: 1800,
  costConfidence: "rough", includedAdultIds: ["a"], includedChildIds: ["c"], eventIds: [], explanation: [],
};

describe("discovery catalog", () => {
  it("has at least 36 fully described destinations across the markets", () => {
    expect(DESTINATION_CATALOG.length).toBeGreaterThanOrEqual(36);
    for (const place of DESTINATION_CATALOG) {
      expect(place.crowdLevel).toBeGreaterThanOrEqual(1);
      expect(place.crowdLevel).toBeLessThanOrEqual(5);
      expect(place.costLevel).toBeGreaterThanOrEqual(1);
      expect(place.costLevel).toBeLessThanOrEqual(5);
      expect(place.familyScore).toBeGreaterThanOrEqual(0);
      expect(place.familyScore).toBeLessThanOrEqual(10);
      expect(place.styles.length).toBeGreaterThan(0);
      expect(place.seasons.length).toBeGreaterThan(0);
      expect(place.transport.length).toBeGreaterThan(0);
      expect(place.accommodation.length).toBeGreaterThan(0);
      expect(place.pace.length).toBeGreaterThan(0);
      expect(place.summary.length).toBeGreaterThan(10);
    }
    expect(new Set(DESTINATION_CATALOG.map((p) => p.countryCode)))
      .toEqual(new Set(["DE", "IT", "AT", "CH", "NL"]));
  });

  it("finds less crowded alternatives to popular places", () => {
    const tuscany = getDestination("Tuscany");
    const alternatives = findAlternatives("Tuscany", null, 5);
    expect(alternatives.length).toBeGreaterThan(0);
    expect(alternatives.map((a) => a.name)).toContain("Umbria");
    for (const alternative of alternatives) {
      expect(alternative.crowdLevel ?? 5).toBeLessThan(tuscany?.crowdLevel ?? 5);
    }
    expect(alternatives[0].reasons?.join(" ")).toContain("less crowded");
    const amsterdam = findAlternatives("Amsterdam & Utrecht", null, 5);
    expect(amsterdam.map((a) => a.name)).toContain("Veluwe");
    expect(findAlternatives("Atlantis")).toEqual([]);
  });

  it("penalises avoided destinations and rewards wishlist/climate/driving fit", () => {
    const avoided = recommendDestinations(opportunity, { avoid_destinations: ["Tuscany"] }, 60);
    const plain = recommendDestinations(opportunity, {}, 60);
    expect(avoided.findIndex((x) => x.name === "Tuscany"))
      .toBeGreaterThan(plain.findIndex((x) => x.name === "Tuscany"));
    expect(avoided.find((x) => x.name === "Tuscany")?.reasons).toContain("on your avoid list — shown last");

    const shortDrive = recommendDestinations(opportunity, { max_driving_hours: 3 }, 60);
    const bavarian = shortDrive.findIndex((x) => x.name === "Bavarian lakes");
    const sicily = shortDrive.findIndex((x) => x.name === "Sicily east coast");
    expect(bavarian).toBeLessThan(sicily);
    expect(shortDrive[sicily].reasons?.join(" ")).toContain("beyond your 3h limit");

    const warm = recommendDestinations(opportunity, { climate: "warm" }, 60);
    expect(warm.find((x) => x.name === "Sicily east coast")?.reasons?.join(" "))
      .toContain("Mediterranean");
  });

  it("keeps the original recommendation contract (score + reasons + fields)", () => {
    const [first] = recommendDestinations(opportunity, { wishlist_destinations: ["Tuscany"] }, 3);
    expect(first.name).toBe("Tuscany");
    expect(first.score).toBeGreaterThan(0);
    expect(first.reasons).toContain("on your travel wishlist");
    expect(first.crowdLevel).toBe(4);
    expect(first.alternativeTo).toEqual([]);
  });
});
