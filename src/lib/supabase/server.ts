import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createAdmin } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { serviceKey, supabaseEnv } from "./env";

export async function supabaseServer() {
  const env = supabaseEnv();
  if (!env) throw new Error("Supabase non configurato");
  const store = await cookies();
  return createServerClient(env.url, env.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}

export function supabaseAdmin() {
  const env = supabaseEnv();
  const key = serviceKey();
  if (!env || !key) throw new Error("Chiave di servizio Supabase mancante");
  return createAdmin(env.url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
