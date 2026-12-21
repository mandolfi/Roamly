import { NextResponse } from "next/server";
import { jsonError } from "@/lib/security";
import { handleStripeEvent, verifyStripeWebhookSignature } from "@/lib/server/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/stripe/webhook — Stripe calls this; no user auth, the
 * Stripe-Signature HMAC over the raw body is the authentication.
 * 400 on invalid signature; 500 when a paid session could not be recorded
 * so Stripe retries delivery.
 */
export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return jsonError("Stripe webhook is not configured on this server.", {
      status: 503,
      code: "stripe_webhook_not_configured",
    });
  }
  const payload = await request.text();
  if (payload.length > 1_000_000) {
    return jsonError("Payload too large.", { status: 413, code: "payload_too_large" });
  }
  const signature = request.headers.get("stripe-signature");
  if (!verifyStripeWebhookSignature({ payload, signatureHeader: signature, secret })) {
    return jsonError("Invalid webhook signature.", { status: 400, code: "invalid_signature" });
  }

  let event: unknown;
  try {
    event = JSON.parse(payload) as unknown;
  } catch {
    return jsonError("Invalid JSON payload.", { status: 400, code: "invalid_payload" });
  }

  const result = await handleStripeEvent(event);
  if (result.handled && !result.recorded && result.reason !== "missing_session_id") {
    // Ask Stripe to retry: the payment exists but we could not record it.
    return NextResponse.json(
      { received: true, handled: result.handled, recorded: false, reason: result.reason },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(
    { received: true, handled: result.handled, recorded: result.recorded, reason: result.reason ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
