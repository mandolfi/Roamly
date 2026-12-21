export type Feature = "destinationSearch" | "tripPlanning" | "lodging" | "pdf" | "kidsPdf";

export type Purchase = {
  id: string;
  householdId: string;
  kind: "year" | "trip";
  year?: number;
  tripId?: string;
  amount: number;
  createdAt: string;
  simulated: boolean;
};

export const PRICES = { year: 39, trip: 12 } as const;
export const FREE_SEARCHES = 3;
export const TWEAKS_PER_SEARCH = 10;

export type AccessInput = { year: number; tripId?: string; purchases: Purchase[]; searchesUsed: number };
export type Access = { ok: true } | { ok: false; reason: "quota" | "paywall" };

export function hasPass(input: AccessInput): boolean {
  return input.purchases.some(
    (p) => (p.kind === "year" && p.year === input.year) || (p.kind === "trip" && !!input.tripId && p.tripId === input.tripId),
  );
}

/** Server-side gate for paid features. */
export function can(feature: Feature, input: AccessInput): Access {
  if (hasPass(input)) return { ok: true };
  if (feature === "destinationSearch") {
    return input.searchesUsed < FREE_SEARCHES ? { ok: true } : { ok: false, reason: "quota" };
  }
  return { ok: false, reason: "paywall" };
}
