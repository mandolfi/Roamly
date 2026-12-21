/**
 * Shared input-validation and abuse-protection helpers for API routes and
 * server actions. Pure / framework-light: no secrets, no I/O except the
 * in-memory rate limiter state.
 */

// ---------------------------------------------------------------------------
// Safe redirect targets
// ---------------------------------------------------------------------------

const DEFAULT_NEXT_PATH = "/year";
const DUMMY_ORIGIN = "https://roamly.invalid";

/**
 * Returns `input` only when it is a same-origin relative path, otherwise the
 * (sanitised) fallback. Blocks protocol-relative URLs (`//evil.example`),
 * backslash tricks (`/\evil.example`, which WHATWG URL parsing treats as
 * `//evil.example`), absolute URLs / schemes, CRLF and other control
 * characters, whitespace, and percent-encoded variants of the above.
 */
export function safeNextPath(input: unknown, fallback: string = DEFAULT_NEXT_PATH): string {
  const safeFallback = isSafeRelativePath(fallback) ? fallback : DEFAULT_NEXT_PATH;
  if (typeof input !== "string") return safeFallback;
  return isSafeRelativePath(input) ? input : safeFallback;
}

function isSafeRelativePath(value: string): boolean {
  if (!value || value.length > 2048) return false;
  // No whitespace or control characters anywhere (covers CRLF header tricks).
  if (/[\u0000-\u0020\u007f]/.test(value)) return false;
  // Backslashes are treated as slashes by URL parsers; never allow them.
  if (value.includes("\\")) return false;
  if (!value.startsWith("/") || value.startsWith("//")) return false;

  // Reject percent-encoded smuggling, e.g. /%2fevil.example or /%5cevil.
  let decoded = value;
  for (let i = 0; i < 3; i += 1) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    } catch {
      return false;
    }
    if (/[\u0000-\u001f\u007f]/.test(decoded)) return false;
    if (decoded.includes("\\") || decoded.startsWith("//")) return false;
  }

  // Final check: the resolved URL must stay on the same origin.
  try {
    return new URL(value, DUMMY_ORIGIN).origin === DUMMY_ORIGIN;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Input validation helpers
// ---------------------------------------------------------------------------

export interface BoundedStringOptions {
  minLength?: number;
  maxLength?: number;
  /** Trim before measuring. Default true. */
  trim?: boolean;
}

/** Returns the (trimmed) string when within bounds, otherwise null. */
export function parseBoundedString(value: unknown, options: BoundedStringOptions = {}): string | null {
  if (typeof value !== "string") return null;
  const result = options.trim === false ? value : value.trim();
  const min = options.minLength ?? 0;
  const max = options.maxLength ?? 10_000;
  if (result.length < min || result.length > max) return null;
  return result;
}

export function isBoundedString(value: unknown, options: BoundedStringOptions = {}): value is string {
  return parseBoundedString(value, options) !== null;
}

export interface NumberRangeOptions {
  min?: number;
  max?: number;
  integer?: boolean;
}

/** Accepts numbers and numeric strings; returns null outside the range. */
export function parseNumberInRange(value: unknown, options: NumberRangeOptions = {}): number | null {
  const num = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : NaN;
  if (!Number.isFinite(num)) return null;
  if (options.integer && !Number.isInteger(num)) return null;
  if (options.min !== undefined && num < options.min) return null;
  if (options.max !== undefined && num > options.max) return null;
  return num;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Strict YYYY-MM-DD calendar date (rejects e.g. 2027-02-30). */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function parseIsoDate(value: unknown): string | null {
  return isIsoDate(value) ? value : null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && EMAIL_RE.test(value.trim());
}

export function parseEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().toLowerCase();
  return isEmail(trimmed) ? trimmed : null;
}

/** Only https URLs (no credentials embedded), returned normalised. */
export function parseHttpsUrl(value: unknown, maxLength = 2048): string | null {
  if (typeof value !== "string" || value.length > maxLength) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function isHttpsUrl(value: unknown): value is string {
  return parseHttpsUrl(value) !== null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function parseUuid(value: unknown): string | null {
  return isUuid(value) ? value : null;
}

/** Value must be one of the allowed literals. */
export function parseEnum<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

/** Bounded array of bounded strings (e.g. interest tags). */
export function parseStringList(
  value: unknown,
  options: { maxItems?: number; maxItemLength?: number } = {},
): string[] | null {
  if (!Array.isArray(value)) return null;
  const maxItems = options.maxItems ?? 50;
  if (value.length > maxItems) return null;
  const items: string[] = [];
  for (const entry of value) {
    const parsed = parseBoundedString(entry, { minLength: 1, maxLength: options.maxItemLength ?? 120 });
    if (parsed === null) return null;
    items.push(parsed);
  }
  return items;
}

/** Best-effort client IP from proxy headers, for rate-limit keys only. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  return (request.headers.get("x-real-ip") ?? "unknown").slice(0, 64);
}

/**
 * Reads a JSON body with a size cap. Returns null on invalid JSON or when the
 * body exceeds `maxBytes` (checked via content-length and actual length).
 */
export async function readJsonBody(request: Request, maxBytes = 64_000): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  const text = await request.text();
  if (text.length > maxBytes) return null;
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// ---------------------------------------------------------------------------
// In-memory rate limiter (per server instance; best-effort abuse control)
// ---------------------------------------------------------------------------

export interface RateLimitOptions {
  /** Max requests allowed per key inside the window. */
  limit: number;
  /** Window length in milliseconds. */
  windowMs: number;
  /** Injectable clock for tests. */
  now?: () => number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Milliseconds until the window resets (0 when allowed). */
  retryAfterMs: number;
  resetAt: number;
}

export interface RateLimiter {
  check(key: string): RateLimitResult;
  reset(key?: string): void;
}

export function createRateLimiter(options: RateLimitOptions): RateLimiter {
  const limit = Math.max(1, Math.floor(options.limit));
  const windowMs = Math.max(1, Math.floor(options.windowMs));
  const now = options.now ?? Date.now;
  const buckets = new Map<string, { count: number; resetAt: number }>();

  function prune(current: number) {
    if (buckets.size < 10_000) return;
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= current) buckets.delete(key);
    }
  }

  return {
    check(key: string): RateLimitResult {
      const current = now();
      prune(current);
      const bucketKey = String(key).slice(0, 256);
      let bucket = buckets.get(bucketKey);
      if (!bucket || bucket.resetAt <= current) {
        bucket = { count: 0, resetAt: current + windowMs };
        buckets.set(bucketKey, bucket);
      }
      bucket.count += 1;
      const allowed = bucket.count <= limit;
      return {
        allowed,
        limit,
        remaining: Math.max(0, limit - bucket.count),
        retryAfterMs: allowed ? 0 : Math.max(0, bucket.resetAt - current),
        resetAt: bucket.resetAt,
      };
    },
    reset(key?: string) {
      if (key === undefined) buckets.clear();
      else buckets.delete(String(key).slice(0, 256));
    },
  };
}

const sharedLimiters = new Map<string, RateLimiter>();

/**
 * Convenience wrapper over a shared limiter per (limit, windowMs) pair.
 * Use a namespaced key, e.g. `advisor:${userId}` or `geocode:${ip}`.
 */
export function checkRateLimit(key: string, options: RateLimitOptions): RateLimitResult {
  const id = `${options.limit}:${options.windowMs}`;
  let limiter = sharedLimiters.get(id);
  if (!limiter) {
    limiter = createRateLimiter(options);
    sharedLimiters.set(id, limiter);
  }
  return limiter.check(key);
}

// ---------------------------------------------------------------------------
// JSON error responses
// ---------------------------------------------------------------------------

export interface JsonErrorOptions {
  status?: number;
  code?: string;
  headers?: Record<string, string>;
  extra?: Record<string, unknown>;
}

/** Uniform error shape: `{ error: string, code?: string, ...extra }`. */
export function jsonError(message: string, options: JsonErrorOptions = {}): Response {
  const body: Record<string, unknown> = { error: message, ...(options.extra ?? {}) };
  if (options.code) body.code = options.code;
  return Response.json(body, {
    status: options.status ?? 400,
    headers: { "Cache-Control": "no-store", ...(options.headers ?? {}) },
  });
}

export function rateLimitedResponse(result: RateLimitResult): Response {
  return jsonError("Too many requests. Please try again later.", {
    status: 429,
    code: "rate_limited",
    headers: { "Retry-After": String(Math.max(1, Math.ceil(result.retryAfterMs / 1000))) },
    extra: { retryAfterMs: result.retryAfterMs },
  });
}

