import { describe, expect, it } from "vitest";
import { canCreateDetailedTrip } from "./entitlements";

describe("canCreateDetailedTrip", () => {
  it("first detailed trip is free", () => {
    const decision = canCreateDetailedTrip({ existingDetailedTrips: 0, paidEntitlements: 0 });
    expect(decision.allowed).toBe(true);
    expect(decision.reason).toBe("free");
    expect(decision.remainingFree).toBe(1);
  });

  it("second trip requires the EUR 10 payment when nothing was paid", () => {
    const decision = canCreateDetailedTrip({ existingDetailedTrips: 1, paidEntitlements: 0 });
    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("payment_required");
    expect(decision.priceEur).toBe(10);
    expect(decision.priceCents).toBe(1000);
    expect(decision.currency).toBe("EUR");
  });

  it("a paid entitlement unlocks exactly one additional trip", () => {
    expect(canCreateDetailedTrip({ existingDetailedTrips: 1, paidEntitlements: 1 }).reason).toBe("paid");
    expect(canCreateDetailedTrip({ existingDetailedTrips: 2, paidEntitlements: 1 }).allowed).toBe(false);
    expect(canCreateDetailedTrip({ existingDetailedTrips: 2, paidEntitlements: 2 }).allowed).toBe(true);
  });

  it("clamps invalid counts instead of granting free trips", () => {
    expect(canCreateDetailedTrip({ existingDetailedTrips: -5, paidEntitlements: Number.NaN }).reason).toBe("free");
    expect(canCreateDetailedTrip({ existingDetailedTrips: 3, paidEntitlements: -1 }).allowed).toBe(false);
  });
});
