"use server";
import { revalidatePath } from "next/cache";
import { requireHousehold } from "@/server/session";

/** Dismissed for the whole family: they share the plans. */
export async function dismissAction(id: string) {
  const { store, household } = await requireHousehold("/notifications");
  await store.saveHousehold({ ...household, dismissed: [...(household.dismissed ?? []).filter((x) => x !== id), id.slice(0, 120)].slice(-500) });
  revalidatePath("/", "layout");
}
