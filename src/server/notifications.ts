import "server-only";
import type { Household } from "@/domain/household/types";
import { notifications } from "@/domain/trips/notifications";
import type { Store } from "./store";

export async function pendingNotices(store: Store, household: Household) {
  const dismissed = new Set(household.dismissed ?? []);
  return notifications(await store.listTrips(household.id), new Date().toISOString().slice(0, 10)).filter((n) => !dismissed.has(n.id));
}
