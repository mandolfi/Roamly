import "server-only";
import type { Household } from "@/domain/household/types";
import type { Trip } from "@/domain/trips/types";
import { notifications } from "@/domain/trips/notifications";

export function pendingNotices(household: Household, trips: Trip[]) {
  const dismissed = new Set(household.dismissed ?? []);
  return notifications(trips, new Date().toISOString().slice(0, 10)).filter((n) => !dismissed.has(n.id));
}
