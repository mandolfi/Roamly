import "server-only";

export type GeoResult = { name: string; lat: number; lng: number; country?: string };

/** OpenStreetMap Nominatim, low-volume use with caching by the caller. Returns null on any failure. */
export async function geocode(q: string, lang = "it"): Promise<GeoResult | null> {
  if (!q.trim()) return null;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=${lang}&q=${encodeURIComponent(q)}`;
    const r = await fetch(url, { headers: { "User-Agent": "Roamly/1.0 (family trip planner)" }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const [hit] = (await r.json()) as Array<{ lat: string; lon: string; display_name: string }>;
    return hit ? { name: hit.display_name.split(",")[0], lat: Number(hit.lat), lng: Number(hit.lon) } : null;
  } catch {
    return null;
  }
}

/** Great-circle distance in km. */
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

/** Road distance estimate: straight line × 1.25, labelled "stima" in the UI. */
export function roadKmEstimate(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  return Math.round(haversineKm(a, b) * 1.25);
}
