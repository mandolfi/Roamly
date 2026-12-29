import "server-only";
import { withStatus } from "@/domain/trips/status";
import { demoMode, devMode, supabaseEnv } from "@/lib/supabase/env";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";
import { FileStore } from "./file-store";
import { SupabaseStore } from "./supabase-store";
import type { Store } from "./types";

export type { AppUser, Store } from "./types";

/** Trips are read and written with their status up to date, whoever asks. */
function autoStatus(s: Store): Store {
  const get = s.getTrip.bind(s), list = s.listTrips.bind(s), save = s.saveTrip.bind(s);
  s.getTrip = async (h, id) => { const t = await get(h, id); return t && withStatus(t); };
  s.listTrips = async (h) => (await list(h)).map((t) => withStatus(t));
  s.saveTrip = (t) => save(withStatus(t));
  return s;
}

export async function getStore(): Promise<Store> {
  if (supabaseEnv()) return autoStatus(new SupabaseStore(await supabaseServer(), supabaseAdmin));
  if (devMode()) return autoStatus(new FileStore(demoMode() ? "/tmp/roamly-demo/db.json" : undefined));
  throw new Error("Database not configured");
}

/** For requests with no signed-in user (the family's own Claude): callers must scope every read by household. */
export function getServiceStore(): Store {
  if (supabaseEnv()) return autoStatus(new SupabaseStore(supabaseAdmin(), supabaseAdmin));
  if (devMode()) return autoStatus(new FileStore(demoMode() ? "/tmp/roamly-demo/db.json" : undefined));
  throw new Error("Database not configured");
}
