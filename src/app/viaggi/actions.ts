"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { STATUS_ORDER, type Trip } from "@/domain/trips/types";
import { TripPatchZ, type TripPatch } from "@/domain/trips/schema";
import { agentEnabled } from "@/server/agent/core";
import { kidsMission, suggestLodging, suggestPois, suggestStops } from "@/server/agent/tasks";
import { check } from "@/server/billing";
import { geocode } from "@/server/geo/geocode";
import { requireHousehold } from "@/server/session";

async function load(id: string) {
  const s = await requireHousehold();
  const trip = await s.store.getTrip(s.household.id, id);
  if (!trip) throw new Error("Viaggio non trovato");
  return { ...s, trip };
}

async function persist(store: Awaited<ReturnType<typeof load>>["store"], t: Trip) {
  t.updatedAt = new Date().toISOString();
  await store.saveTrip(t);
  revalidatePath(`/viaggi/${t.id}`);
  revalidatePath(`/anno/${t.year}`);
  revalidatePath("/viaggi");
}

export async function saveTripAction(id: string, patch: TripPatch): Promise<{ ok: boolean; error?: string; trip?: Trip }> {
  const parsed = TripPatchZ.safeParse(patch);
  if (!parsed.success) return { ok: false, error: "Dati non validi: " + parsed.error.issues[0]?.message };
  const { store, trip } = await load(id);
  const next = { ...trip, ...parsed.data } as Trip;
  await persist(store, next);
  return { ok: true, trip: next };
}

export async function deleteTripAction(id: string) {
  const { store, household, trip } = await load(id);
  await store.deleteTrip(household.id, id);
  revalidatePath(`/anno/${trip.year}`);
  redirect("/viaggi");
}

export async function geocodeAction(q: string, near?: string): Promise<{ name: string; country?: string; lat: number; lng: number } | null> {
  const { household } = await requireHousehold();
  const query = q.trim().slice(0, 120);
  if (!query) return null;
  return (await geocode(near ? `${query}, ${near}` : query, household.locale)) ?? (near ? await geocode(query, household.locale) : null);
}

type AgentKind = "stops" | "pois" | "lodging" | "mission";
export type AgentResult = { ok: true; trip: Trip } | { ok: false; error: "paywall" | "disabled" | "agent" | "status"; message?: string };

export async function agentAction(id: string, kind: AgentKind, baseId?: string): Promise<AgentResult> {
  const { store, household, trip } = await load(id);
  if (!agentEnabled()) return { ok: false, error: "disabled" };
  const access = await check(store, household.id, kind === "mission" ? "kidsPdf" : kind === "lodging" ? "lodging" : "tripPlanning", trip.year, trip.id);
  if (!access.ok) return { ok: false, error: "paywall" };
  try {
    if (kind === "stops") {
      if (!trip.destination) return { ok: false, error: "agent", message: "Prima scegli la meta." };
      const out = await suggestStops(household, trip);
      const names = new Set(trip.stops.map((s) => s.name));
      trip.stops = [...trip.stops, ...out.stops.filter((s) => !names.has(s.name)).map((s) => ({ name: s.name, lat: s.lat, lng: s.lng }))];
      trip.openQuestions = [...trip.openQuestions, ...out.stops.map((s) => `Tappa a ${s.name}? ${s.why}`)].slice(0, 50);
    } else if (kind === "pois") {
      const base = trip.bases.find((b) => b.id === baseId);
      const place = base?.place ?? trip.destination;
      if (!place) return { ok: false, error: "agent", message: "Prima scegli la meta." };
      const out = await suggestPois(household, trip, place);
      const names = new Set(trip.pois.map((p) => p.name));
      trip.pois = [...trip.pois, ...out.filter((p) => !names.has(p.name)).map((p) => ({ ...p, id: randomUUID().slice(0, 8) }))];
    } else if (kind === "lodging") {
      const base = trip.bases.find((b) => b.id === baseId);
      if (!base) return { ok: false, error: "agent", message: "Base non trovata." };
      const out = await suggestLodging(household, trip, { name: base.place.name, country: base.place.country, from: base.from, to: base.to });
      const have = new Set(base.lodgings.map((l) => l.name.toLowerCase()));
      base.lodgings = [...base.lodgings, ...out.filter((l) => !have.has(l.name.toLowerCase())).map((l) => ({ ...l, id: randomUUID().slice(0, 8) }))].slice(0, 20);
    } else {
      if (STATUS_ORDER.indexOf(trip.status) < STATUS_ORDER.indexOf("pianificato")) return { ok: false, error: "status" };
      trip.kidsMission = await kidsMission(household, trip);
    }
  } catch (e) {
    console.error("agentAction", kind, e);
    return { ok: false, error: "agent", message: "L'agente non ha risposto. Riprova tra poco." };
  }
  await persist(store, trip);
  return { ok: true, trip };
}
