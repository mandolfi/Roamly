import { describe, expect, it } from "vitest";
import { DEFAULT_BUDGET_RULES } from "../household/types";
import { newTrip } from "./factory";
import { tripTotals } from "./totals";

const trip = () => newTrip({ id: "t", householdId: "h", year: 2027, from: "2027-08-21", to: "2027-08-29", title: "x", type: "citta", now: "" });

describe("tripTotals", () => {
  it("uses the planner rule when nothing is detailed", () => {
    const t = trip();
    const r = tripTotals(t, DEFAULT_BUDGET_RULES);
    expect(r.planned).toBe(8 * 200 + 9 * 200);
    expect(r.detailed).toBeNull();
  });
  it("sums booked real prices and open seen prices separately", () => {
    const t = trip();
    t.bookings = [
      { id: "1", kind: "alloggio", title: "A", status: "prenotato", seenPrice: 900, realPrice: 950 },
      { id: "2", kind: "biglietti", title: "B", status: "da_prenotare", seenPrice: 120 },
    ];
    const r = tripTotals(t, DEFAULT_BUDGET_RULES);
    expect(r.booked).toBe(950);
    expect(r.toBook).toBe(120);
  });
  it("detailed budget adds day costs, chosen lodging and transport", () => {
    const t = trip();
    t.budget.transport = 300;
    t.days = [{ date: "2027-08-21", stops: [], costs: { fuel: 80, food: 60 } }];
    t.bases = [{ id: "b", place: { name: "X", lat: 0, lng: 0 }, from: t.from, to: t.to, lodgings: [{ id: "l", name: "H", kind: "hotel", url: "", priceTotal: 1000, chosen: true }] }];
    expect(tripTotals(t, DEFAULT_BUDGET_RULES).detailed).toBe(1440);
  });
});
