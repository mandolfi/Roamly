import "server-only";
import { can, hasPass, type AccessInput, type Feature } from "@/domain/billing";
import type { Store } from "./store";

export async function accessInput(store: Store, householdId: string, year: number, tripId?: string): Promise<AccessInput> {
  const [purchases, searchesUsed] = await Promise.all([store.listPurchases(householdId), store.searchesUsed(householdId, year)]);
  return { year, tripId, purchases, searchesUsed };
}

export async function check(store: Store, householdId: string, feature: Feature, year: number, tripId?: string) {
  const input = await accessInput(store, householdId, year, tripId);
  return { ...can(feature, input), pass: hasPass(input), searchesUsed: input.searchesUsed };
}
