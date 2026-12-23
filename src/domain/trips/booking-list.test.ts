import { describe, expect, it } from "vitest";
import { bookingList, withLodging } from "./booking-list";
import type { Base, Booking, Lodging, Trip } from "./types";

const c = { t: (k: string, v?: Record<string, unknown>) => k.replace(/\{(\w+)\}/g, (_, n) => String(v?.[n])), range: (a: string, b: string) => `${a}/${b}`, today: "2027-01-01", rules: {} as never };
const lodge = (id: string, price: number): Lodging => ({ id, name: `L${id}`, kind: "hotel", url: "", priceFrom: price });
const base: Base = { id: "b1", place: { name: "Rome", lat: 0, lng: 0 }, from: "2027-05-01", to: "2027-05-04", lodgings: [lodge("1", 100), lodge("2", 200)] };
const trip = { from: "2027-05-01", to: "2027-05-04", bases: [base], pois: [], events: [], bookings: [] } as unknown as Trip;
let n = 0;
const id = () => `x${n++}`;

describe("booking list", () => {
  it("has one row per item with dates and price", () => {
    const rows = bookingList(trip, undefined, { lodging: { b1: "1" }, extras: [] }, c, id);
    expect(rows.map((r) => r.kind)).toEqual(["alloggio", "assicurazione"]);
    expect(rows[0]).toMatchObject({ on: "2027-05-01", until: "2027-05-04", seenPrice: 300, baseId: "b1" });
    // Accepting again adds nothing.
    expect(bookingList({ ...trip, bookings: rows }, undefined, { lodging: { b1: "1" }, extras: [] }, c, id)).toHaveLength(2);
  });
  it("changes the open row with the lodging, but leaves a booked one alone", () => {
    const first = withLodging([], base, base.lodgings[0], c, id);
    const changed = withLodging(first, base, base.lodgings[1], c, id);
    expect(changed).toHaveLength(1);
    expect(changed[0]).toMatchObject({ id: first[0].id, seenPrice: 600 });
    const booked: Booking[] = [{ ...first[0], status: "prenotato" }];
    expect(withLodging(booked, base, base.lodgings[1], c, id).map((r) => r.status)).toEqual(["prenotato", "da_prenotare"]);
  });
});
