import { describe, expect, it } from "vitest";
import { buildContext } from "../household/context";
import { household } from "../household/fixtures";
import type { Trip } from "../trips/types";
import { yearSummary } from "./summary";

const trip = (o: Partial<Trip>): Trip => ({
  id: "t", householdId: "h1", year: 2027, from: "2027-03-20", to: "2027-03-29", title: "T", type: "citta", status: "scelto",
  travellers: [], stops: [], bases: [], pois: [], days: [], bookings: [], decisions: [], openQuestions: [],
  budget: { transport: 800, useCar: false, km: 0, lodging: true }, createdAt: "", updatedAt: "", ...o,
});

describe("yearSummary", () => {
  const h = household();
  const ctx = buildContext(h, [2026, 2027, 2028]);
  it("sums leave, days and budget; ignores ideas", () => {
    const s = yearSummary(h, 2027, [
      trip({ id: "1" }),
      trip({ id: "2", from: "2027-08-21", to: "2027-08-29", budget: { transport: 800, useCar: true, km: 1500, lodging: true } }),
      trip({ id: "3", status: "idea", from: "2027-10-30", to: "2027-11-07" }),
    ], ctx);
    expect(s.adults.map((a) => a.used)).toEqual([9, 9]);
    expect(s.travelDays).toBe(19);
    expect(s.schoolDaysMissed).toBe(0);
    expect(s.planned).toBe(Math.round(800 + 1800 + 2000 + 4717.5));
  });
  it("Christmas leave counts in the year the day falls in", () => {
    const s = yearSummary(h, 2027, [trip({ from: "2027-12-24", to: "2028-01-09", year: 2027 })], ctx);
    const s28 = yearSummary(h, 2028, [trip({ from: "2027-12-24", to: "2028-01-09", year: 2027 })], ctx);
    expect(s.adults[0].used).toBe(6); // Fri 24 + Mon–Fri 27–31 Dec
    expect(s28.adults[0].used).toBe(4); // 3–7 Jan minus Epiphany
  });
});
