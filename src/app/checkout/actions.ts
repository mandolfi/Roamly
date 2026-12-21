"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { PRICES, type Purchase } from "@/domain/billing";
import { requireHousehold } from "@/server/session";

/** Simulated payment: records the purchase so the server-side gates unlock. Swap for Stripe later. */
export async function buyAction(form: FormData) {
  const { household, store } = await requireHousehold("/prezzi");
  const kind = String(form.get("kind"));
  const now = new Date().toISOString();
  let p: Purchase;
  if (kind === "year") {
    const year = Number(form.get("year"));
    if (!Number.isInteger(year) || year < 2025 || year > 2035) throw new Error("Anno non valido");
    p = { id: randomUUID(), householdId: household.id, kind: "year", year, amount: PRICES.year, createdAt: now, simulated: true };
  } else if (kind === "trip") {
    const tripId = String(form.get("tripId"));
    const trip = await store.getTrip(household.id, tripId);
    if (!trip) throw new Error("Viaggio non valido");
    p = { id: randomUUID(), householdId: household.id, kind: "trip", tripId, year: trip.year, amount: PRICES.trip, createdAt: now, simulated: true };
  } else throw new Error("Acquisto non valido");
  await store.addPurchase(p);
  revalidatePath("/", "layout");
  redirect(p.kind === "trip" ? `/viaggi/${p.tripId}?pagato=1` : `/account?pagato=1`);
}
