import { NextResponse } from "next/server";
import {
  checkRateLimit,
  clientIp,
  isRecord,
  jsonError,
  parseBoundedString,
  parseUuid,
  rateLimitedResponse,
  readJsonBody,
} from "@/lib/security";
import { getOptionalUser } from "@/lib/server/auth";
import { DETAILED_TRIP_PRICE_CENTS, DETAILED_TRIP_PRICE_EUR } from "@/lib/server/entitlements";
import { StripeApiError, StripeNotConfiguredError, createCheckoutSession, isStripeConfigured } from "@/lib/server/stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/stripe/checkout
 * Body: { householdId?, tripId?, successPath?, cancelPath? }
 * 200: { url, sessionId, amountCents: 1000, amountEur: 10, currency: "eur" }
 * 503 { code: "stripe_not_configured" } when STRIPE_SECRET_KEY is absent.
 * Auth required when Supabase is configured; without Supabase a payment
 * cannot be attributed to a household, so checkout stays unavailable.
 */
export async function POST(request: Request) {
  if (!isStripeConfigured()) {
    return jsonError("Payments are not configured on this server yet.", {
      status: 503,
      code: "stripe_not_configured",
    });
  }
  const { configured, user } = await getOptionalUser();
  if (!configured) {
    return jsonError("Supabase is not configured; checkout cannot attribute a payment yet.", {
      status: 503,
      code: "supabase_not_configured",
    });
  }
  if (!user) return jsonError("Sign in required.", { status: 401, code: "auth_required" });

  const rate = checkRateLimit(`stripe-checkout:user:${user.id}:${clientIp(request)}`, {
    limit: 10,
    windowMs: 10 * 60_000,
  });
  if (!rate.allowed) return rateLimitedResponse(rate);

  const body = (await readJsonBody(request, 16_000)) ?? {};
  if (!isRecord(body)) return jsonError("Invalid JSON body.", { status: 400, code: "invalid_body" });
  const householdId = body.householdId === undefined || body.householdId === null ? null : parseUuid(body.householdId);
  if (body.householdId !== undefined && body.householdId !== null && !householdId) {
    return jsonError("Invalid householdId.", { status: 400, code: "invalid_household_id" });
  }
  const tripId = body.tripId === undefined || body.tripId === null ? null : parseUuid(body.tripId);
  if (body.tripId !== undefined && body.tripId !== null && !tripId) {
    return jsonError("Invalid tripId.", { status: 400, code: "invalid_trip_id" });
  }
  const successPath = parseBoundedString(body.successPath, { minLength: 1, maxLength: 512 }) ?? undefined;
  const cancelPath = parseBoundedString(body.cancelPath, { minLength: 1, maxLength: 512 }) ?? undefined;

  try {
    const session = await createCheckoutSession({
      userId: user.id,
      email: user.email,
      householdId,
      tripId,
      successPath,
      cancelPath,
    });
    return NextResponse.json(
      {
        url: session.url,
        sessionId: session.id,
        amountCents: DETAILED_TRIP_PRICE_CENTS,
        amountEur: DETAILED_TRIP_PRICE_EUR,
        currency: session.currency,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof StripeNotConfiguredError) {
      return jsonError(error.message, { status: 503, code: error.code });
    }
    if (error instanceof StripeApiError) {
      return jsonError("Stripe could not create a checkout session. Please try again.", {
        status: 502,
        code: error.code,
      });
    }
    return jsonError("Checkout is temporarily unavailable.", { status: 502, code: "checkout_unavailable" });
  }
}
