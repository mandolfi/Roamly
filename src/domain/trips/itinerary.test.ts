import { describe, expect, it } from "vitest";
import { buildDailyItinerary } from "./itinerary";
import type { TripPlan } from "./types";

const trip = (overrides: Partial<TripPlan> = {}): TripPlan => ({
  id: "trip", title: "Test", startDate: "2027-08-14", endDate: "2027-08-18", travellers: [],
  stops: [
    { id: "a", name: "Stockholm", countryCode: "SE", arrivalDate: "2027-08-14", departureDate: "2027-08-16" },
    { id: "b", name: "Linköping", countryCode: "SE", arrivalDate: "2027-08-16", departureDate: "2027-08-18" },
  ], transportLegs: [], accommodations: [], activities: [], days: [], budgetEur: 0, currency: "EUR", ...overrides,
});

describe("buildDailyItinerary", () => {
  it("creates every calendar day and assigns each date to its overnight stop", () => {
    const rows = buildDailyItinerary(trip());
    expect(rows.map(row => row.date)).toEqual(["2027-08-14", "2027-08-15", "2027-08-16", "2027-08-17", "2027-08-18"]);
    expect(rows.map(row => row.stopId)).toEqual(["a", "a", "b", "b", "b"]);
  });
  it("keeps per-day notes and follows activities by date", () => {
    const rows = buildDailyItinerary(trip({
      days: [{ date: "2027-08-15", stopId: "a", activityIds: [], notes: "Slow morning" }],
      activities: [{ id: "x", stopId: "a", date: "2027-08-15", title: "Museum", category: "museum", estimatedCostEur: 12 }],
    }));
    expect(rows[1].notes).toBe("Slow morning");
    expect(rows[1].activityIds).toEqual(["x"]);
  });
  it("returns no rows for invalid or reversed trip dates", () => {
    expect(buildDailyItinerary(trip({ startDate: "2027-02-30" }))).toEqual([]);
    expect(buildDailyItinerary(trip({ startDate: "2027-08-20" }))).toEqual([]);
  });
});
