import { describe, expect, it } from "vitest";
import { TripPatchZ } from "./schema";

describe("TripPatchZ", () => {
  it("accepts a booking with a cancellation date", () => {
    const r = TripPatchZ.safeParse({ bookings: [{ id: "b1", kind: "alloggio", title: "Hotel", status: "da_prenotare", cancelBy: "2027-05-01" }] });
    expect(r.success).toBe(true);
  });
  it("rejects javascript: links and unknown fields are dropped", () => {
    expect(TripPatchZ.safeParse({ bookings: [{ id: "b1", kind: "altro", title: "x", status: "prenotato", url: "javascript:alert(1)" }] }).success).toBe(false);
    const r = TripPatchZ.parse({ title: "Ok", householdId: "other" } as Record<string, unknown>);
    expect("householdId" in r).toBe(false);
  });
});
