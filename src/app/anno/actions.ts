"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { ISODate } from "@/domain/calendar/dates";
import { buildContext } from "@/domain/household/context";
import { findPeriods } from "@/domain/planner/periods";
import { makeVariant, shiftVariant, type Variant } from "@/domain/planner/variants";
import { requireHousehold } from "@/server/session";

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

/** Adds holidays the family picked in the calendar. Refuses ranges that overlap an existing period. */
export async function addManualPeriodAction(year: number, input: { name: string; from: ISODate; to: ISODate }): Promise<{ id: string } | { error: string }> {
  const { from, to } = input;
  if (!isDate(from) || !isDate(to) || from > to || from.slice(0, 4) !== String(year)) return { error: "Date non valide." };
  const { household, store, ctx } = await periodFor(year, "");
  const clash = findPeriods(household, year, ctx).find((p) => p.from <= to && from <= p.to);
  if (clash) return { error: `Si sovrappone a «${clash.name}»: sceglilo direttamente nel calendario.` };
  const id = randomUUID().slice(0, 8);
  household.manualPeriods = [...household.manualPeriods, { id, name: input.name.trim().slice(0, 60) || "Vacanze", from, to }];
  await store.saveHousehold(household);
  revalidatePath(`/anno/${year}`);
  return { id: `manual:${id}` };
}

export async function removeManualPeriod(id: string, year: number) {
  const { household, store } = await requireHousehold();
  household.manualPeriods = household.manualPeriods.filter((p) => p.id !== id);
  await store.saveHousehold(household);
  revalidatePath(`/anno/${year}`);
}
