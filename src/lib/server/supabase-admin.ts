/**
 * Minimal Supabase service-role REST (PostgREST) helper, server-only.
 * Used where RLS cannot apply (e.g. Stripe webhooks). The service-role key
 * is read from the environment and never logged or returned.
 */

export function hasServiceRoleEnv(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export interface ServiceRestResult {
  ok: boolean;
  status: number;
  data: unknown;
  /** Sanitised error description (status / PostgREST code), never secrets. */
  error: string | null;
}

export async function serviceRest(
  path: string,
  init: { method?: string; body?: unknown; prefer?: string } = {},
): Promise<ServiceRestResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return { ok: false, status: 0, data: null, error: "service_role_not_configured" };
  }
  try {
    const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/${path.replace(/^\//, "")}`, {
      method: init.method ?? "GET",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(init.prefer ? { Prefer: init.prefer } : {}),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });
    const text = await response.text();
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text) as unknown;
      } catch {
        data = null;
      }
    }
    if (!response.ok) {
      const code =
        data && typeof data === "object" && "code" in data ? String((data as { code: unknown }).code) : "unknown";
      return { ok: false, status: response.status, data, error: `postgrest_${response.status}_${code}` };
    }
    return { ok: true, status: response.status, data, error: null };
  } catch {
    return { ok: false, status: 0, data: null, error: "service_rest_unreachable" };
  }
}

/**
 * Upserts a row keyed by `conflictColumn` when a unique constraint exists;
 * falls back to a plain insert, treating a unique-violation as already
 * recorded (idempotent webhook replays).
 */
export async function upsertRow(
  table: string,
  row: Record<string, unknown>,
  conflictColumn: string,
): Promise<ServiceRestResult> {
  const upsert = await serviceRest(`${table}?on_conflict=${encodeURIComponent(conflictColumn)}`, {
    method: "POST",
    body: row,
    prefer: "resolution=merge-duplicates,return=minimal",
  });
  if (upsert.ok) return upsert;
  // 42P10 / PGRST errors mean there is no matching unique constraint: try insert.
  const insert = await serviceRest(table, { method: "POST", body: row, prefer: "return=minimal" });
  if (insert.ok) return insert;
  if (insert.status === 409) return { ok: true, status: 409, data: null, error: null };
  return insert;
}
