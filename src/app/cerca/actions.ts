"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { TWEAKS_PER_SEARCH } from "@/domain/billing";
import { estimateVariantBudget } from "@/domain/budget";
import { diffDays } from "@/domain/calendar/dates";
import { TWEAKS, type DestinationCard, type TweakId } from "@/domain/search";
import { newTrip } from "@/domain/trips/factory";
import { photoForType } from "@/lib/photos";
import { agentEnabled } from "@/server/agent/core";
import { searchDestinations } from "@/server/agent/tasks";
import { check } from "@/server/billing";
import { requireHousehold } from "@/server/session";

export type SearchResult = { ok: true } | { ok: false; error: "quota" | "turns" | "disabled" | "chosen" | "agent"; message?: string };

const PASS_TURNS = 30;

export async function runSearchAction(id: string, input: { tweak?: TweakId; text?: string }): Promise<SearchResult> {
  const { household, store } = await requireHousehold();
  const s = await store.getSearch(household.id, id);
  if (!s) return { ok: false, error: "agent", message: "Ricerca non trovata" };
  if (s.chosenId) return { ok: false, error: "chosen" };
  if (!agentEnabled()) return { ok: false, error: "disabled" };

  const first = s.cards.length === 0 && s.discarded.length === 0;
  const access = await check(store, household.id, "destinationSearch", s.year);
  if (first && !access.ok) return { ok: false, error: "quota" };
  if (!first && s.turns >= (access.pass ? PASS_TURNS : TWEAKS_PER_SEARCH)) return { ok: false, error: "turns" };

  const tweak = input.tweak && TWEAKS.some((t) => t.id === input.tweak) ? input.tweak : undefined;
  const text = input.text?.trim().slice(0, 500) || undefined;
  const days = diffDays(s.variant.from, s.variant.to) + 1;

  let out;
  try {
    out = await searchDestinations({
      household, year: s.year, from: s.variant.from, to: s.variant.to, days, tripType: s.tripType,
      previous: s.cards, discarded: s.discarded, messages: s.messages, tweak, text,
    });
  } catch (e) {
    // A failed run never consumes quota.
    console.error("searchDestinations", e);
    return { ok: false, error: "agent", message: "L'agente non ha risposto. Riprova tra poco: la ricerca non è stata conteggiata." };
  }

  const visited = household.visited.map((v) => v.toLowerCase());
  const photo = photoForType(s.tripType);
  const cards: DestinationCard[] = out.destinations.map((d) => {
    const car = d.travel.find((t) => t.mode === "auto");
    const useCar = !!car && (car.hours <= 9 || s.tripType === "roadtrip" || s.tripType === "campeggio");
    const km = useCar ? Math.round((car?.km ?? 0) * 2) : 0;
    const transport = useCar ? 0 : Math.round(d.transportCost);
    const budget = estimateVariantBudget(household.budgetRules, { days, transport, useCar, km, lodging: true }).total;
    return {
      id: randomUUID().slice(0, 8), name: d.name, country: d.country, lat: d.lat, lng: d.lng, why: d.why,
      travel: d.travel.map((t) => ({ mode: t.mode, hours: t.hours, km: t.km || undefined })),
      budget, budgetInput: { transport, useCar, km }, visited: visited.some((v) => d.name.toLowerCase().includes(v)),
      photoUrl: photo.url, photoCredit: photo.credit, sources: d.sources.filter((u) => /^https?:\/\//.test(u)).slice(0, 4),
    };
  });

  const now = new Date().toISOString();
  const label = tweak ? TWEAKS.find((t) => t.id === tweak)!.label : text;
  s.discarded = [...s.discarded, ...s.cards];
  s.cards = cards;
  s.messages = [...s.messages, ...(label ? [{ role: "user" as const, text: label, at: now }] : []), { role: "agent" as const, text: out.reply, at: now }];
  if (first) await store.incrementSearches(household.id, s.year);
  else s.turns += 1;
  s.updatedAt = now;
  await store.saveSearch(s);
  revalidatePath(`/cerca/${id}`);
  return { ok: true };
}

export async function chooseCardAction(id: string, cardId: string) {
  const { household, store } = await requireHousehold();
  const s = await store.getSearch(household.id, id);
  if (!s) throw new Error("Ricerca non trovata");
  if (s.tripId) redirect(`/viaggi/${s.tripId}`);
  const card = [...s.cards, ...s.discarded].find((c) => c.id === cardId);
  if (!card) throw new Error("Meta non trovata");
  const now = new Date().toISOString();
  const trip = newTrip({ id: randomUUID(), householdId: household.id, year: s.year, periodId: s.periodId, from: s.variant.from, to: s.variant.to, title: card.name, type: s.tripType, now });
  trip.destination = { name: card.name, country: card.country, lat: card.lat, lng: card.lng };
  trip.budget = { ...card.budgetInput, lodging: true };
  trip.photoUrl = card.photoUrl;
  trip.photoCredit = card.photoCredit;
  trip.decisions = [`Meta scelta con l'agente: ${card.name}`];
  await store.saveTrip(trip);
  s.chosenId = card.id;
  s.tripId = trip.id;
  s.updatedAt = now;
  await store.saveSearch(s);
  revalidatePath(`/anno/${s.year}`);
  redirect(`/viaggi/${trip.id}`);
}
