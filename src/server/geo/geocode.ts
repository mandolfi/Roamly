import "server-only";

export type GeoResult = { name: string; lat: number; lng: number; country?: string };

/** OpenStreetMap Nominatim, low-volume use with caching by the caller. Returns null on any failure. */
export async function geocode(q: string, lang = "it"): Promise<GeoResult | null> {
  if (!q.trim()) return null;
  // Browser tests run without network: a fixed, deterministic point stands in for the search.
  if (process.env.ROAMLY_FAKE_AGENT === "1") return { name: q.split(",")[0], lat: 45.6 + (q.length % 10) / 100, lng: 10.6, country: "Italia" };
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=${lang}&q=${encodeURIComponent(q)}`;
    const r = await fetch(url, { headers: { "User-Agent": "Roamly/1.0 (family trip planner)" }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const [hit] = (await r.json()) as Array<{ lat: string; lon: string; display_name: string }>;
    if (!hit) return null;
    const parts = hit.display_name.split(",").map((x) => x.trim());
    return { name: parts[0], lat: Number(hit.lat), lng: Number(hit.lon), country: parts.at(-1) };
  } catch {
    return null;
  }
}

export { haversineKm, roadKmEstimate } from "@/domain/geo";
