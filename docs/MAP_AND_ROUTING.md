# Map and route data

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
