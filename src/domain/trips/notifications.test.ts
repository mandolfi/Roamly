import { describe, expect, it } from "vitest";
import { notifications } from "./notifications";
import type { Booking, Trip } from "./types";

const b = (p: Partial<Booking>): Booking => ({ id: "b", kind: "treno", title: "Train", status: "da_prenotare", ...p });
const trip = (bookings: Booking[], from = "2027-05-20") => ({ id: "t", title: "Rome", from, to: "2027-05-25", bases: [], bookings }) as unknown as Trip;
const kinds = (t: Trip, today: string) => notifications([t], today).map((n) => n.id.split(":")[0]);

describe("notifications", () => {
  it("tickets on sale: from that day, only while not booked", () => {
    const t = trip([b({ bookFrom: "2027-01-10" })]);
    expect(kinds(t, "2027-01-09")).toEqual([]);
    expect(kinds(t, "2027-01-10")).toEqual(["sale"]);
    expect(kinds(trip([b({ bookFrom: "2027-01-10", status: "prenotato" })]), "2027-01-10")).toEqual([]);
  });
  it("free cancellation: 7 days before, then a new one 2 days before, gone after", () => {
    const t = trip([b({ status: "prenotato", cancelBy: "2027-04-10" })]);
    expect(kinds(t, "2027-04-02")).toEqual([]);
    expect(kinds(t, "2027-04-03")).toEqual(["cancel7"]);
    expect(kinds(t, "2027-04-08")).toEqual(["cancel2"]);
    expect(kinds(t, "2027-04-11")).toEqual([]);
  });
  it("trip within 14 days with open bookings; nothing for past trips", () => {
    expect(kinds(trip([b({})]), "2027-05-06")).toEqual(["start"]);
    expect(kinds(trip([b({})]), "2027-05-05")).toEqual([]);
    expect(kinds(trip([b({ bookFrom: "2027-01-01" })]), "2027-06-01")).toEqual([]);
  });
});
