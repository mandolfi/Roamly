import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Household } from "@/domain/household/types";
import { devMode, supabaseEnv } from "@/lib/supabase/env";
import { supabaseServer } from "@/lib/supabase/server";
import { getStore, type AppUser, type Store } from "./store";

export const DEV_COOKIE = "roamly_dev_user";

export const getUser = cache(async (): Promise<AppUser | null> => {
  const jar = await cookies(); // always read cookies so pages using the session are never prerendered
  if (supabaseEnv()) {
    const sb = await supabaseServer();
    const { data } = await sb.auth.getUser();
    const u = data.user;
    if (!u) return null;
    const meta = (u.user_metadata ?? {}) as Record<string, string>;
    return { id: u.id, email: u.email ?? "", name: meta.full_name ?? meta.name ?? u.email ?? "" };
  }
  if (devMode()) {
    const c = jar.get(DEV_COOKIE)?.value;
    return c ? { id: c, email: `${c}@localhost`, name: "Local development" } : null;
  }
  return null;
});

export async function requireUser(next = "/"): Promise<AppUser> {
  const u = await getUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}

export type HouseholdSession = { user: AppUser; store: Store; household: Household };

/** The signed-in user's family, read once per page render (the page and the header both need it). */
export const loadHousehold = cache(async (userId: string) => {
  const store = await getStore();
  const hid = await store.householdIdForUser(userId);
  return { store, household: hid ? await store.getHousehold(hid) : null };
});

/** Trips read once per page render. In server actions `cache` does not memoize, so writes are never hidden. */
export const loadTrips = cache(async (householdId: string) => (await getStore()).listTrips(householdId));

export const requireHousehold = cache(async (next = "/"): Promise<HouseholdSession> => {
  const user = await requireUser(next);
  const { store, household } = await loadHousehold(user.id);
  if (!household) redirect("/onboarding");
  return { user, store, household };
});

/** Only relative in-app paths are allowed as post-login destinations. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return "/year";
  return next;
}
