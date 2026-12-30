"use server";
import { getT } from "@/i18n";
import { LOCALES, type Formats, type Locale, type T as TFn } from "@/i18n/core";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { STATUS_ORDER, type Trip } from "@/domain/trips/types";
import { TripPatchZ, type TripPatch } from "@/domain/trips/schema";
import { agentOn } from "@/server/agent/on";
import { areaDiagonalKm, inArea, MAX_AREA_KM, validArea, type Area } from "@/domain/trips/lodging";
import { BudgetError, metered, noAnswer } from "@/server/agent/meter";
import { kidsMission, suggestLodging, suggestPois, suggestStops } from "@/server/agent/tasks";
import { check } from "@/server/billing";
import { geocode } from "@/server/geo/geocode";
import { withStops } from "@/domain/trips/route";
import { requireHousehold } from "@/server/session";
import { rangeDays, type ISODate } from "@/domain/calendar/dates";
import { buildContext, leaveCost, schoolDaysMissed } from "@/domain/household/context";

async function load(id: string) {
  const s = await requireHousehold();
  const trip = await s.store.getTrip(s.household.id, id);
  if (!trip) throw new Error("Trip not found");
  return { ...s, trip };
}

async function persist(store: Awaited<ReturnType<typeof load>>["store"], t: Trip) {
  t.updatedAt = new Date().toISOString();
  await store.saveTrip(t);
  revalidatePath(`/trips/${t.id}`);
  revalidatePath(`/year/${t.year}`);
  revalidatePath("/trips");
}

export async function saveTripAction(id: string, patch: TripPatch): Promise<{ ok: boolean; error?: string; trip?: Trip }> {
  const parsed = TripPatchZ.safeParse(patch);
  if (!parsed.success) return { ok: false, error: (await getT()).t("Invalid data: {detail}", { detail: parsed.error.issues[0]?.message ?? "" }) };
  const { store, trip } = await load(id);
  const next = { ...trip, ...parsed.data } as Trip;
  if (next.plan && parsed.data.bases) {
    // Remember lodgings the family removed, so the agent does not bring them back.
    const kept = new Set(next.bases.flatMap((b) => b.lodgings.map((l) => l.name)));
    const gone = trip.bases.flatMap((b) => b.lodgings.map((l) => l.name)).filter((n) => !kept.has(n));
    if (gone.length) next.plan = { ...next.plan, seen: [...new Set([...(next.plan.seen ?? []), ...gone])].slice(-100) };
  }
  await persist(store, next);
  return { ok: true, trip: next };
}

/** Removes a trip with its saved confirmations; the page stays where it is. */
export async function removeTripAction(id: string) {
  const { store, household, trip } = await load(id);
  await store.removeFiles(household.id, id);
  await store.deleteTrip(household.id, id);
  revalidatePath(`/year/${trip.year}`);
  revalidatePath("/trips");
}

export async function geocodeAction(q: string, near?: string): Promise<{ name: string; country?: string; lat: number; lng: number } | null> {
  const { household } = await requireHousehold();
  const query = q.trim().slice(0, 120);
  if (!query) return null;
  return (await geocode(near ? `${query}, ${near}` : query, household.locale)) ?? (near ? await geocode(query, household.locale) : null);
}

type AgentKind = "stops" | "pois" | "lodging" | "mission";
export type AgentResult = { ok: true; trip: Trip } | { ok: false; error: "paywall" | "disabled" | "agent" | "status"; message?: string };

export async function agentAction(id: string, kind: AgentKind, baseId?: string, area?: Area, lang?: Locale): Promise<AgentResult> {
  const loaded = await load(id);
  const { store, household } = loaded;
  let { trip } = loaded;
  const { t } = await getT();
  if (!(await agentOn(store, household.id))) return { ok: false, error: "disabled" };
  const access = await check(store, household.id, kind === "mission" ? "kidsPdf" : kind === "lodging" ? "lodging" : "tripPlanning", trip.year, trip.id);
  if (!access.ok) return { ok: false, error: "paywall" };
  const run = <T,>(fn: () => Promise<T>) => metered({ store, householdId: household.id, task: kind, tripId: trip.id }, fn);
  try {
    if (kind === "stops") {
      if (!trip.destination) return { ok: false, error: "agent", message: t("Choose the destination first.") };
      const out = await run(() => suggestStops(household, trip));
      trip = withStops(trip, out);
      trip.openQuestions = [...trip.openQuestions, ...[...out.stops, ...out.back].map((s) => t("Stop in {place}? {why}", { place: s.name, why: s.why }))].slice(0, 50);
    } else if (kind === "pois") {
      const base = trip.bases.find((b) => b.id === baseId);
      const place = base?.place ?? trip.destination;
      if (!place) return { ok: false, error: "agent", message: t("Choose the destination first.") };
      const out = await run(() => suggestPois(household, trip, place));
      const names = new Set(trip.pois.map((p) => p.name));
      trip.pois = [...trip.pois, ...out.filter((p) => !names.has(p.name)).map((p) => ({ ...p, id: randomUUID().slice(0, 8) }))];
    } else if (kind === "lodging") {
      const base = trip.bases.find((b) => b.id === baseId);
      if (!base) return { ok: false, error: "agent", message: t("Base not found.") };
      const box = area && validArea(area) ? area : undefined;
      if (area && (!box || areaDiagonalKm(box) > MAX_AREA_KM)) return { ok: false, error: "agent", message: t("Zoom in on the map: the area is too large to search.") };
      const have = new Set(base.lodgings.map((l) => l.name.toLowerCase()));
      const out = await run(() => suggestLodging(household, trip, { name: base.place.name, country: base.place.country, from: base.from, to: base.to, lat: base.place.lat, lng: base.place.lng }, box ? { area: box, exclude: [...have] } : undefined));
      // In an area search, only proposals really inside the box count: the agent's coordinates are checked.
      const fresh = out.filter((l) => !have.has(l.name.toLowerCase()) && (!box || inArea(l, box)));
      if (box && !fresh.length) return { ok: false, error: "agent", message: t("Nothing new found inside this area. Try moving the map or zooming out a little.") };
      if (!box && !fresh.length) return { ok: false, error: "agent", message: t("No hotel could be checked on the map near {place}. Try another area, or enter one yourself.", { place: base.place.name }) };
      base.lodgings = [...base.lodgings, ...fresh.map((l) => ({ ...l, id: randomUUID().slice(0, 8) }))].slice(0, 30);
    } else {
      if (STATUS_ORDER.indexOf(trip.status) < STATUS_ORDER.indexOf("pianificato")) return { ok: false, error: "status" };
      trip.kidsMission = await run(() => kidsMission(household, trip, lang && LOCALES.includes(lang) ? lang : household.locale));
    }
  } catch (e) {
    console.error("agentAction", kind, e);
    if (e instanceof BudgetError) return { ok: false, error: "agent", message: t(e.message) };
    return { ok: false, error: "agent", message: t(noAnswer(e)) };
  }
  await persist(store, trip);
  return { ok: true, trip };
}

export type DatesImpact = {
  nights: number;
  leave: Array<{ name: string; days: number }>;
  schoolDaysMissed: number;
  /** Things the family should know before moving the trip. */
  warnings: string[];
};

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

function datesImpact(h: Awaited<ReturnType<typeof load>>["household"], t: Trip, from: ISODate, to: ISODate, tr: TFn, f: Formats): DatesImpact {
  const y = Number(from.slice(0, 4));
  const ctx = buildContext(h, [y - 1, y, y + 1]);
  const r = { from, to };
  const warnings: string[] = [];
  for (const b of t.bases) {
    const booked = b.lodgings.find((l) => l.chosen);
    if (booked && (b.from < from || b.to > to)) warnings.push(tr("{name} ({place}) is set for {dates}: check the booking.", { name: booked.name, place: b.place.name, dates: f.range(b.from, b.to) }));
  }
  for (const b of t.bookings) {
    if (b.status === "prenotato" && b.kind !== "alloggio") warnings.push(tr("“{title}” is already booked: check whether it still fits the new dates.", { title: b.title }));
  }
  const dropped = t.days.filter((d) => d.date < from || d.date > to).length;
  if (dropped) warnings.push(tr("{n} planned day(s) fall outside the new dates and will be removed.", { n: dropped }));
  return {
    nights: rangeDays(r) - 1,
    leave: h.adults.map((a) => ({ name: a.name, days: leaveCost(a, r, ctx) })),
    schoolDaysMissed: schoolDaysMissed(h, r, ctx),
    warnings,
  };
}

/** What moving the trip would cost (leave, school) and break (bookings, planned days). Changes nothing. */
export async function previewTripDatesAction(id: string, from: ISODate, to: ISODate): Promise<DatesImpact | { error: string }> {
  const { t, f } = await getT();
  if (!isDate(from) || !isDate(to) || from >= to) return { error: t("Pick at least one night.") };
  const { household, trip } = await load(id);
  if (from.slice(0, 4) !== String(trip.year) && to.slice(0, 4) !== String(trip.year)) return { error: t("Keep the trip in {year}.", { year: trip.year }) };
  return datesImpact(household, trip, from, to, t, f);
}

/** Moves the trip: days outside the new dates go, lodging periods follow when they spanned the whole trip. */
export async function changeTripDatesAction(id: string, from: ISODate, to: ISODate): Promise<{ ok: true; trip: Trip } | { ok: false; error: string }> {
  const { t } = await getT();
  if (!isDate(from) || !isDate(to) || from >= to) return { ok: false, error: t("Pick at least one night.") };
  const { store, trip } = await load(id);
  if (from.slice(0, 4) !== String(trip.year) && to.slice(0, 4) !== String(trip.year)) return { ok: false, error: t("Keep the trip in {year}.", { year: trip.year }) };
  const old = { from: trip.from, to: trip.to };
  const next: Trip = {
    ...trip, from, to,
    days: trip.days.filter((d) => d.date >= from && d.date <= to),
    bases: trip.bases.map((b) => {
      // A base that covered the whole trip keeps covering it; others are only clipped.
      if (b.from <= old.from && b.to >= old.to) return { ...b, from, to };
      return { ...b, from: b.from < from ? from : b.from, to: b.to > to ? to : b.to };
    }),
  };
  await persist(store, next);
  return { ok: true, trip: next };
}
