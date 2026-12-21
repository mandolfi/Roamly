/**
 * Detailed-trip entitlement policy (PRD): the annual planner and the first
 * detailed trip are free; each additional detailed trip costs EUR 10,
 * paid per trip with no mandatory subscription.
 */

export const DETAILED_TRIP_PRICE_EUR = 10;
export const DETAILED_TRIP_PRICE_CENTS = 1000;
export const FREE_DETAILED_TRIPS = 1;

export interface EntitlementInput {
  /** Detailed trips the household has already created. */
  existingDetailedTrips: number;
  /** Paid, not-yet-consumed EUR 10 entitlements. */
  paidEntitlements: number;
  /** Override for tests / future plans. Defaults to 1. */
  freeDetailedTrips?: number;
}

export interface EntitlementDecision {
  allowed: boolean;
  reason: "free" | "paid" | "payment_required";
  /** Price to pay for the next trip when payment is required (EUR). */
  priceEur: number;
  priceCents: number;
  currency: "EUR";
  remainingFree: number;
  remainingPaid: number;
}

function nonNegativeInt(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.floor(value);
}

export function canCreateDetailedTrip(input: EntitlementInput): EntitlementDecision {
  const existing = nonNegativeInt(input.existingDetailedTrips);
  const paid = nonNegativeInt(input.paidEntitlements);
  const free = input.freeDetailedTrips === undefined ? FREE_DETAILED_TRIPS : nonNegativeInt(input.freeDetailedTrips);

  const remainingFree = Math.max(0, free - existing);
  const consumedPaid = Math.max(0, existing - free);
  const remainingPaid = Math.max(0, paid - consumedPaid);

  const base = {
    priceEur: DETAILED_TRIP_PRICE_EUR,
    priceCents: DETAILED_TRIP_PRICE_CENTS,
    currency: "EUR" as const,
    remainingFree,
    remainingPaid,
  };

  if (remainingFree > 0) return { ...base, allowed: true, reason: "free" };
  if (remainingPaid > 0) return { ...base, allowed: true, reason: "paid" };
  return { ...base, allowed: false, reason: "payment_required" };
}
