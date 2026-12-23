"use server";
import { getT } from "@/i18n";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { TWEAKS_PER_SEARCH } from "@/domain/billing";
import { estimateVariantBudget } from "@/domain/budget";
import { addDays, diffDays, type ISODate } from "@/domain/calendar/dates";
import { buildContext } from "@/domain/household/context";
import type { TripType } from "@/domain/household/types";
import { findPeriods } from "@/domain/planner/periods";
import { CUSTOM_OVERFLOW_DAYS } from "@/domain/planner/variants";
import { allowedModes, applyPrefs, boardFor, MAX_HOURS, TRAVEL_PREFS, TWEAKS, type DestinationCard, type DestinationSearch, type SearchPrefs, type TweakId } from "@/domain/search";
import { newTrip } from "@/domain/trips/factory";
import { photoForPlace } from "@/lib/photos";
import { agentEnabled } from "@/server/agent/core";
import { BudgetError, metered } from "@/server/agent/meter";
import { searchDestinations } from "@/server/agent/tasks";
import { check } from "@/server/billing";
import { geocode, roadKmEstimate } from "@/server/geo/geocode";
import { requireHousehold } from "@/server/session";

export type IdeaTarget = { year: number; periodId: string; from: ISODate; to: ISODate; label: string; type: TripType };
export type IdeasResult =
  | { ok: true; board: DestinationSearch; tripId?: string; dropped?: number }
  | { ok: false; error: "quota" | "turns" | "disabled" | "chosen" | "agent" | "invalid"; message?: string };

const TYPES: TripType[] = ["citta", "mare", "montagna", "roadtrip", "campeggio", "altro"];
const PASS_TURNS = 30;
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Loads the period and its idea board, creating the board when the family has none yet. */
async function load(t: IdeaTarget) {
  if (!isDate(t.from) || !isDate(t.to) || t.from > t.to || !TYPES.includes(t.type)) return null;
  const s = await requireHousehold();
  const ctx = buildContext(s.household, [t.year - 1, t.year, t.year + 1]);
  const period = findPeriods(s.household, t.year, ctx).find((p) => p.id === t.periodId);
  if (!period || t.from < addDays(period.from, -CUSTOM_OVERFLOW_DAYS) || t.to > addDays(period.to, CUSTOM_OVERFLOW_DAYS)) return null;
  const now = new Date().toISOString();
  const board: DestinationSearch = boardFor(await s.store.listSearches(s.household.id, t.year), t.periodId) ?? {
    id: randomUUID(), householdId: s.household.id, year: t.year, periodId: t.periodId,
    variant: { from: t.from, to: t.to, label: `${period.name} · ${t.label}` }, tripType: t.type,
    messages: [], cards: [], discarded: [], saved: [], turns: 0, createdAt: now, updatedAt: now,
  };
  board.saved ??= [];
  // The trip may have been deleted from its page: the period is open again.
  if (board.tripId && !(await s.store.getTrip(s.household.id, board.tripId))) { board.tripId = undefined; board.chosenId = undefined; }
  return { ...s, period, board };
}

async function save(store: Awaited<ReturnType<typeof requireHousehold>>["store"], b: DestinationSearch) {
  b.updatedAt = new Date().toISOString();
  await store.saveSearch(b);
  revalidatePath(`/year/${b.year}`);
}

/** Only known values; anything else from the client is ignored. */
function cleanPrefs(p?: SearchPrefs): SearchPrefs | undefined {
  if (!p) return undefined;
  const maxBudget = Number.isFinite(p.maxBudget) && p.maxBudget! > 0 ? Math.round(Math.min(p.maxBudget!, 100_000)) : undefined;
  return {
    modes: (p.modes ?? []).filter((m) => TRAVEL_PREFS.includes(m)),
    maxHours: MAX_HOURS.find((h) => h === p.maxHours),
    maxBudget,
  };
}

/** Asks the agent for three destinations for the period (first run counts as one yearly search). */
export async function findIdeasAction(t: IdeaTarget, input: { tweak?: TweakId; text?: string; prefs?: SearchPrefs }): Promise<IdeasResult> {
  const l = await load(t);
  if (!l) return { ok: false, error: "invalid" };
  const { household, store, period, board: b } = l;
  if (b.chosenId) return { ok: false, error: "chosen" };
  if (!agentEnabled()) return { ok: false, error: "disabled" };

  const first = b.cards.length === 0 && b.discarded.length === 0;
  const access = await check(store, household.id, "destinationSearch", t.year);
  if (first && !access.ok) return { ok: false, error: "quota" };
  if (!first && b.turns >= (access.pass ? PASS_TURNS : TWEAKS_PER_SEARCH)) return { ok: false, error: "turns" };

  const tweak = input.tweak && TWEAKS.some((x) => x.id === input.tweak) ? input.tweak : undefined;
  const text = input.text?.trim().slice(0, 500) || undefined;
  const days = diffDays(t.from, t.to) + 1;
  b.variant = { from: t.from, to: t.to, label: `${period.name} · ${t.label}` };
  b.tripType = t.type;
  const prefs = cleanPrefs(input.prefs) ?? b.prefs ?? { modes: [] };
  b.prefs = prefs;
  // "No flights" also filters: the agent may still suggest a place reachable only by plane.
  const effective: SearchPrefs = tweak === "novolo"
    ? { ...prefs, modes: (prefs.modes.length ? prefs.modes : TRAVEL_PREFS).filter((m) => m !== "aereo") }
    : prefs;

  let out;
  try {
    out = await metered({ store, householdId: household.id, task: "destinations" }, () => searchDestinations({
      household, year: t.year, from: t.from, to: t.to, days, tripType: t.type,
      previous: b.cards, discarded: [...b.discarded, ...b.saved!], messages: b.messages, tweak, text, prefs: effective,
    }));
  } catch (e) {
    // A failed run never consumes quota.
    console.error("searchDestinations", e);
    if (e instanceof BudgetError) return { ok: false, error: "agent", message: (await getT()).t("The agent has reached this month’s limit for your family. It starts again next month.") };
    return { ok: false, error: "agent", message: (await getT()).t("The agent did not answer. Try again in a moment: this search was not counted.") };
  }

  const visited = household.visited.map((v) => v.toLowerCase());
  const all: DestinationCard[] = out.destinations.map((d) => {
    const photo = photoForPlace({ lat: d.lat, lng: d.lng, country: d.country, type: t.type }, 800);
    const car = d.travel.find((x) => x.mode === "auto");
    const modes = allowedModes(effective);
    const carOnly = modes.size === 1 && modes.has("auto");
    const useCar = modes.has("auto") && !!car && (carOnly || effective.modes.includes("auto_soste") || car.hours <= 9 || t.type === "roadtrip" || t.type === "campeggio");
    const km = useCar ? Math.round((car?.km ?? 0) * 2) : 0;
    const transport = useCar ? 0 : Math.round(d.transportCost);
    const budget = estimateVariantBudget(household.budgetRules, { days, transport, useCar, km, lodging: true }).total;
    return {
      id: randomUUID().slice(0, 8), name: d.name, country: d.country, lat: d.lat, lng: d.lng, why: d.why,
      travel: d.travel.map((x) => ({ mode: x.mode, hours: x.hours, km: x.km || undefined })),
      budget, budgetInput: { transport, useCar, km }, visited: visited.some((v) => d.name.toLowerCase().includes(v)),
      photoUrl: photo.url, photoCredit: photo.credit, sources: d.sources.filter((u) => /^https?:\/\//.test(u)).slice(0, 4),
    };
  });

  const { kept: cards, dropped } = applyPrefs(all, effective);
  const now = new Date().toISOString();
  const label = tweak ? TWEAKS.find((x) => x.id === tweak)!.label : text;
  b.discarded = [...b.discarded, ...b.cards.filter((c) => !b.saved!.some((s) => s.id === c.id))];
  b.cards = cards;
  b.messages = [...b.messages, ...(label ? [{ role: "user" as const, text: label, at: now }] : []), { role: "agent" as const, text: out.reply, at: now }];
  // Dropped proposals are never offered again.
  b.discarded = [...b.discarded, ...all.filter((c) => !cards.some((k) => k.id === c.id))];
  b.lastDropped = dropped;
  // A run where every proposal was over the limits is not counted: the family only has to relax them.
  if (cards.length > 0) {
    if (first) await store.incrementSearches(household.id, t.year);
    else b.turns += 1;
  }
  await save(store, b);
  if (input.prefs) {
    household.searchPrefs = prefs;
    await store.saveHousehold(household);
  }
  return { ok: true, board: b, dropped };
}

/** Keeps a proposal (current or earlier) as an idea for the period. */
export async function saveIdeaAction(t: IdeaTarget, cardId: string): Promise<IdeasResult> {
  const l = await load(t);
  if (!l) return { ok: false, error: "invalid" };
  const b = l.board;
  const card = [...b.cards, ...b.discarded].find((c) => c.id === cardId);
  if (card && !b.saved!.some((s) => s.id === cardId)) b.saved = [...b.saved!, card];
  await save(l.store, b);
  return { ok: true, board: b };
}

/** "Not for us": the proposal leaves the board and is never proposed again. */
export async function dismissIdeaAction(t: IdeaTarget, cardId: string): Promise<IdeasResult> {
  const l = await load(t);
  if (!l) return { ok: false, error: "invalid" };
  const b = l.board;
  const card = [...b.cards, ...b.saved!].find((c) => c.id === cardId);
  b.cards = b.cards.filter((c) => c.id !== cardId);
  b.saved = b.saved!.filter((c) => c.id !== cardId);
  if (card && !card.own && !b.discarded.some((c) => c.id === cardId)) b.discarded = [...b.discarded, card];
  await save(l.store, b);
  return { ok: true, board: b };
}

/** The family's own idea, located on the map when the place can be found. */
export async function addOwnIdeaAction(t: IdeaTarget, name: string, note: string): Promise<IdeasResult> {
  const l = await load(t);
  const clean = name.trim().slice(0, 80);
  if (!l || !clean) return { ok: false, error: "invalid" };
  const { household, board: b } = l;
  const geo = await geocode(clean);
  const days = diffDays(t.from, t.to) + 1;
  const home = household.homeLat != null && household.homeLng != null ? { lat: household.homeLat, lng: household.homeLng } : null;
  const km = geo && home ? Math.round(roadKmEstimate(home, geo) * 2) : 0;
  const budgetInput = { transport: 0, useCar: km > 0, km };
  const card: DestinationCard = {
    id: randomUUID().slice(0, 8), name: clean, country: geo?.country ?? "", lat: geo?.lat, lng: geo?.lng,
    why: note.trim().slice(0, 300), travel: [], budgetInput, own: true, sources: [],
    budget: estimateVariantBudget(household.budgetRules, { days, lodging: true, ...budgetInput }).total,
    visited: household.visited.some((v) => clean.toLowerCase().includes(v.toLowerCase())),
  };
  const photo = photoForPlace({ lat: card.lat, lng: card.lng, country: card.country, type: t.type }, 800);
  card.photoUrl = photo.url;
  card.photoCredit = photo.credit;
  b.saved = [...b.saved!, card];
  await save(l.store, b);
  return { ok: true, board: b };
}

/** Fixes the destination for the period: creates the trip, without planning it yet. */
export async function chooseIdeaAction(t: IdeaTarget, cardId: string): Promise<IdeasResult> {
  const l = await load(t);
  if (!l) return { ok: false, error: "invalid" };
  const { household, store, board: b } = l;
  if (b.tripId) return { ok: true, board: b, tripId: b.tripId };
  const card = [...b.saved!, ...b.cards].find((c) => c.id === cardId);
  if (!card) return { ok: false, error: "invalid" };
  const photo = photoForPlace({ lat: card.lat, lng: card.lng, country: card.country, type: t.type });
  const trip = newTrip({ id: randomUUID(), householdId: household.id, year: t.year, periodId: t.periodId, from: t.from, to: t.to, title: card.name, type: t.type, now: new Date().toISOString() });
  if (card.lat != null && card.lng != null) trip.destination = { name: card.name, country: card.country || undefined, lat: card.lat, lng: card.lng };
  trip.budget = { ...card.budgetInput, lodging: true };
  if (card.travel.length) trip.travel = card.travel;
  // The trip hero is wide: take the large version of the place photo, not the card's thumbnail.
  trip.photoUrl = photo.url;
  trip.photoCredit = photo.credit;
  const { t: tr } = await getT();
  trip.decisions = [card.own ? tr("Destination chosen by the family: {name}", { name: card.name }) : tr("Destination chosen with the agent: {name}", { name: card.name })];
  await store.saveTrip(trip);
  b.chosenId = card.id;
  b.tripId = trip.id;
  await save(store, b);
  return { ok: true, board: b, tripId: trip.id };
}
