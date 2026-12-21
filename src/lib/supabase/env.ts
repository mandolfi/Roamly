export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

export function serviceKey(): string | null {
  return process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? null;
}

/** Preview demo: temporary file store in /tmp and one throwaway account per visitor. Never with Supabase. */
export function demoMode(): boolean {
  return process.env.ROAMLY_DEMO === "1" && !supabaseEnv();
}

/** Local file store + dev login: only outside production (or in demo mode) and only without Supabase. */
export function devMode(): boolean {
  return (process.env.NODE_ENV !== "production" || demoMode()) && !supabaseEnv();
}
