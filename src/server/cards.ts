import "server-only";
import { randomUUID } from "node:crypto";
import { estimateVariantBudget } from "@/domain/budget";
import type { Household, TripType } from "@/domain/household/types";
import { allowedModes, type DestinationCard, type SearchPrefs } from "@/domain/search";
import { newTrip } from "@/domain/trips/factory";
import type { Trip } from "@/domain/trips/types";
import { photoForPlace } from "@/lib/photos";
import type { SearchOut } from "./agent/tasks";

/** A destination as the agent returned it, turned into a card with the family's own budget rule. */
export function toCard(household: Household, d: SearchOut["destinations"][number], type: TripType, days: number, prefs: SearchPrefs): DestinationCard {
  const photo = photoForPlace({ lat: d.lat, lng: d.lng, country: d.country, type }, 800);
  const car = d.travel.find((x) => x.mode === "auto");
  const modes = allowedModes(prefs);
  const carOnly = modes.size === 1 && modes.has("auto");
  const useCar = modes.has("auto") && !!car && (carOnly || prefs.modes.includes("auto_soste") || car.hours <= 9 || type === "roadtrip" || type === "campeggio");
  const km = useCar ? Math.round((car?.km ?? 0) * 2) : 0;
  const transport = useCar ? 0 : Math.round(d.transportCost);
  const budget = estimateVariantBudget(household.budgetRules, { days, transport, useCar, km, lodging: true }).total;
  const visited = household.visited.map((v) => v.toLowerCase());
  return {
    id: randomUUID().slice(0, 8), name: d.name, country: d.country, lat: d.lat, lng: d.lng, why: d.why,
    travel: d.travel.map((x) => ({ mode: x.mode, hours: x.hours, km: x.km || undefined })),
    budget, budgetInput: { transport, useCar, km }, visited: visited.some((v) => d.name.toLowerCase().includes(v)),
    photoUrl: photo.url, photoCredit: photo.credit, sources: d.sources.filter((u) => /^https?:\/\//.test(u)).slice(0, 4),
  };
}

/** The trip a chosen card becomes: dates, place and budget inputs fixed, nothing planned yet. */
export function tripFromCard(
  card: DestinationCard,
  p: { householdId: string; year: number; periodId: string; from: string; to: string; type: TripType; decision: string },
): Trip {
  const photo = photoForPlace({ lat: card.lat, lng: card.lng, country: card.country, type: p.type });
  const trip = newTrip({ id: randomUUID(), householdId: p.householdId, year: p.year, periodId: p.periodId, from: p.from, to: p.to, title: card.name, type: p.type, now: new Date().toISOString() });
  if (card.lat != null && card.lng != null) trip.destination = { name: card.name, country: card.country || undefined, lat: card.lat, lng: card.lng };
  trip.budget = { ...card.budgetInput, lodging: true };
  if (card.travel.length) trip.travel = card.travel;
  // The trip hero is wide: take the large version of the place photo, not the card's thumbnail.
  trip.photoUrl = photo.url;
  trip.photoCredit = photo.credit;
  trip.decisions = [p.decision];
  return trip;
}
