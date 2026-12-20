import { NextResponse } from "next/server";

type MapboxFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: { full_address?: string; name?: string; place_formatted?: string };
};
type MapboxResponse = { features?: MapboxFeature[] };

const allowedCountries = new Set(["DE", "IT", "AT", "CH", "NL", "SE", "DK", "NO"]);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim();
  const country = (url.searchParams.get("country") ?? "").toUpperCase();
  if (query.length < 2 || query.length > 120 || !allowedCountries.has(country)) {
    return NextResponse.json({ error: "Enter a place name and a supported country." }, { status: 400 });
  }
  const token = process.env.MAPBOX_ACCESS_TOKEN;
  if (!token) return NextResponse.json({ error: "Place search is not configured yet. Add MAPBOX_ACCESS_TOKEN on the server." }, { status: 503 });

  const endpoint = new URL("https://api.mapbox.com/search/geocode/v6/forward");
  endpoint.searchParams.set("q", query);
  endpoint.searchParams.set("country", country.toLowerCase());
  endpoint.searchParams.set("limit", "5");
  endpoint.searchParams.set("types", "place,locality,region,district");
  endpoint.searchParams.set("permanent", "true");
  endpoint.searchParams.set("access_token", token);

  try {
    const response = await fetch(endpoint, { headers: { Accept: "application/json" }, next: { revalidate: 86400 } });
    if (!response.ok) return NextResponse.json({ error: "Place search is temporarily unavailable." }, { status: 502 });
    const data = await response.json() as MapboxResponse;
    const results = (data.features ?? []).flatMap(feature => {
      const coordinates = feature.geometry?.coordinates;
      if (!coordinates || !Number.isFinite(coordinates[0]) || !Number.isFinite(coordinates[1])) return [];
      return [{
        label: feature.properties?.full_address ?? feature.properties?.name ?? feature.properties?.place_formatted ?? query,
        longitude: coordinates[0],
        latitude: coordinates[1],
      }];
    });
    return NextResponse.json({ results }, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch {
    return NextResponse.json({ error: "Unable to search for this place right now." }, { status: 502 });
  }
}
