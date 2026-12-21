# Map and route data

**Status (2026-12-21):** map + driving-route preview + optional Mapbox
geocoding implemented; no Mapbox token provisioned yet and the public OSRM
demo is **not** a production routing service. Configuration lives in
`.env.example` (`MAPBOX_ACCESS_TOKEN`, `ROUTING_PROVIDER`,
`ROUTING_BASE_URL`); provisioning steps in `docs/SETUP_CHECKLIST.md` §5.
Route results are estimates with provenance, never booking-grade ETAs, and
the driving route must not be presented as multi-modal travel time.

## Current MVP implementation

- Map rendering: Leaflet 1.9.4 loaded in the browser.
- Basemap: OpenStreetMap standard raster tiles.
- Attribution is displayed on the map: © OpenStreetMap contributors.
- Driving route preview: public OSRM demo endpoint (`router.project-osrm.org`).
- The route request is made only when at least two itinerary stops have valid coordinates.
- The map displays the returned road geometry and an indicative total driving distance and duration.
- If routing is unavailable, the map falls back to a dashed straight line between stops and labels the route estimate unavailable.

## Important limitations

The public OSRM demo service is for demonstration and evaluation, not a production service-level commitment. It does not provide live traffic, guaranteed availability, or booking-grade ETAs. The displayed route is a driving route even when a trip contains rail, ferry, flight, or mixed transport legs. It must not be presented as the itinerary's complete multi-modal travel time.

Before production:
1. Select a supported routing provider or operate a self-hosted OSRM/Valhalla instance.
2. Put the routing base URL behind server-side configuration and apply caching, request throttling, and error monitoring.
3. Request routes per transport leg and use a mode-compatible provider for rail, ferry, cycling, walking, and flights.
4. Store route provider, retrieval timestamp, profile/mode, distance, duration, and geometry separately from user-entered estimates.
5. Verify the applicable tile and routing service terms, attribution, and usage limits.

## Data quality

A route can only be calculated for stops with latitude and longitude. Coordinates are editable in the Trip Planner and are persisted in Supabase by migration `0008_trip_stop_coordinates.sql`. Coordinates should eventually be populated through a place-search/geocoding provider with explicit user confirmation, rather than silently guessing ambiguous destination names.

## Place search / geocoding

The Trip Planner has an explicit, user-triggered place search for each stop. It uses the Mapbox Geocoding v6 forward endpoint through the server route `/api/geocode`. Results are presented for confirmation; coordinates are only applied after the user selects a match.

Configuration:
- Set `MAPBOX_ACCESS_TOKEN` as a server-only environment variable.
- The endpoint requests `permanent=true` because selected coordinates are stored with the trip. This requires a Mapbox account/token enabled for permanent geocoding and may incur charges under the applicable Mapbox terms.
- Never expose the secret token with a `NEXT_PUBLIC_` prefix.
- The search is not autocomplete and does not run automatically while the user types.
- The country filter is restricted to the initial MVP country set plus the sample Sweden/Nordics trip.

Before production:
1. Add authenticated request controls and application-level rate limiting / abuse protection.
2. Confirm Mapbox permanent-geocoding eligibility, pricing, storage rights, attribution, and privacy terms for the chosen account.
3. Add provider switching and cache policy behind the server route.
4. Add tests for ambiguous results, provider errors, invalid coordinates, and country filtering.
