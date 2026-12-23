"use server";
import { cookies } from "next/headers";
import { getT, LOCALE_COOKIE } from "@/i18n";
import { revalidatePath } from "next/cache";
import { regionByCode } from "@/domain/calendar/regions";
import { HouseholdPatchZ, type HouseholdPatch } from "@/domain/household/schema";
import { geocode } from "@/server/geo/geocode";
import { requireHousehold } from "@/server/session";

export async function saveHouseholdAction(patch: HouseholdPatch): Promise<{ ok: boolean; error?: string }> {
  const parsed = HouseholdPatchZ.safeParse(patch);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? (await getT()).t("Invalid data") };
  if (!regionByCode(parsed.data.regionCode)) return { ok: false, error: (await getT()).t("Invalid region") };
  const { household, store } = await requireHousehold("/family");
  const next = { ...household, ...parsed.data };
  if (parsed.data.homeCity !== household.homeCity || household.homeLat == null) {
    const g = await geocode(parsed.data.homeCity, parsed.data.locale);
    next.homeLat = g?.lat ?? (parsed.data.homeCity === household.homeCity ? household.homeLat : undefined);
    next.homeLng = g?.lng ?? (parsed.data.homeCity === household.homeCity ? household.homeLng : undefined);
  }
  if (next.annualBudget === 0) next.annualBudget = undefined;
  await store.saveHousehold(next);
  // The family's language is also the app's language on this device.
  (await cookies()).set(LOCALE_COOKIE, next.locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/", "layout");
  return { ok: true };
}
