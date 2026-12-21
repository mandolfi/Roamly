import "server-only";
import { demoMode, devMode, supabaseEnv } from "@/lib/supabase/env";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";
import { FileStore } from "./file-store";
import { SupabaseStore } from "./supabase-store";
import type { Store } from "./types";

export type { AppUser, Store } from "./types";

export async function getStore(): Promise<Store> {
  if (supabaseEnv()) return new SupabaseStore(await supabaseServer(), supabaseAdmin);
  if (devMode()) return new FileStore(demoMode() ? "/tmp/roamly-demo/db.json" : undefined);
  throw new Error("Database non configurato");
}
