import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { estimateVariantBudget } from "@/domain/budget";
import { addDays, diffDays, eachDay } from "@/domain/calendar/dates";
import { buildContext } from "@/domain/household/context";
import type { Household } from "@/domain/household/types";
import { findPeriods } from "@/domain/planner/periods";
import { boardFor, type DestinationCard, type DestinationSearch } from "@/domain/search";
import { transportPatch } from "@/domain/trips/choose-transport";
import { rewriteDays } from "@/domain/trips/day-plan";
import { fitBases, scenariosFor, validEvents } from "@/domain/trips/plan";
import { LodgingZ, PoiZ } from "@/domain/trips/schema";
import type { Trip } from "@/domain/trips/types";
import { bindT } from "@/i18n/core";
import { photoForPlace } from "@/lib/photos";
import { scenarioContext } from "@/server/scenario";
import type { Store } from "@/server/store";

/**
 * What the family's own Claude can read and write. It searches and decides; Roamly stores,
 * with the same rules as the app: nothing the family filled in or booked is replaced.
 */

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("YYYY-MM-DD");
const coord = { lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) };
const short = (n = 200) => z.string().max(n);
const link = z.string().max(1000).regex(/^https?:\/\//);
const tripId = z.string().describe("Trip id from list_trips");

const PlanZ = z.object({
  tripId,
  transportMode: z.enum(["aereo", "treno", "notte", "auto", "auto_soste"]).optional().describe("plane, train, night train, car, car with stops"),
  bases: z.array(z.object({ name: short(), country: short().optional(), ...coord, from: date, to: date })).max(12).optional()
    .describe("Where to sleep, consecutive dates covering the trip. Real cities, not a whole country. Ignored if the trip already has bases."),
  days: z.array(z.object({ date, stops: z.array(short()).max(20), note: short(1000).optional() })).max(62).optional()
    .describe("Day by day. Keep arrival and departure days light. Days the family edited are kept."),
  places: z.array(PoiZ.omit({ id: true, day: true })).max(40).optional()
    .describe("Things to see. Use the same names as in days, so they show on their day. category: museo, attivita, natura, ristorante, intrattenimento, altro."),
  events: z.array(z.object({ name: short(), place: short(80).optional(), date, url: link, note: short(600).optional() })).max(30).optional()
    .describe("Only events whose date you saw on a web page, with that page as url."),
  lodgings: z.array(LodgingZ.omit({ id: true, chosen: true, seenAt: true }).extend({ base: short().describe("Name of the base it belongs to") })).max(20).optional()
    .describe("Proposals to sleep. priceTotal is for the whole stay; leave out a price you did not see. kind: hotel, appartamento, insolito, campeggio."),
});

const IdeaZ = z.object({
  year: z.number().int().min(2025).max(2035),
  periodId: z.string().describe("Period id from get_family"),
  name: short(80).describe("Destination"),
  country: short(80),
  ...coord,
  why: short(300).describe("Why it suits this family in these dates"),
});

export const TOOLS = [
  { name: "get_family", description: "The family (people, ages, home, budget rules, places already visited, travel preferences) and the school-holiday periods of a year with their ids.", schema: z.object({ year: z.number().int().min(2025).max(2035) }) },
  { name: "list_trips", description: "All trips: id, title, dates, status, destination.", schema: z.object({}) },
  { name: "get_trip", description: "Everything about one trip. Read it before save_plan.", schema: z.object({ tripId }) },
  { name: "save_idea", description: "Save a destination idea for a holiday period. The family chooses it in the app, which creates the trip.", schema: IdeaZ },
  { name: "save_plan", description: "Write the plan of a trip: transport, bases, days, things to see, events, lodging proposals. Every part is optional.", schema: PlanZ },
] as const;

type Result = { content: Array<{ type: "text"; text: string }>; isError?: boolean };
const reply = (x: unknown, isError = false): Result => ({ content: [{ type: "text", text: typeof x === "string" ? x : JSON.stringify(x) }], isError: isError || undefined });
const id = () => randomUUID().slice(0, 8);

const periodsOf = (h: Household, year: number) => findPeriods(h, year, buildContext(h, [year - 1, year, year + 1]));

export async function callTool(store: Store, householdId: string, name: string, args: unknown): Promise<Result> {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) return reply(`Unknown tool: ${name}`, true);
  const parsed = tool.schema.safeParse(args ?? {});
  if (!parsed.success) return reply(`Invalid arguments: ${z.prettifyError(parsed.error)}`, true);
  const h = await store.getHousehold(householdId);
  if (!h) return reply("Family not found.", true);

  if (name === "get_family") {
    const { year } = parsed.data as { year: number };
    return reply({
      homeCity: h.homeCity, region: h.regionCode, adults: h.adults.length, childrenAges: h.children.map((c) => year - c.birthYear),
      budgetRules: h.budgetRules, annualBudget: h.annualBudget, visited: h.visited, travelPreferences: h.searchPrefs, language: h.locale ?? "en",
      periods: periodsOf(h, year).map((p) => ({ id: p.id, name: p.name, from: p.from, to: p.to })),
    });
  }
  if (name === "list_trips") {
    return reply((await store.listTrips(householdId)).map((t) => ({ id: t.id, title: t.title, from: t.from, to: t.to, status: t.status, destination: t.destination?.name })));
  }
  if (name === "save_idea") return saveIdea(store, h, parsed.data as z.infer<typeof IdeaZ>);

  const a = parsed.data as z.infer<typeof PlanZ>;
  const trip = await store.getTrip(householdId, a.tripId);
  if (!trip) return reply("Trip not found: use list_trips.", true);
  if (name === "get_trip") return reply({ ...trip, householdId: undefined, language: h.locale ?? "en" });
  return savePlan(store, h, trip, a);
}

async function saveIdea(store: Store, h: Household, a: z.infer<typeof IdeaZ>) {
  const period = periodsOf(h, a.year).find((p) => p.id === a.periodId);
  if (!period) return reply("Period not found: use the ids from get_family.", true);
  const now = new Date().toISOString();
  const board: DestinationSearch = boardFor(await store.listSearches(h.id, a.year), a.periodId) ?? {
    id: randomUUID(), householdId: h.id, year: a.year, periodId: a.periodId,
    variant: { from: period.from, to: period.to, label: period.name }, tripType: "citta",
    messages: [], cards: [], discarded: [], saved: [], turns: 0, createdAt: now, updatedAt: now,
  };
  board.saved ??= [];
  if (board.saved.some((c) => c.name.toLowerCase() === a.name.toLowerCase())) return reply("This idea is already saved.");
  const budgetInput = { transport: 0, useCar: false, km: 0 };
  const photo = photoForPlace({ lat: a.lat, lng: a.lng, country: a.country, type: board.tripType }, 800);
  const card: DestinationCard = {
    id: id(), name: a.name, country: a.country, lat: a.lat, lng: a.lng, why: a.why, travel: [], budgetInput, sources: [], photoUrl: photo.url, photoCredit: photo.credit,
    budget: estimateVariantBudget(h.budgetRules, { days: diffDays(board.variant.from, board.variant.to) + 1, lodging: true, ...budgetInput }).total,
    visited: h.visited.some((v) => a.name.toLowerCase().includes(v.toLowerCase())),
  };
  board.saved = [...board.saved, card];
  board.updatedAt = now;
  await store.saveSearch(board);
  return reply({ saved: true, note: `The family finds it in Our year ${a.year}, period ${period.name}.` });
}

async function savePlan(store: Store, h: Household, trip: Trip, a: z.infer<typeof PlanZ>) {
  const done: Record<string, number | string> = {};
  if (a.transportMode && a.transportMode !== trip.transportMode) {
    const ctx = scenarioContext(h, trip.year);
    const s = ctx && scenariosFor(trip, ctx).find((x) => x.mode === a.transportMode);
    if (s) Object.assign(trip, transportPatch(trip, s, { t: bindT(h.locale ?? "en"), rules: h.budgetRules, home: h.homeCity }));
    else trip.transportMode = a.transportMode;
    done.transport = a.transportMode;
  }
  if (a.bases?.length) {
    if (trip.bases.length) done.bases = "kept the existing ones";
    else {
      const fitted = fitBases(trip, a.bases.map((b) => ({ place: { name: b.name, country: b.country, lat: b.lat, lng: b.lng }, from: b.from, to: b.to })));
      if (!fitted.length) return reply(`Bases must have dates between ${trip.from} and ${trip.to}.`, true);
      trip.bases = fitted.map((b) => ({ ...b, id: id(), lodgings: [] }));
      done.bases = trip.bases.length;
    }
  }
  if (a.days?.length) {
    const inside = new Set(eachDay(trip.from, addDays(trip.to, 0)));
    const days = a.days.filter((d) => inside.has(d.date)).map((d) => ({ ...d, note: d.note ?? "" }));
    // Days the agent does not send stay as they are.
    const sent = new Set(days.map((d) => d.date));
    const keep = trip.days.map((d) => (sent.has(d.date) ? d : { ...d, edited: true }));
    const flags = new Map(trip.days.map((d) => [d.date, d.edited]));
    const next = rewriteDays({ ...trip, days: keep }, days);
    trip.days = next.days.map((d) => ({ ...d, edited: flags.get(d.date) }));
    trip.pois = next.pois;
    done.days = days.length;
  }
  if (a.places?.length) {
    const have = new Set(trip.pois.map((p) => p.name.toLowerCase()));
    const fresh = a.places.filter((p) => !have.has(p.name.toLowerCase()));
    trip.pois = [...trip.pois, ...fresh.map((p) => ({ ...p, url: p.url || undefined, id: id() }))].slice(0, 200);
    done.places = fresh.length;
  }
  if (a.events?.length) {
    const have = new Set((trip.events ?? []).map((e) => e.name.toLowerCase()));
    const fresh = validEvents(trip, a.events).filter((e) => !have.has(e.name.toLowerCase()));
    trip.events = [...(trip.events ?? []), ...fresh.map((e) => ({ ...e, id: id() }))].slice(0, 30);
    done.events = fresh.length;
    if (fresh.length < a.events.length) done.eventsSkipped = "already there, outside the dates, or while the family is in another city";
  }
  if (a.lodgings?.length) {
    let added = 0;
    const unknown: string[] = [];
    for (const { base, ...l } of a.lodgings) {
      const b = trip.bases.find((x) => x.place.name.toLowerCase() === base.toLowerCase());
      if (!b) { unknown.push(base); continue; }
      if (b.lodgings.length >= 30 || b.lodgings.some((x) => x.name.toLowerCase() === l.name.toLowerCase())) continue;
      b.lodgings.push({ ...l, id: id(), seenAt: new Date().toISOString().slice(0, 10) });
      added++;
    }
    done.lodgings = added;
    if (unknown.length) done.unknownBases = [...new Set(unknown)].join(", ");
  }
  if (trip.status === "idea" || trip.status === "scelto") trip.status = "in_pianificazione";
  trip.updatedAt = new Date().toISOString();
  await store.saveTrip(trip);
  return reply({ saved: done, note: "The family sees it after reloading the trip page." });
}
