"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getT } from "@/i18n";
import { scenarioContext } from "@/server/scenario";
import { transportPatch } from "@/domain/trips/choose-transport";
import { rewriteDays } from "@/domain/trips/day-plan";
import { fitBases, mergeDays, nextStep, pickScenario, planSteps, scenariosFor, TOP_LODGINGS, transportBudget, validEvents, type PlanPrefs, type TripPlan } from "@/domain/trips/plan";
import { bookingList } from "@/domain/trips/booking-list";
import { STATUS_ORDER, type Trip } from "@/domain/trips/types";
import { agentOn } from "@/server/agent/on";
import { BudgetError, metered, noAnswer } from "@/server/agent/meter";
import { planRoute, prefsLine, suggestEvents } from "@/server/agent/plan";
import { suggestLodging, suggestPois, suggestStops } from "@/server/agent/tasks";
import { check } from "@/server/billing";
import { withStops } from "@/domain/trips/route";
import { requireHousehold } from "@/server/session";

export type PlanResult = { ok: true; trip: Trip } | { ok: false; error: "paywall" | "disabled" | "agent"; message?: string };

const PrefsZ = z.object({
  pace: z.enum(["calm", "normal", "full"]), mode: z.enum(["any", "aereo", "treno", "notte", "auto", "auto_soste"]),
  lodging: z.enum(["any", "hotel", "appartamento", "insolito", "campeggio"]), mustSee: z.string().max(300),
});

async function load(id: string) {
  const s = await requireHousehold();
  const trip = await s.store.getTrip(s.household.id, id);
  if (!trip) throw new Error("Trip not found");
  return { ...s, trip };
}

async function gate(l: Awaited<ReturnType<typeof load>>): Promise<PlanResult | null> {
  if (!(await agentOn(l.store, l.household.id))) return { ok: false, error: "disabled" };
  if (!(await check(l.store, l.household.id, "tripPlanning", l.trip.year, l.trip.id)).ok) return { ok: false, error: "paywall" };
  return null;
}

async function persist(l: Awaited<ReturnType<typeof load>>, t: Trip) {
  t.updatedAt = new Date().toISOString();
  await l.store.saveTrip(t);
  revalidatePath(`/trips/${t.id}`);
}

/** Which steps run again. What the new answers cannot change stays done, so it is not paid for twice. */
function restart(t: Trip, prefs: PlanPrefs): TripPlan {
  const before = t.plan;
  if (!before) return { prefs, done: [], redo: t.days.length > 0 };
  const same = (k: keyof PlanPrefs) => before.prefs[k] === prefs[k];
  const events = t.events ?? [];
  const done = before.done.filter((s) => (s === "sights" && same("pace") && same("mustSee") && t.pois.length > 0)
    || (s === "events" && events.length > 0 && events.every((e) => e.date >= t.from && e.date <= t.to))
    || (s.startsWith("lodging") && same("lodging")));
  return { ...before, prefs, done, redo: t.days.length > 0 };
}

/** Saves the answers and starts over: finished steps run again, but never replace what the family has. */
export async function startPlanAction(id: string, prefs: unknown): Promise<PlanResult> {
  const l = await load(id);
  const blocked = await gate(l);
  if (blocked) return blocked;
  const p = PrefsZ.safeParse(prefs);
  if (!p.success || !l.trip.destination) return { ok: false, error: "agent", message: (await getT()).t("Choose the destination first.") };
  const trip: Trip = { ...l.trip, plan: restart(l.trip, p.data), status: l.trip.status === "scelto" || l.trip.status === "idea" ? "in_pianificazione" : l.trip.status };
  await persist(l, trip);
  return { ok: true, trip };
}

/** Runs one step and saves it. The page asks for the next one, so a closed page simply resumes later. */
export async function planStepAction(id: string, step: string): Promise<PlanResult> {
  const l = await load(id);
  const blocked = await gate(l);
  if (blocked) return blocked;
  const { household, store, trip } = l;
  const { t } = await getT();
  // Already done, or not the next one (a second tab, an old click): nothing to repeat.
  if (!trip.plan || nextStep(trip) !== step) return { ok: true, trip };
  const prefs = trip.plan.prefs;
  const run = <T,>(fn: () => Promise<T>) => metered({ store, householdId: household.id, task: `plan-${step.split(":")[0]}`, tripId: trip.id }, fn);

  /** What the step changes, applied to the trip as it is when the agent is done: the family may have edited it meanwhile. */
  let apply: (fresh: Trip) => void = () => {};
  try {
    if (step === "transport") {
      apply = (fresh) => {
        const ctx = scenarioContext(household, fresh.year);
        if (!ctx) return;
        const all = scenariosFor(fresh, ctx);
        if (!fresh.transportMode) {
          const s = pickScenario(all, prefs.mode);
          if (s) Object.assign(fresh, transportBudget(fresh, s));
          return;
        }
        // A way asked for now replaces the earlier choice, with its bookings, budget and journey lines.
        const s = all.find((x) => x.mode === prefs.mode);
        if (s && s.mode !== fresh.transportMode) Object.assign(fresh, transportPatch(fresh, s, { t, rules: household.budgetRules, home: household.homeCity }));
      };
    } else if (step === "route") {
      const wantsStops = trip.transportMode === "auto_soste" && !trip.stops.length;
      const found = wantsStops ? await run(() => suggestStops(household, trip)) : null;
      const out = await run(() => planRoute(household, found ? withStops(trip, found) : trip, prefs));
      apply = (fresh) => {
        const ctx = scenarioContext(household, fresh.year);
        if (found && !fresh.stops.length) {
          Object.assign(fresh, withStops(fresh, found));
          const s = ctx && scenariosFor(fresh, ctx).find((x) => x.mode === "auto_soste");
          if (s) Object.assign(fresh, transportBudget(fresh, s));
        }
        if (!fresh.bases.length) {
          const fitted = fitBases(fresh, out.bases.map((b) => ({ place: { name: b.name, country: b.country || undefined, lat: b.lat, lng: b.lng }, from: b.from, to: b.to })));
          const bases = fitted.length ? fitted : [{ place: fresh.destination!, from: fresh.from, to: fresh.to }];
          fresh.bases = bases.map((b) => ({ ...b, id: randomUUID().slice(0, 8), lodgings: [] }));
        }
        if (fresh.plan?.redo) Object.assign(fresh, rewriteDays(fresh, out.days));
        else fresh.days = mergeDays(fresh, out.days);
      };
    } else if (step === "sights") {
      const out = await run(() => suggestPois(household, trip, trip.destination!, `${prefsLine(prefs)}${trip.days.length ? ` Il programma giorno per giorno contiene già: ${trip.days.flatMap((d) => d.stops).join("; ").slice(0, 1500)}. Includi i luoghi da visitare di quel programma con lo stesso identico nome, più alcune idee in aggiunta.` : ""}`));
      apply = (fresh) => {
        const have = new Set(fresh.pois.map((p) => p.name.toLowerCase()));
        fresh.pois = [...fresh.pois, ...out.filter((p) => !have.has(p.name.toLowerCase())).map((p) => ({ ...p, id: randomUUID().slice(0, 8) }))].slice(0, 200);
      };
    } else if (step === "events") {
      const out = await run(() => suggestEvents(household, trip));
      apply = (fresh) => {
        const have = new Set((fresh.events ?? []).map((e) => e.name.toLowerCase()));
        const found = validEvents(fresh, out).filter((e) => !have.has(e.name.toLowerCase()));
        fresh.events = [...(fresh.events ?? []), ...found.map((e) => ({ ...e, id: randomUUID().slice(0, 8) }))].slice(0, 30);
      };
    } else {
      const base = trip.bases.find((b) => `lodging:${b.id}` === step);
      if (!base) return { ok: true, trip };
      const wanted = base.lodgings.some((x) => x.chosen) ? 0 : TOP_LODGINGS - base.lodgings.length;
      if (wanted > 0) {
        const out = await run(() => suggestLodging(household, trip, { name: base.place.name, country: base.place.country, from: base.from, to: base.to },
          { exclude: [...base.lodgings.map((x) => x.name), ...(trip.plan?.seen ?? [])], kind: prefs.lodging === "any" ? undefined : prefs.lodging }));
        apply = (fresh) => {
          const b = fresh.bases.find((x) => x.id === base.id);
          if (!b) return;
          const have = new Set(b.lodgings.map((x) => x.name.toLowerCase()));
          const best = out.filter((x) => !have.has(x.name.toLowerCase())).sort((a, c) => Number(c.kind === prefs.lodging) - Number(a.kind === prefs.lodging));
          b.lodgings = [...b.lodgings, ...best.slice(0, Math.max(0, TOP_LODGINGS - b.lodgings.length)).map((x) => ({ ...x, id: randomUUID().slice(0, 8) }))];
        };
      }
    }
  } catch (e) {
    console.error("planStep", step, e);
    if (e instanceof BudgetError) return { ok: false, error: "agent", message: t("The agent has reached this month’s limit for your family. It starts again next month.") };
    return { ok: false, error: "agent", message: t(noAnswer(e)) };
  }

  const fresh = (await store.getTrip(household.id, id))!;
  if (!fresh.plan) return { ok: true, trip: fresh };
  apply(fresh);
  fresh.plan.done = [...fresh.plan.done.filter((s) => s !== step), step];
  // The lodging placeholder stands for "no base to sleep in".
  if (!fresh.bases.length && fresh.plan.done.includes("route") && !planSteps(fresh).every((s) => fresh.plan!.done.includes(s))) fresh.plan.done.push("lodging");
  await persist(l, fresh);
  return { ok: true, trip: fresh };
}

/** Three other places to sleep for a base, never one already seen. */
export async function moreLodgingAction(id: string, baseId: string): Promise<PlanResult> {
  const l = await load(id);
  const blocked = await gate(l);
  if (blocked) return blocked;
  const { household, store, trip } = l;
  const { t } = await getT();
  const base = trip.bases.find((b) => b.id === baseId);
  if (!base) return { ok: false, error: "agent", message: t("Base not found.") };
  const kind = trip.plan?.prefs.lodging;
  let out;
  try {
    out = await metered({ store, householdId: household.id, task: "more-lodging", tripId: id }, () => suggestLodging(household, trip,
      { name: base.place.name, country: base.place.country, from: base.from, to: base.to },
      { exclude: [...base.lodgings.map((x) => x.name), ...(trip.plan?.seen ?? [])], kind: kind && kind !== "any" ? kind : undefined }));
  } catch (e) {
    console.error("moreLodging", e);
    if (e instanceof BudgetError) return { ok: false, error: "agent", message: t("The agent has reached this month’s limit for your family. It starts again next month.") };
    return { ok: false, error: "agent", message: t(noAnswer(e)) };
  }
  const fresh = (await store.getTrip(household.id, id))!;
  const b = fresh.bases.find((x) => x.id === baseId)!;
  const have = new Set([...b.lodgings.map((x) => x.name), ...(fresh.plan?.seen ?? [])].map((n) => n.toLowerCase()));
  const found = out.filter((x) => !have.has(x.name.toLowerCase())).slice(0, TOP_LODGINGS);
  if (!found.length) return { ok: false, error: "agent", message: t("No other places found.") };
  // The oldest proposals make room, never the chosen one.
  const all = [...b.lodgings, ...found.map((x) => ({ ...x, id: randomUUID().slice(0, 8) }))];
  b.lodgings = [...all.filter((x) => x.chosen), ...all.filter((x) => !x.chosen).slice(-29)].slice(0, 30);
  await persist(l, fresh);
  return { ok: true, trip: fresh };
}

const PickZ = z.object({ lodging: z.record(z.string(), z.string()), extras: z.array(z.string()).max(100) });

/** Turns the reviewed plan into the booking checklist. */
export async function acceptPlanAction(id: string, raw: unknown): Promise<PlanResult> {
  const l = await load(id);
  const { household, trip } = l;
  const { t, f } = await getT();
  const pick = PickZ.safeParse(raw);
  if (!pick.success) return { ok: false, error: "agent", message: t("Invalid data") };
  const ctx = scenarioContext(household, trip.year);
  const scenario = ctx && scenariosFor(trip, ctx).find((s) => s.mode === trip.transportMode);
  trip.bookings = bookingList(trip, scenario ?? undefined, pick.data, { t, range: f.range, today: new Date().toISOString().slice(0, 10), rules: household.budgetRules }, () => randomUUID().slice(0, 8)).slice(0, 100);
  trip.bases = trip.bases.map((b) => (pick.data.lodging[b.id] ? { ...b, lodgings: b.lodgings.map((x) => ({ ...x, chosen: x.id === pick.data.lodging[b.id] })) } : b));
  if (STATUS_ORDER.indexOf(trip.status) < STATUS_ORDER.indexOf("pianificato")) trip.status = "pianificato";
  await persist(l, trip);
  return { ok: true, trip };
}

/** Asks the agent for a fresh day-by-day plan, e.g. after the way there changed. Edited days are kept. */
export async function redoDaysAction(id: string): Promise<PlanResult> {
  const l = await load(id);
  const blocked = await gate(l);
  if (blocked) return blocked;
  const { household, store, trip } = l;
  const { t } = await getT();
  if (!trip.destination) return { ok: false, error: "agent", message: t("Choose the destination first.") };
  let out;
  try {
    out = await metered({ store, householdId: household.id, task: "plan-route", tripId: id }, () => planRoute(household, trip, trip.plan?.prefs ?? { pace: "normal", mode: "any", lodging: "any", mustSee: "" }));
  } catch (e) {
    console.error("redoDays", e);
    if (e instanceof BudgetError) return { ok: false, error: "agent", message: t("The agent has reached this month’s limit for your family. It starts again next month.") };
    return { ok: false, error: "agent", message: t(noAnswer(e)) };
  }
  const fresh = (await store.getTrip(household.id, id))!;
  Object.assign(fresh, rewriteDays(fresh, out.days));
  await persist(l, fresh);
  return { ok: true, trip: fresh };
}
