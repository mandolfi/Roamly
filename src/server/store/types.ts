import type { Purchase } from "@/domain/billing";
import type { Household } from "@/domain/household/types";
import type { Trip } from "@/domain/trips/types";
import type { DestinationSearch } from "@/domain/search";

export type AppUser = { id: string; email: string; name: string };

/**
 * Persistence boundary. Every method that takes a householdId assumes the caller
 * already checked membership (see server/session.ts).
 */
export interface Store {
  readonly kind: "supabase" | "file";
  householdIdForUser(userId: string): Promise<string | null>;
  createHousehold(userId: string, h: Omit<Household, "id">): Promise<Household>;
  getHousehold(householdId: string): Promise<Household | null>;
  saveHousehold(h: Household): Promise<void>;
  members(householdId: string): Promise<Array<{ userId: string; role: string }>>;

  listTrips(householdId: string): Promise<Trip[]>;
  getTrip(householdId: string, id: string): Promise<Trip | null>;
  saveTrip(t: Trip): Promise<void>;
  deleteTrip(householdId: string, id: string): Promise<void>;

  listSearches(householdId: string, year: number): Promise<DestinationSearch[]>;
  getSearch(householdId: string, id: string): Promise<DestinationSearch | null>;
  saveSearch(s: DestinationSearch): Promise<void>;

  listPurchases(householdId: string): Promise<Purchase[]>;
  addPurchase(p: Purchase): Promise<void>;
  searchesUsed(householdId: string, year: number): Promise<number>;
  incrementSearches(householdId: string, year: number): Promise<void>;

  cacheGet<T>(key: string): Promise<T | null>;
  cacheSet(key: string, value: unknown): Promise<void>;
  /** Server-only records that do not expire (unlike the cache). */
  kvGet<T>(key: string): Promise<T | null>;
  kvSet(key: string, value: unknown): Promise<void>;

  /** Private files of a household (confirmation originals). Paths are "tripId/name". */
  putFile(householdId: string, path: string, data: Buffer, contentType: string): Promise<void>;
  getFile(householdId: string, path: string): Promise<Buffer | null>;
  /** Removes one trip's files, or all of the household's. */
  removeFiles(householdId: string, tripId?: string): Promise<void>;
  listFiles(householdId: string): Promise<string[]>;

  createInvite(householdId: string, userId: string, tokenHash: string, expiresAt: string): Promise<void>;
  acceptInvite(tokenHash: string, userId: string): Promise<string | null>;

  exportAll(householdId: string): Promise<unknown>;
  deleteUser(userId: string): Promise<void>;
}
