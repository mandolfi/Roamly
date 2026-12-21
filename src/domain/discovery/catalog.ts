import type { Opportunity } from "../planner/types";

/**
 * Discovery catalog: curated destinations across the Roamly markets
 * (DE/IT/AT/CH/NL) with transparent, explainable scoring.
 *
 * crowdLevel / costLevel are editorial 1-5 ratings (1 = quiet / cheap,
 * 5 = very crowded / expensive), familyScore is 0-10. They are planning
 * signals, not live data. approxDriveHours is a rough drive time from
 * Central Europe (Munich area) used only for max-driving preferences.
 */

export interface TravelProfileSignals {
  preferred_trip_styles?: string[] | null;
  preferred_transport_modes?: string[] | null;
  preferred_accommodation_types?: string[] | null;
  travel_pace?: string | null;
  comfort_level?: string | null;
  visited_destinations?: string[] | null;
  wishlist_destinations?: string[] | null;
  annual_intentions?: Array<{ season?: string; style?: string; notes?: string }> | null;
  /** Destinations the household wants to avoid; heavily penalised. */
  avoid_destinations?: string[] | null;
  /** Preferred climate, e.g. "warm" | "mild" | "cool" | "alpine" | "mediterranean". */
  climate?: string | null;
  preferred_climate?: string | null;
  /** Maximum acceptable drive time in hours (rough, from Central Europe). */
  max_driving_hours?: number | null;
  /** True when the household prefers quieter, less crowded places. */
  prefer_less_crowded?: boolean | null;
  /** Highest acceptable cost level 1-5. */
  max_cost_level?: number | null;
  /** True when travelling with children (boosts familyScore). */
  travelling_with_children?: boolean | null;
}

export interface DestinationSuggestion {
  name: string;
  country: string;
  styles: string[];
  seasons: string[];
  transport: string[];
  summary: string;
  accommodation: string[];
  pace: string[];
  countryCode?: string;
  /** 1 = quiet, 5 = very crowded. */
  crowdLevel?: number;
  /** 1 = cheap, 5 = expensive. */
  costLevel?: number;
  /** 0-10 editorial family-friendliness. */
  familyScore?: number;
  climate?: string;
  approxDriveHours?: number;
  /** Popular places this destination is a quieter alternative to. */
  alternativeTo?: string[];
  score?: number;
  reasons?: string[];
}

export type CatalogDestination = Required<Omit<DestinationSuggestion, "score" | "reasons">>;

type Row = [
  name: string, country: string, countryCode: string, styles: string[], seasons: string[],
  crowd: number, cost: number, family: number, transport: string[], accommodation: string[],
  pace: string[], climate: string, driveHours: number, alternativeTo: string[], summary: string,
];
const ALL = ["spring", "summer", "autumn", "winter"];
const WARM = ["spring", "summer", "autumn"];
const ROWS: Row[] = [
  ["South Tyrol", "Italy", "IT", ["mountains", "nature", "agriturismo", "road-trip"], ALL, 4, 4, 10, ["car", "train"], ["hotel", "holiday-home", "camping", "apartment"], ["slow", "balanced", "active"], "alpine", 3.5, [], "Alpine villages, hikes and family-friendly outdoor stays."],
  ["Lake Garda", "Italy", "IT", ["beach", "nature", "resort", "road-trip"], WARM, 5, 4, 9, ["car", "train"], ["hotel", "apartment", "camping", "holiday-home", "resort"], ["slow", "balanced", "active"], "mild", 4.5, [], "Lakeside days, cycling and easy family excursions."],
  ["Tuscany", "Italy", "IT", ["agriturismo", "culture", "nature", "road-trip"], WARM, 4, 4, 8, ["car", "train", "plane"], ["agriturismo", "holiday-home", "hotel", "apartment"], ["slow", "balanced"], "mediterranean", 7, [], "Countryside stays, historic towns and slower days."],
  ["Umbria", "Italy", "IT", ["agriturismo", "culture", "nature", "road-trip"], WARM, 2, 3, 7, ["car", "train"], ["agriturismo", "holiday-home", "hotel", "apartment"], ["slow", "balanced"], "mediterranean", 8, ["Tuscany"], "Hill towns and green valleys, like Tuscany without the crowds."],
  ["Marche coast & hills", "Italy", "IT", ["beach", "agriturismo", "nature", "road-trip"], WARM, 2, 3, 7, ["car", "train"], ["agriturismo", "holiday-home", "hotel", "apartment", "camping"], ["slow", "balanced"], "mediterranean", 8.5, ["Tuscany", "Lake Garda"], "Sandy Adriatic beaches backed by quiet hill towns."],
  ["Piedmont Langhe", "Italy", "IT", ["agriturismo", "culture", "food", "road-trip"], WARM, 2, 3, 6, ["car", "train"], ["agriturismo", "hotel", "holiday-home"], ["slow", "balanced"], "mild", 6.5, ["Tuscany"], "Vineyard hills, truffles and small wine towns."],
  ["Lake Como", "Italy", "IT", ["nature", "culture", "resort"], WARM, 5, 5, 7, ["car", "train"], ["hotel", "apartment", "holiday-home"], ["slow", "balanced"], "mild", 5, [], "Grand villas and ferry hops between lakeside towns."],
  ["Lake Molveno & Trentino", "Italy", "IT", ["mountains", "nature", "beach", "road-trip"], WARM, 3, 3, 9, ["car", "train"], ["hotel", "apartment", "camping", "holiday-home"], ["slow", "balanced", "active"], "alpine", 4, ["Lake Garda", "South Tyrol"], "Clear alpine lake under the Brenta Dolomites, calmer than Garda."],
  ["Aosta Valley", "Italy", "IT", ["mountains", "nature", "road-trip"], ALL, 2, 3, 7, ["car", "train"], ["hotel", "apartment", "holiday-home", "camping"], ["balanced", "active"], "alpine", 6.5, ["Swiss Alps", "South Tyrol"], "Castles and high Alpine valleys below Mont Blanc."],
  ["Friuli & Julian Alps", "Italy", "IT", ["mountains", "nature", "culture", "road-trip"], WARM, 2, 3, 7, ["car", "train"], ["hotel", "agriturismo", "apartment", "camping"], ["slow", "balanced", "active"], "alpine", 5.5, ["South Tyrol", "Lake Garda"], "Turquoise rivers, border towns and uncrowded trails."],
  ["Abruzzo national parks", "Italy", "IT", ["mountains", "nature", "road-trip"], WARM, 1, 2, 7, ["car"], ["agriturismo", "holiday-home", "hotel", "camping"], ["slow", "balanced", "active"], "mediterranean", 10, ["Tuscany"], "Wild Apennine parks, medieval villages, very few tourists."],
  ["Puglia", "Italy", "IT", ["beach", "culture", "agriturismo", "road-trip"], WARM, 4, 3, 7, ["plane", "car", "train"], ["agriturismo", "holiday-home", "hotel", "apartment"], ["slow", "balanced"], "mediterranean", 13, [], "White towns, trulli and long Adriatic/Ionian beaches."],
  ["Sicily east coast", "Italy", "IT", ["beach", "culture", "nature", "road-trip"], ALL, 4, 3, 8, ["plane", "car"], ["hotel", "apartment", "holiday-home", "agriturismo"], ["balanced", "active"], "mediterranean", 16, [], "Etna, baroque towns and warm sea well into autumn."],
  ["Sardinia north", "Italy", "IT", ["beach", "nature", "resort"], ["spring", "summer", "autumn"], 4, 4, 8, ["plane", "ferry", "car"], ["hotel", "apartment", "holiday-home", "camping", "resort"], ["slow", "balanced"], "mediterranean", 14, [], "Granite coves and clear water around the Maddalena islands."],
  ["Emilia-Romagna Apennines", "Italy", "IT", ["agriturismo", "nature", "food", "road-trip"], WARM, 2, 3, 7, ["car", "train"], ["agriturismo", "holiday-home", "hotel"], ["slow", "balanced"], "mild", 6, ["Tuscany"], "Food country: parmesan, balsamic and quiet ridge villages."],
  ["Vienna", "Austria", "AT", ["city", "culture"], ALL, 4, 4, 8, ["train", "car", "plane"], ["hotel", "apartment"], ["balanced", "active"], "mild", 4, [], "Museums, parks and a compact city break."],
  ["Salzburg & Salzkammergut", "Austria", "AT", ["mountains", "nature", "culture", "road-trip"], ALL, 4, 4, 8, ["train", "car"], ["hotel", "holiday-home", "camping", "apartment"], ["slow", "balanced", "active"], "alpine", 2, [], "Lakes, mountains and historic towns in one trip."],
  ["Carinthian lakes", "Austria", "AT", ["beach", "nature", "mountains", "road-trip"], WARM, 3, 3, 9, ["car", "train"], ["hotel", "apartment", "camping", "holiday-home"], ["slow", "balanced", "active"], "mild", 3.5, ["Lake Garda"], "Warm swimming lakes with Alpine backdrops, gentler prices."],
  ["Styria wine & spa country", "Austria", "AT", ["agriturismo", "nature", "food", "road-trip"], WARM, 2, 3, 7, ["car", "train"], ["hotel", "holiday-home", "agriturismo", "apartment"], ["slow", "balanced"], "mild", 4.5, ["Tuscany", "Vienna"], "Vineyard roads, thermal spas and Graz for a city day."],
  ["Wachau & Danube", "Austria", "AT", ["culture", "nature", "road-trip"], WARM, 3, 3, 7, ["car", "train", "bike"], ["hotel", "holiday-home", "apartment"], ["slow", "balanced"], "mild", 4, ["Vienna"], "Apricot orchards, abbeys and easy Danube cycling."],
  ["Neusiedl & Burgenland", "Austria", "AT", ["nature", "beach", "road-trip"], WARM, 2, 3, 8, ["car", "train", "bike"], ["hotel", "apartment", "camping", "holiday-home"], ["slow", "balanced"], "mild", 5, ["Lake Garda", "Vienna"], "Shallow steppe lake, reed beds and family cycling loops."],
  ["Swiss Alps", "Switzerland", "CH", ["mountains", "nature"], ALL, 4, 5, 8, ["train", "car"], ["hotel", "holiday-home", "camping"], ["slow", "balanced"], "alpine", 4, [], "Scenic rail journeys, mountain villages and trails."],
  ["Bernese Oberland", "Switzerland", "CH", ["mountains", "nature", "road-trip"], ALL, 4, 5, 8, ["train", "car"], ["hotel", "apartment", "holiday-home", "camping"], ["balanced", "active"], "alpine", 5, ["Swiss Alps"], "Waterfalls and car-free villages under the Eiger."],
  ["Graubünden", "Switzerland", "CH", ["mountains", "nature", "road-trip"], ALL, 3, 5, 8, ["train", "car"], ["hotel", "apartment", "holiday-home", "camping"], ["slow", "balanced", "active"], "alpine", 3.5, ["Swiss Alps", "South Tyrol"], "High valleys and the Bernina line, spread-out and calm."],
  ["Ticino", "Switzerland", "CH", ["nature", "culture", "beach", "road-trip"], WARM, 3, 5, 8, ["train", "car"], ["hotel", "apartment", "camping", "holiday-home"], ["slow", "balanced"], "mediterranean", 5, ["Lake Como", "Lake Garda"], "Italian-speaking lakes and palm trees, Swiss order."],
  ["Lake Lucerne", "Switzerland", "CH", ["mountains", "nature", "culture"], ALL, 4, 5, 8, ["train", "car", "ferry"], ["hotel", "apartment", "holiday-home"], ["slow", "balanced"], "alpine", 4, ["Lake Como"], "Steamer boats, cog railways and lakeside villages."],
  ["Amsterdam & Utrecht", "Netherlands", "NL", ["city", "culture"], WARM, 5, 4, 7, ["train", "car", "plane"], ["hotel", "apartment"], ["balanced", "active"], "cool", 8, [], "Canals, museums and easy city-to-city connections."],
  ["Dutch coast", "Netherlands", "NL", ["beach", "nature", "road-trip"], ["spring", "summer"], 4, 4, 8, ["train", "car"], ["holiday-home", "camping", "hotel", "apartment"], ["slow", "balanced"], "cool", 8, [], "Dunes, beaches and relaxed coastal towns."],
  ["Friesland & Wadden Islands", "Netherlands", "NL", ["beach", "nature", "road-trip"], ["spring", "summer", "autumn"], 2, 3, 8, ["car", "train", "ferry", "bike"], ["holiday-home", "camping", "hotel", "apartment"], ["slow", "balanced"], "cool", 9, ["Dutch coast", "Amsterdam & Utrecht"], "Mudflat walks, island bikes and wide skies."],
  ["Veluwe", "Netherlands", "NL", ["nature", "road-trip"], WARM, 2, 3, 8, ["car", "train", "bike"], ["holiday-home", "camping", "hotel"], ["slow", "balanced", "active"], "cool", 8, ["Amsterdam & Utrecht"], "Forest, heath and free white bikes in the national park."],
  ["Limburg hills", "Netherlands", "NL", ["nature", "culture", "food", "road-trip"], WARM, 3, 3, 7, ["car", "train", "bike"], ["hotel", "holiday-home", "apartment"], ["slow", "balanced"], "mild", 6.5, ["Amsterdam & Utrecht"], "The hilly, Burgundian south: Maastricht and orchard lanes."],
  ["Bavarian lakes", "Germany", "DE", ["mountains", "nature", "beach"], WARM, 3, 3, 9, ["train", "car"], ["hotel", "holiday-home", "camping", "apartment"], ["slow", "balanced", "active"], "alpine", 1, [], "Short transfers, lakeside swimming and mountain walks."],
  ["Allgäu", "Germany", "DE", ["mountains", "nature", "road-trip"], ALL, 3, 3, 8, ["car", "train"], ["hotel", "holiday-home", "apartment", "camping"], ["slow", "balanced", "active"], "alpine", 2, ["South Tyrol", "Swiss Alps"], "Green pre-Alps, castles and family hiking without Alpine prices."],
  ["Berlin", "Germany", "DE", ["city", "culture", "theme-parks"], ALL, 4, 3, 8, ["train", "car", "plane"], ["hotel", "apartment"], ["balanced", "active"], "cool", 6, [], "Museums, neighbourhoods and attractions for mixed ages."],
  ["Black Forest", "Germany", "DE", ["nature", "mountains", "road-trip"], ALL, 3, 3, 8, ["car", "train"], ["hotel", "holiday-home", "apartment", "camping"], ["slow", "balanced", "active"], "cool", 3.5, ["Swiss Alps"], "Pine forests, waterfalls and cuckoo-clock villages."],
  ["Lake Constance", "Germany", "DE", ["beach", "nature", "culture", "road-trip"], WARM, 4, 4, 8, ["car", "train", "ferry", "bike"], ["hotel", "apartment", "camping", "holiday-home"], ["slow", "balanced"], "mild", 3, ["Lake Garda", "Lake Como"], "Three-country lake with island gardens and cycle paths."],
  ["Baltic coast & Rügen", "Germany", "DE", ["beach", "nature", "road-trip"], ["spring", "summer", "autumn"], 4, 3, 9, ["car", "train"], ["hotel", "apartment", "holiday-home", "camping"], ["slow", "balanced"], "cool", 8.5, ["Dutch coast"], "Chalk cliffs, piers and long shallow beaches for children."],
  ["East Frisia & North Sea islands", "Germany", "DE", ["beach", "nature", "road-trip"], ["spring", "summer", "autumn"], 3, 3, 8, ["car", "train", "ferry", "bike"], ["holiday-home", "apartment", "hotel", "camping"], ["slow", "balanced"], "cool", 9, ["Dutch coast"], "Car-free islands, mudflats and seal watching."],
  ["Moselle valley", "Germany", "DE", ["culture", "nature", "food", "road-trip"], WARM, 3, 3, 7, ["car", "train", "bike"], ["hotel", "holiday-home", "apartment"], ["slow", "balanced"], "mild", 5.5, ["Tuscany"], "Steep vineyards, castles and riverside cycle paths."],
  ["Saxon Switzerland", "Germany", "DE", ["mountains", "nature", "road-trip"], WARM, 3, 2, 8, ["car", "train"], ["hotel", "apartment", "holiday-home", "camping"], ["balanced", "active"], "cool", 5, ["Swiss Alps"], "Sandstone towers and ladders above the Elbe, near Dresden."],
  ["Harz mountains", "Germany", "DE", ["mountains", "nature", "culture", "road-trip"], ALL, 2, 2, 8, ["car", "train"], ["hotel", "holiday-home", "apartment", "camping"], ["slow", "balanced", "active"], "cool", 5.5, ["Black Forest", "Berlin"], "Steam trains, half-timbered towns and forest trails."],
];

export const DESTINATION_CATALOG: CatalogDestination[] = ROWS.map(
  ([name, country, countryCode, styles, seasons, crowdLevel, costLevel, familyScore,
    transport, accommodation, pace, climate, approxDriveHours, alternativeTo, summary]) => ({
    name, country, countryCode, styles, seasons, crowdLevel, costLevel, familyScore,
    transport, accommodation, pace, climate, approxDriveHours, alternativeTo, summary,
  }),
);

const normalize = (value: string) =>
  value.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

export function getDestination(name: string): CatalogDestination | undefined {
  const needle = normalize(name);
  return DESTINATION_CATALOG.find((place) =>
    normalize(place.name) === needle ||
    normalize(place.name).includes(needle) ||
    needle.includes(normalize(place.name)));
}

function containsPlace(values: string[], place: CatalogDestination): boolean {
  const candidates = [place.name, place.country];
  return values.some((v) => candidates.some((c) =>
    normalize(v).includes(normalize(c)) || normalize(c).includes(normalize(v))));
}

export function seasonForDate(date: string): string {
  const month = Number(date.slice(5, 7));
  if ([12, 1, 2].includes(month)) return "winter";
  if ([3, 4, 5].includes(month)) return "spring";
  if ([6, 7, 8].includes(month)) return "summer";
  return "autumn";
}

function scoreDestination(
  place: CatalogDestination,
  season: string,
  profile: TravelProfileSignals | null | undefined,
): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];
  const styles = profile?.preferred_trip_styles ?? [];
  const transport = profile?.preferred_transport_modes ?? [];
  const visited = profile?.visited_destinations ?? [];
  const wishlist = profile?.wishlist_destinations ?? [];
  const avoid = profile?.avoid_destinations ?? [];
  const intentions = (profile?.annual_intentions ?? [])
    .filter((i) => !i.season || normalize(i.season).includes(season) || normalize(i.season) === "anytime");
  const intentionStyles = intentions.map((i) => normalize(i.style ?? ""));

  if (place.seasons.includes(season)) { score += 4; reasons.push(`good seasonal fit for ${season}`); }
  else { score -= 6; reasons.push(`weak seasonal fit for ${season}`); }
  const matchingStyles = place.styles.filter((s) => styles.includes(s));
  if (matchingStyles.length) { score += matchingStyles.length * 6; reasons.push(`matches ${matchingStyles.join(", ")} preferences`); }
  const matchingIntent = place.styles.filter((s) => intentionStyles.some((i) => i && i.includes(s)));
  if (matchingIntent.length) { score += matchingIntent.length * 8; reasons.push("matches an annual travel intention"); }
  if (transport.length && place.transport.some((t) => transport.includes(t))) {
    score += 2; reasons.push("works with a preferred transport mode");
  }
  const preferredStays = profile?.preferred_accommodation_types ?? [];
  if (preferredStays.length && place.accommodation.some((t) => preferredStays.includes(t))) {
    score += 4; reasons.push("has accommodation styles you prefer");
  }
  if (profile?.travel_pace && place.pace.includes(profile.travel_pace)) {
    score += 2; reasons.push("fits your preferred travel pace");
  }
  const climate = profile?.preferred_climate ?? profile?.climate;
  if (climate) {
    if (normalize(climate) === normalize(place.climate)) { score += 4; reasons.push(`matches your ${climate} climate preference`); }
    else if (normalize(climate) === "warm" && place.climate === "mediterranean") { score += 4; reasons.push("warm Mediterranean climate"); }
    else if (normalize(climate) === "warm" && place.climate === "cool") { score -= 4; reasons.push("cooler than your climate preference"); }
  }
  if (profile?.max_driving_hours != null) {
    if (place.approxDriveHours <= profile.max_driving_hours) {
      score += 2; reasons.push(`within your ~${profile.max_driving_hours}h driving limit`);
    } else {
      score -= Math.min(12, (place.approxDriveHours - profile.max_driving_hours) * 2);
      reasons.push(`about ${place.approxDriveHours}h drive, beyond your ${profile.max_driving_hours}h limit`);
    }
  }
  if (profile?.prefer_less_crowded) {
    score += (3 - place.crowdLevel) * 2;
    if (place.crowdLevel <= 2) reasons.push("quieter, less crowded");
    if (place.crowdLevel >= 5) reasons.push("very crowded in season");
  }
  if (profile?.max_cost_level != null && place.costLevel > profile.max_cost_level) {
    score -= (place.costLevel - profile.max_cost_level) * 4;
    reasons.push("above your preferred cost level");
  }
  const familyWeight = profile?.travelling_with_children ? 0.8 : 0.4;
  score += place.familyScore * familyWeight;
  if (place.familyScore >= 9) reasons.push("very family-friendly");
  if (containsPlace(wishlist, place)) { score += 25; reasons.push("on your travel wishlist"); }
  if (containsPlace(visited, place)) { score -= 30; reasons.push("already visited — shown lower"); }
  if (containsPlace(avoid, place)) { score -= 60; reasons.push("on your avoid list — shown last"); }
  return { score: Math.round(score * 10) / 10, reasons };
}

/**
 * Ranked destination suggestions for an opportunity window. Same signature
 * as the original planner recommendations; results now also carry
 * crowdLevel/costLevel/familyScore/climate/alternativeTo and reasons.
 */
export function recommendDestinations(
  opportunity: Opportunity,
  profile: TravelProfileSignals | null | undefined,
  limit = 3,
): DestinationSuggestion[] {
  const season = seasonForDate(opportunity.startDate);
  return DESTINATION_CATALOG
    .map((place) => ({ ...place, ...scoreDestination(place, season, profile) }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, Math.max(0, limit));
}

/**
 * Quieter alternatives to a (typically crowded) destination: similar styles
 * and seasons, lower crowdLevel first. Returns [] for unknown destinations
 * with no catalogued alternatives.
 */
export function findAlternatives(
  destinationName: string,
  profile?: TravelProfileSignals | null,
  limit = 3,
): DestinationSuggestion[] {
  const target = getDestination(destinationName);
  const season = "summer";
  const candidates = DESTINATION_CATALOG.filter((place) => {
    if (target && place.name === target.name) return false;
    if (place.alternativeTo.some((name) => normalize(name) === normalize(destinationName))) return true;
    if (!target) return false;
    const sharedStyles = place.styles.filter((s) => target.styles.includes(s)).length;
    return sharedStyles >= 2 && place.crowdLevel < target.crowdLevel;
  });
  return candidates
    .map((place) => {
      const base = scoreDestination(place, season, profile);
      const reasons = [...base.reasons];
      let bonus = 0;
      if (target) {
        const shared = place.styles.filter((s) => target.styles.includes(s));
        bonus += shared.length * 3;
        if (shared.length) reasons.unshift(`similar ${shared.join(", ")} feel to ${target.name}`);
        if (place.crowdLevel < target.crowdLevel) {
          bonus += (target.crowdLevel - place.crowdLevel) * 4;
          reasons.unshift(`less crowded than ${target.name} (${place.crowdLevel}/5 vs ${target.crowdLevel}/5)`);
        }
        if (place.costLevel < target.costLevel) reasons.push("typically cheaper");
      }
      if (place.alternativeTo.some((name) => normalize(name) === normalize(destinationName))) {
        bonus += 6;
        reasons.unshift(`catalogued alternative to ${destinationName}`);
      }
      return { ...place, score: Math.round((base.score + bonus) * 10) / 10, reasons };
    })
    .sort((a, b) => b.score - a.score || a.crowdLevel - b.crowdLevel || a.name.localeCompare(b.name))
    .slice(0, Math.max(0, limit));
}
