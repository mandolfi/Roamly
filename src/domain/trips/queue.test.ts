import { describe, expect, it } from "vitest";
import { bookingQueue } from "./queue";
import type { Booking, Trip } from "./types";

const b = (id: string, kind: Booking["kind"], p: Partial<Booking> = {}): Booking => ({ id, kind, title: id, status: "da_prenotare", ...p });
const trip = (bookings: Booking[]) => ({ bookings }) as Trip;

describe("booking queue", () => {
  const all = [b("ins", "assicurazione"), b("hotel", "alloggio"), b("flight", "volo")];
  it("goes transport, lodging, insurance", () => {
    expect(bookingQueue(trip(all), "2027-01-01").current?.id).toBe("flight");
  });
  it("counts the booked ones and sends skipped items to the end", () => {
    const q = bookingQueue(trip([all[0], { ...all[1], status: "prenotato" }, { ...all[2], skipped: 1 }]), "2027-01-01");
    expect([q.current?.id, q.done, q.total]).toEqual(["ins", 1, 3]);
  });
  it("postpones what is not on sale yet or was put off", () => {
    const q = bookingQueue(trip([b("flight", "volo", { bookFrom: "2027-02-01" }), b("hotel", "alloggio", { later: "2027-01-08" }), all[0]]), "2027-01-01");
    expect(q.current?.id).toBe("ins");
    expect(q.waiting.map((w) => [w.booking.id, w.until])).toEqual([["hotel", "2027-01-08"], ["flight", "2027-02-01"]]);
  });
});
