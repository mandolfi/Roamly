"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ISODate } from "@/domain/calendar/dates";
import { buildContext } from "@/domain/household/context";
import type { TripType } from "@/domain/household/types";
import { findPeriods } from "@/domain/planner/periods";
import { makeVariant, shiftVariant, type Variant } from "@/domain/planner/variants";
import type { DestinationSearch } from "@/domain/search";
import { newTrip } from "@/domain/trips/factory";
import { requireHousehold } from "@/server/session";

const TYPES: TripType[] = ["citta", "mare", "montagna", "roadtrip", "campeggio", "altro"];
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

async function periodFor(year: number, periodId: string) {
  const s = await requireHousehold();
  const ctx = buildContext(s.household, [year - 1, year, year + 1]);
  const period = findPeriods(s.household, year, ctx).find((p) => p.id === periodId);
  return { ...s, ctx, period };
}

export async function shiftVariantAction(year: number, periodId: string, from: ISODate, to: ISODate, label: string, weeks: number): Promise<Variant | null> {
  const { household, ctx, period } = await periodFor(year, periodId);
  if (!period) return null;
  const v = makeVariant({ from, to }, label, period, household, ctx);
  return shiftVariant(v, Math.sign(weeks), period, household, ctx);
}

type Chosen = { year: number; periodId: string; from: ISODate; to: ISODate; label: string; type: TripType; title?: string; periodName: string };

function validate(c: Chosen) {
  if (!isDate(c.from) || !isDate(c.to) || c.from > c.to || !TYPES.includes(c.type)) throw new Error("Dati non validi");
}

export async function createTripAction(c: Chosen) {
  validate(c);
  const { household, store, period } = await periodFor(c.year, c.periodId);
  if (!period || c.from < period.from || c.to > period.to) throw new Error("Periodo non valido");
  const id = randomUUID();
  const title = c.title?.trim().slice(0, 80) || `${c.periodName} · ${c.label}`;
  await store.saveTrip(newTrip({ id, householdId: household.id, year: c.year, periodId: c.periodId, from: c.from, to: c.to, title, type: c.type, now: new Date().toISOString() }));
  revalidatePath(`/anno/${c.year}`);
  redirect(`/viaggi/${id}`);
}

export async function startSearchAction(c: Chosen) {
  validate(c);
  const { household, store, period } = await periodFor(c.year, c.periodId);
  if (!period || c.from < period.from || c.to > period.to) throw new Error("Periodo non valido");
  const now = new Date().toISOString();
  const s: DestinationSearch = {
    id: randomUUID(), householdId: household.id, year: c.year, periodId: c.periodId,
    variant: { from: c.from, to: c.to, label: `${c.periodName} · ${c.label}` }, tripType: c.type,
    messages: [], cards: [], discarded: [], turns: 0, createdAt: now, updatedAt: now,
  };
  await store.saveSearch(s);
  redirect(`/cerca/${s.id}`);
}

export async function addManualPeriod(form: FormData) {
  const { household, store } = await requireHousehold();
  const from = String(form.get("from"));
  const to = String(form.get("to"));
  const name = String(form.get("name") ?? "").trim().slice(0, 60) || "Periodo libero";
  if (!isDate(from) || !isDate(to) || from > to) return;
  household.manualPeriods = [...household.manualPeriods, { id: randomUUID().slice(0, 8), name, from, to }];
  await store.saveHousehold(household);
  revalidatePath(`/anno/${from.slice(0, 4)}`);
}

export async function removeManualPeriod(id: string, year: number) {
  const { household, store } = await requireHousehold();
  household.manualPeriods = household.manualPeriods.filter((p) => p.id !== id);
  await store.saveHousehold(household);
  revalidatePath(`/anno/${year}`);
}
