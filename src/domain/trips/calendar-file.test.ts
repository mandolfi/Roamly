import { describe, expect, it } from "vitest";
import { googleCalendarUrl, ics } from "./calendar-file";
import { bookingDates, cancelDate } from "./reminders";
import type { Booking, Trip } from "./types";

const trip = {
  from: "2027-05-15", to: "2027-05-19",
  bases: [{ id: "b", place: { name: "Madrid", lat: 40, lng: -3 }, from: "2027-05-16", to: "2027-05-19", lodgings: [{ id: "l", name: "H", kind: "hotel", url: "", chosen: true, freeCancellationUntil: "2027-05-01" }] }],
} as unknown as Trip;
const booking = (p: Partial<Booking>): Booking => ({ id: "x", kind: "altro", title: "T", status: "prenotato", ...p });

describe("booking dates", () => {
  it("takes the lodging's base, the departure for a flight, nothing for undated tickets", () => {
    expect(bookingDates(booking({ kind: "alloggio", title: "Lodging Madrid" }), trip)).toEqual({ from: "2027-05-16", to: "2027-05-19" });
    expect(bookingDates(booking({ kind: "volo" }), trip)).toEqual({ from: "2027-05-15", to: "2027-05-15" });
    expect(bookingDates(booking({ kind: "biglietti" }), trip)).toBeNull();
    expect(bookingDates(booking({ kind: "biglietti", on: "2027-05-17" }), trip)).toEqual({ from: "2027-05-17", to: "2027-05-17" });
  });
  it("cancellation: the booking's own date wins over the chosen lodging's", () => {
    expect(cancelDate(booking({ kind: "alloggio", title: "Lodging Madrid" }), trip)).toBe("2027-05-01");
    expect(cancelDate(booking({ kind: "alloggio", title: "Lodging Madrid", cancelBy: "2027-04-20" }), trip)).toBe("2027-04-20");
    expect(cancelDate(booking({ kind: "volo" }), trip)).toBeNull();
  });
});

describe("appointments", () => {
  const a = { uid: "u", title: "Cancel: Hotel, Madrid; free", from: "2027-05-01", to: "2027-05-01", alertDaysBefore: 2 };
  it("writes an all-day event with escaped text and an alert", () => {
    const out = ics(a, new Date("2027-01-01T10:00:00Z"));
    expect(out).toContain("DTSTART;VALUE=DATE:20270501\r\nDTEND;VALUE=DATE:20270502");
    expect(out).toContain("SUMMARY:Cancel: Hotel\\, Madrid\\; free");
    expect(out).toContain("TRIGGER:-P1DT15H");
    expect(out).toContain("DTSTAMP:20270101T100000Z");
  });
  it("prefills Google Calendar", () => {
    expect(googleCalendarUrl(a)).toContain("dates=20270501%2F20270502");
  });
});
