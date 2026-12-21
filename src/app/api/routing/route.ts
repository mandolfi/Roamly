import { NextResponse } from "next/server";
import { checkRateLimit, clientIp, jsonError, parseEnum, rateLimitedResponse } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/routing?mode=driving|walking|cycling&coords=lng,lat;lng,lat[;...]
 * 200: { source: "osrm"|"straight-line-fallback", mode, distanceMeters,
 *        durationSeconds, geometry: { type: "LineString", coordinates },
 *        warning? }
 *
 * Proxies the public FOSSGIS OSRM demo routers (no key, fair-use). When
 * OSRM is unreachable the response falls back to a clearly labelled
 * straight-line (haversine) estimate with a mode-based duration guess.
 */

type RoutingMode = "driving" | "walking" | "cycling";

const OSRM_HOSTS: Record<RoutingMode, string> = {
  driving: "https://routing.openstreetmap.de/routed-car",
  walking: "https://routing.openstreetmap.de/routed-foot",
  cycling: "https://routing.openstreetmap.de/routed-bike",
};

/** Rough average speeds (m/s) for the labelled fallback duration only. */
const FALLBACK_SPEED_MPS: Record<RoutingMode, number> = {
  driving: 22,
  cycling: 4.2,
  walking: 1.4,
};

function parseCoords(raw: string | null): Array<[number, number]> | null {
  if (!raw || raw.length > 2000) return null;
  const parts = raw.split(";");
  if (parts.length < 2 || parts.length > 25) return null;
  const coords: Array<[number, number]> = [];
  for (const part of parts) {
    const [lngRaw, latRaw, extra] = part.split(",");
    if (extra !== undefined || lngRaw === undefined || latRaw === undefined) return null;
    const lng = Number(lngRaw);
    const lat = Number(latRaw);
    if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
    if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return null;
    coords.push([lng, lat]);
  }
  return coords;
}

function haversineMeters([lng1, lat1]: [number, number], [lng2, lat2]: [number, number]): number {
  const radius = 6_371_000;
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(a)));
}

function straightLineFallback(mode: RoutingMode, coords: Array<[number, number]>) {
  let distanceMeters = 0;
  for (let i = 1; i < coords.length; i += 1) {
    distanceMeters += haversineMeters(coords[i - 1], coords[i]);
  }
  return {
    source: "straight-line-fallback" as const,
    mode,
    distanceMeters: Math.round(distanceMeters),
    durationSeconds: Math.round(distanceMeters / FALLBACK_SPEED_MPS[mode]),
    geometry: { type: "LineString" as const, coordinates: coords },
    warning:
      "Routing provider unavailable: distance is a straight-line estimate and duration is a rough guess, not a routed journey.",
  };
}

interface OsrmResponse {
  code?: string;
  routes?: Array<{
    distance?: number;
    duration?: number;
    geometry?: { type?: string; coordinates?: Array<[number, number]> };
  }>;
}

export async function GET(request: Request) {
  const rate = checkRateLimit(`routing:ip:${clientIp(request)}`, { limit: 60, windowMs: 60_000 });
  if (!rate.allowed) return rateLimitedResponse(rate);

  const url = new URL(request.url);
  const mode = parseEnum(url.searchParams.get("mode") ?? "driving", ["driving", "walking", "cycling"] as const);
  if (!mode) {
    return jsonError("mode must be driving, walking or cycling.", { status: 400, code: "invalid_mode" });
  }
  const coords = parseCoords(url.searchParams.get("coords"));
  if (!coords) {
    return jsonError("coords must be 2-25 'lng,lat' pairs separated by ';' with valid ranges.", {
      status: 400,
      code: "invalid_coords",
    });
  }

  const coordPath = coords.map(([lng, lat]) => `${lng},${lat}`).join(";");
  const endpoint = `${OSRM_HOSTS[mode]}/route/v1/driving/${coordPath}?overview=full&geometries=geojson&steps=false`;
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
    if (!response.ok) throw new Error(`osrm_http_${response.status}`);
    const data = (await response.json()) as OsrmResponse;
    const route = data.code === "Ok" ? data.routes?.[0] : undefined;
    if (
      !route ||
      typeof route.distance !== "number" ||
      typeof route.duration !== "number" ||
      !Array.isArray(route.geometry?.coordinates)
    ) {
      return NextResponse.json(straightLineFallback(mode, coords), {
        headers: { "Cache-Control": "no-store" },
      });
    }
    return NextResponse.json(
      {
        source: "osrm",
        mode,
        distanceMeters: Math.round(route.distance),
        durationSeconds: Math.round(route.duration),
        geometry: { type: "LineString", coordinates: route.geometry.coordinates },
      },
      { headers: { "Cache-Control": "public, max-age=3600" } },
    );
  } catch {
    return NextResponse.json(straightLineFallback(mode, coords), {
      headers: { "Cache-Control": "no-store" },
    });
  }
}
