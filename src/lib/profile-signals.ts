import type { TravelProfileSignals } from "@/domain/discovery/catalog";
import type { RoamlyState } from "./local-state";

export function profileSignals(state: RoamlyState): TravelProfileSignals {
  const p = state.profile;
  return {
    preferred_trip_styles: p.interests, preferred_transport_modes: p.transport,
    preferred_accommodation_types: p.accommodation, travel_pace: p.pace, comfort_level: p.comfort,
    visited_destinations: p.visited, wishlist_destinations: p.wishlist, avoid_destinations: p.avoid,
    annual_intentions: p.intentions.map((line) => { const [season = "", style = "", ...rest] = line.split("|").map((x) => x.trim()); return { season, style, notes: rest.join(" | ") }; }),
    climate: p.climate, max_driving_hours: p.maxDrivingHours, travelling_with_children: p.withChildren,
    prefer_less_crowded: true,
  };
}
