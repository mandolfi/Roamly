import { describe, expect, it } from "vitest";
import { buildDayPlans, dayPlansTotal } from "./day-plan";
import { buildTripPdfLines, generateTripPdf } from "./pdf";
import type { TripPlan } from "./types";

const tour: TripPlan = {
  id: "t1", title: "Riviera tour", kind: "tour",
  startDate: "2027-07-18", endDate: "2027-07-20",
  travellers: [{ id: "a1", displayName: "Anna", ageBand: "adult" }, { id: "a2", displayName: "Ben", ageBand: "adult" }],
  stops: [
    { id: "s1", name: "Verona", countryCode: "IT", arrivalDate: "2027-07-18", departureDate: "2027-07-19" },
    { id: "s2", name: "Genoa", countryCode: "IT", arrivalDate: "2027-07-19", departureDate: "2027-07-20" },
  ],
  transportLegs: [{ id: "l1", fromStopId: "s1", toStopId: "s2", mode: "car", distanceKm: 280, travellers: 2 }],
  accommodations: [{ id: "h1", stopId: "s1", name: "Hotel Verona", checkIn: "2027-07-18", checkOut: "2027-07-19", estimatedTotalEur: 140, bookingStatus: "shortlisted" }],
  activities: [{ id: "ac1", stopId: "s2", date: "2027-07-19", title: "Aquarium", category: "family", estimatedCostEur: 50 }],
  days: [], budgetEur: 900, currency: "EUR",
};

describe("day plans (tour spreadsheet model)", () => {
  it("computes fuel from km x consumption x price and warns on missing hotel", () => {
    const plans = buildDayPlans(tour);
    const drive = plans.find((d) => d.date === "2027-07-19")!;
    expect(drive.km).toBe(280);
    expect(drive.costs.fuel).toBeCloseTo(280 * 0.07 * 1.8, 5);
    expect(drive.sleepStop).toBe("Genoa");
    expect(drive.warnings).toContain("no-hotel");
    expect(dayPlansTotal(plans)).toBeGreaterThan(0);
  });
});

describe("trip PDF", () => {
  it("generates a valid PDF containing stops and budget", () => {
    const bytes = generateTripPdf(tour, [{ label: "Hotel Verona", status: "booked", priceEur: 140 }]);
    const text = new TextDecoder().decode(bytes);
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("%%EOF");
    expect(text).toContain("Verona");
    expect(text).toContain("Genoa");
    expect(text).toContain("EUR 900");
    expect(text).toContain("to confirm");
  });
  it("easy trips get the short version", () => {
    const lines = buildTripPdfLines({ ...tour, kind: "easy" });
    expect(lines.join("\n")).toContain("Easy trip");
    expect(lines.join("\n")).not.toContain("DAY BY DAY");
  });
});
