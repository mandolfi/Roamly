import { createHmac, timingSafeEqual } from "node:crypto";
import { safeNextPath } from "../security";
import { DETAILED_TRIP_PRICE_CENTS } from "./entitlements";
import { hasServiceRoleEnv, upsertRow } from "./supabase-admin";

/**
 * Stripe integration via the REST API directly (no SDK dependency).
 * Env: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, NEXT_PUBLIC_APP_URL.
 * Secrets are never logged or returned to clients.
 */

export class StripeNotConfiguredError extends Error {
  code = "stripe_not_configured";
  constructor() {
    super("Stripe is not configured on this server.");
  }
}

export class StripeApiError extends Error {
  code = "stripe_api_error";
  status: number;
  constructor(status: number) {
    super(`Stripe API returned HTTP ${status}.`);
    this.status = status;
  }
}

export function isStripeConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.STRIPE_SECRET_KEY?.trim());
}

function appBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  try {
    const url = new URL(raw);
    const isLocalhost = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !(isLocalhost && url.protocol === "http:")) {
      return "http://localhost:3000";
    }
    return url.origin;
  } catch {
    return "http://localhost:3000";
  }
}

export interface CheckoutInput {
  userId: string;
  email?: string | null;
  householdId?: string | null;
  tripId?: string | null;
  /** Same-origin paths; sanitised with safeNextPath. */
  successPath?: string;
  cancelPath?: string;
  idempotencyKey?: string;
}

export interface CheckoutSession {
  id: string;
  url: string;
  amountCents: number;
  currency: "eur";
}

export async function createCheckoutSession(input: CheckoutInput): Promise<CheckoutSession> {
  const secret = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secret) throw new StripeNotConfiguredError();

  const base = appBaseUrl();
  const successPath = safeNextPath(input.successPath ?? "/trip?checkout=success", "/trip?checkout=success");
  const cancelPath = safeNextPath(input.cancelPath ?? "/trip?checkout=cancelled", "/trip?checkout=cancelled");
  const separator = successPath.includes("?") ? "&" : "?";

  const form = new URLSearchParams();
  form.set("mode", "payment");
  form.set("success_url", `${base}${successPath}${separator}session_id={CHECKOUT_SESSION_ID}`);
  form.set("cancel_url", `${base}${cancelPath}`);
  form.set("client_reference_id", input.userId);
  if (input.email) form.set("customer_email", input.email);
  form.set("line_items[0][quantity]", "1");
  form.set("line_items[0][price_data][currency]", "eur");
  form.set("line_items[0][price_data][unit_amount]", String(DETAILED_TRIP_PRICE_CENTS));
  form.set("line_items[0][price_data][product_data][name]", "Roamly detailed trip");
  form.set(
    "line_items[0][price_data][product_data][description]",
    "One additional detailed trip plan (first detailed trip is free).",
  );

  const metadata: Record<string, string> = { user_id: input.userId, purpose: "detailed_trip" };
  if (input.householdId) metadata.household_id = input.householdId;
  if (input.tripId) metadata.trip_id = input.tripId;
  for (const [key, value] of Object.entries(metadata)) {
    form.set(`metadata[${key}]`, value);
    form.set(`payment_intent_data[metadata][${key}]`, value);
  }

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(input.idempotencyKey ? { "Idempotency-Key": input.idempotencyKey.slice(0, 255) } : {}),
    },
    body: form.toString(),
    cache: "no-store",
  });
  if (!response.ok) throw new StripeApiError(response.status);
  const data = (await response.json().catch(() => null)) as { id?: string; url?: string } | null;
  if (!data?.id || !data.url) throw new StripeApiError(502);
  return { id: data.id, url: data.url, amountCents: DETAILED_TRIP_PRICE_CENTS, currency: "eur" };
}

// ---------------------------------------------------------------------------
// Webhook signature verification (Stripe-Signature header)
// ---------------------------------------------------------------------------

export interface VerifySignatureInput {
  payload: string | Buffer;
  signatureHeader: string | null | undefined;
  secret: string;
  toleranceSeconds?: number;
  nowSeconds?: number;
}

export function verifyStripeWebhookSignature(input: VerifySignatureInput): boolean {
  const { signatureHeader, secret } = input;
  if (!signatureHeader || !secret) return false;

  let timestamp: string | null = null;
  const signatures: string[] = [];
  for (const part of signatureHeader.split(",")) {
    const [key, value] = part.split("=", 2).map((piece) => piece?.trim());
    if (key === "t" && value) timestamp = value;
    if (key === "v1" && value) signatures.push(value);
  }
  if (!timestamp || signatures.length === 0) return false;

  const timestampSeconds = Number(timestamp);
  if (!Number.isFinite(timestampSeconds)) return false;
  const tolerance = input.toleranceSeconds ?? 300;
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestampSeconds) > tolerance) return false;

  const payloadText = typeof input.payload === "string" ? input.payload : input.payload.toString("utf8");
  const expected = createHmac("sha256", secret).update(`${timestamp}.${payloadText}`, "utf8").digest("hex");
  const expectedBuffer = Buffer.from(expected, "utf8");

  return signatures.some((signature) => {
    const candidate = Buffer.from(signature, "utf8");
    return candidate.length === expectedBuffer.length && timingSafeEqual(candidate, expectedBuffer);
  });
}

// ---------------------------------------------------------------------------
// Webhook event handling
// ---------------------------------------------------------------------------

export interface StripeEventResult {
  handled: boolean;
  type: string;
  recorded: boolean;
  reason?: string;
}

interface CheckoutSessionObject {
  id?: string;
  payment_intent?: string | null;
  amount_total?: number | null;
  currency?: string | null;
  status?: string | null;
  payment_status?: string | null;
  client_reference_id?: string | null;
  metadata?: Record<string, string> | null;
}

/**
 * Records checkout.session.completed into `payments` and, when actually
 * paid the expected amount, grants a row in `trip_entitlements` via the
 * Supabase service role. Idempotent on stripe_checkout_session_id.
 */
export async function handleStripeEvent(event: unknown): Promise<StripeEventResult> {
  const record = (event ?? {}) as { type?: string; data?: { object?: CheckoutSessionObject } };
  const type = typeof record.type === "string" ? record.type : "unknown";
  if (type !== "checkout.session.completed") {
    return { handled: false, type, recorded: false, reason: "unhandled_event_type" };
  }

  const session = record.data?.object ?? {};
  if (!session.id) return { handled: true, type, recorded: false, reason: "missing_session_id" };
  if (!hasServiceRoleEnv()) {
    console.error("[stripe] checkout completed but Supabase service role is not configured; cannot record payment.");
    return { handled: true, type, recorded: false, reason: "service_role_not_configured" };
  }

  const metadata = session.metadata ?? {};
  const amountCents = typeof session.amount_total === "number" ? session.amount_total : DETAILED_TRIP_PRICE_CENTS;
  const currency = (session.currency ?? "eur").toLowerCase();
  const shared = {
    stripe_checkout_session_id: session.id,
    stripe_payment_intent_id: session.payment_intent ?? null,
    amount_cents: amountCents,
    currency,
    household_id: metadata.household_id ?? null,
    user_id: metadata.user_id ?? session.client_reference_id ?? null,
    trip_id: metadata.trip_id ?? null,
  };

  const payment = await upsertRow(
    "payments",
    { ...shared, status: session.payment_status ?? session.status ?? "completed" },
    "stripe_checkout_session_id",
  );
  if (!payment.ok) {
    console.error(`[stripe] failed to record payment (${payment.error ?? payment.status}).`);
    return { handled: true, type, recorded: false, reason: "payment_record_failed" };
  }

  const isPaid = session.payment_status === "paid" || session.payment_status === "no_payment_required";
  if (!isPaid) return { handled: true, type, recorded: true, reason: "not_paid_yet" };
  if (currency !== "eur" || amountCents < DETAILED_TRIP_PRICE_CENTS) {
    console.error("[stripe] paid session amount/currency mismatch; entitlement not granted.");
    return { handled: true, type, recorded: true, reason: "amount_mismatch" };
  }

  const entitlement = await upsertRow(
    "trip_entitlements",
    { ...shared, status: "active" },
    "stripe_checkout_session_id",
  );
  if (!entitlement.ok) {
    console.error(`[stripe] failed to grant entitlement (${entitlement.error ?? entitlement.status}).`);
    return { handled: true, type, recorded: false, reason: "entitlement_record_failed" };
  }
  return { handled: true, type, recorded: true };
}
