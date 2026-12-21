import { hasSupabaseEnv } from "../supabase/env";
import { createClient } from "../supabase/server";

export interface OptionalUser {
  /** Whether Supabase env vars are present at all. */
  configured: boolean;
  user: { id: string; email: string | null } | null;
}

/**
 * Resolves the signed-in user when Supabase is configured. Never throws:
 * callers decide between 401 (configured, no user), 503 (not configured)
 * and a clearly-labelled local demo mode.
 */
export async function getOptionalUser(): Promise<OptionalUser> {
  if (!hasSupabaseEnv()) return { configured: false, user: null };
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { configured: true, user: null };
    return { configured: true, user: { id: user.id, email: user.email ?? null } };
  } catch {
    return { configured: true, user: null };
  }
}
