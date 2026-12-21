import { NextResponse } from "next/server";
import {
  checkRateLimit,
  clientIp,
  jsonError,
  parseBoundedString,
  parseEnum,
  parseNumberInRange,
  rateLimitedResponse,
} from "@/lib/security";
import { getOptionalUser } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/geocode?q=Vienna&country=AT&limit=5&language=en
 * 200: { source: "mapbox", results: [{ label, longitude, latitude }] }
 *
 * Authenticated + rate-limited: the Mapbox token is server-only and its
 * quota is paid by the operator, so this endpoint must never be public.
 * When Supabase is not configured it returns 503 { code: "not_configured" }
 * instead of serving anonymous geocoding. Responses are never cached with
 * the token-bearing upstream URL (fetch cache: "no-store").
 */

type MapboxFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: { full_address?: string; name?: string; place_formatted?: string };
};
type MapboxResponse = { features?: MapboxFeature[] };

const ALLOWED_COUNTRIES = new Set(["DE", "IT", "AT", "CH", "NL", "SE", "DK", "NO", "FR", "ES", "GB"]);

export async function GET(request: Request) {
  const { configured, user } = await getOptionalUser();
  if (!configured) {
    return jsonError("Place search is not configured yet (Supabase auth is required).", {
      status: 503,
      code: "not_configured",
    });
  }
  if (!user) return jsonError("Sign in required.", { status: 401, code: "auth_required" });

  const rate = checkRateLimit(`geocode:user:${user.id}:${clientIp(request)}`, { limit: 60, windowMs: 60_000 });
  if (!rate.allowed) return rateLimitedResponse(rate);

  const url = new URL(request.url);
  const query = parseBoundedString(url.searchParams.get("q"), { minLength: 2, maxLength: 120 });
  if (!query) return jsonError("Enter a place name (2-120 characters).", { status: 400, code: "invalid_query" });

  const countryParam = url.searchParams.get("country");
  const country = countryParam ? countryParam.toUpperCase() : null;
  if (country !== null && !ALLOWED_COUNTRIES.has(country)) {
    return jsonError("Unsupported country.", { status: 400, code: "invalid_country" });
  }
  const limitParam = url.searchParams.get("limit");
  const limit = limitParam === null ? 5 : parseNumberInRange(limitParam, { min: 1, max: 10, integer: true });
  if (limit === null) return jsonError("limit must be an integer between 1 and 10.", { status: 400, code: "invalid_limit" });
  const language = parseEnum(url.searchParams.get("language") ?? "en", ["en", "it", "de"] as const);
  if (!language) return jsonError("language must be en, it or de.", { status: 400, code: "invalid_language" });

  const token = process.env.MAPBOX_ACCESS_TOKEN?.trim();
  if (!token) {
    return jsonError("Place search is not configured yet. Add MAPBOX_ACCESS_TOKEN on the server.", {
      status: 503,
      code: "mapbox_not_configured",
    });
  }

  const endpoint = new URL("https://api.mapbox.com/search/geocode/v6/forward");
  endpoint.searchParams.set("q", query);
  if (country) endpoint.searchParams.set("country", country.toLowerCase());
  endpoint.searchParams.set("limit", String(limit));
  endpoint.searchParams.set("language", language);
  endpoint.searchParams.set("types", "place,locality,region,district");
  endpoint.searchParams.set("permanent", "true");
  endpoint.searchParams.set("access_token", token);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8_000);
    let response: Response;
    try {
      response = await fetch(endpoint, {
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    if (!response.ok) {
      return jsonError("Place search is temporarily unavailable.", { status: 502, code: "geocode_unavailable" });
    }
    const data = (await response.json()) as MapboxResponse;
    const results = (data.features ?? []).flatMap((feature) => {
      const coordinates = feature.geometry?.coordinates;
      if (!coordinates || !Number.isFinite(coordinates[0]) || !Number.isFinite(coordinates[1])) return [];
      return [
        {
          label: feature.properties?.full_address ?? feature.properties?.name ?? feature.properties?.place_formatted ?? query,
          longitude: coordinates[0],
          latitude: coordinates[1],
        },
      ];
    });
    return NextResponse.json(
      { source: "mapbox", results },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return jsonError("Unable to search for this place right now.", { status: 502, code: "geocode_unavailable" });
  }
}
