import { describe, expect, it } from "vitest";
import { cleanConfirmation, confirmationWarnings } from "./confirmation";
import type { Booking, Trip } from "./types";

const raw = { provider: "Rail", number: " AB1 ", from: "2027-05-01", to: "2027-04-01", names: ["A", ""], people: 0, place: "Rome", price: 0, currency: "eur", cancelBy: "soon" };
const trip = { from: "2027-05-01", to: "2027-05-05", destination: { name: "Rome" }, bases: [], stops: [] } as unknown as Trip;
const booking: Booking = { id: "b", kind: "treno", title: "Train", status: "da_prenotare", seenPrice: 100 };

describe("confirmation", () => {
  it("drops what is not usable", () => {
    expect(cleanConfirmation(raw)).toMatchObject({ number: "AB1", from: "2027-05-01", to: undefined, names: ["A"], people: undefined, price: undefined, currency: "EUR", cancelBy: undefined });
  });
  it("warns on wrong date, place, people and price", () => {
    const c = cleanConfirmation({ ...raw, from: "2027-06-01", to: "", place: "Paris", people: 2, price: 150 });
    expect(confirmationWarnings(c, booking, trip, { people: 4, home: "Munich" }).map((w) => w.kind)).toEqual(["date", "place", "people", "price"]);
    expect(confirmationWarnings(cleanConfirmation(raw), booking, trip, { people: 4, home: "Munich" })).toEqual([]);
  });
});
