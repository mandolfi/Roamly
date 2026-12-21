import { isAllowedTripPhotoUrl } from "@/domain/trips/pdf";
import { checkRateLimit, clientIp, jsonError, rateLimitedResponse } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/trip-photo?src=<catalog image URL>
 *
 * Same-origin fallback for embedding catalog photos in the downloadable
 * trip PDF: most non-Unsplash/Pexels catalog hosts send no CORS headers,
 * so the browser cannot fetch them directly. This route only ever
 * fetches URLs from the editorial catalog allowlist (exact catalog `src`
 * or its ~1200px PDF variant) — never an arbitrary URL — and returns the
 * image bytes. Rate-limited per IP; responses are cacheable because the
 * catalog URLs are immutable.
 */

const MAX_PHOTO_BYTES = 5_000_000;

export async function GET(request: Request) {
  const rate = checkRateLimit(`trip-photo:${clientIp(request)}`, { limit: 60, windowMs: 60_000 });
  if (!rate.allowed) return rateLimitedResponse(rate);

  const src = new URL(request.url).searchParams.get("src") ?? "";
  if (!isAllowedTripPhotoUrl(src)) {
    return jsonError("Photo URL is not in the Roamly catalog.", { status: 400, code: "not_in_catalog" });
  }

  let upstream: Response;
  try {
    upstream = await fetch(src, {
      signal: AbortSignal.timeout(10_000),
      headers: { Accept: "image/jpeg,image/png,image/webp,image/*" },
    });
  } catch {
    return jsonError("Photo download failed.", { status: 502, code: "upstream_failed" });
  }
  if (!upstream.ok) {
    return jsonError("Photo download failed.", { status: 502, code: "upstream_failed" });
  }
  const contentType = upstream.headers.get("content-type") ?? "";
  if (!contentType.startsWith("image/")) {
    return jsonError("Upstream did not return an image.", { status: 502, code: "not_an_image" });
  }
  const bytes = await upstream.arrayBuffer();
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_PHOTO_BYTES) {
    return jsonError("Photo is empty or too large.", { status: 502, code: "photo_too_large" });
  }
  return new Response(bytes, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=86400, immutable",
    },
  });
}
