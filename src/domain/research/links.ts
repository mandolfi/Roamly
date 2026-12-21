/**
 * External research links. Roamly does not sell travel and has no live
 * inventory: every link is a pre-filled search on a third-party site and
 * must be labelled as such (prices/availability are verified there, never
 * invented here).
 */

/** Legacy coarse categories kept for existing callers. */
export type ResearchCategory = "transport" | "stays" | "activities";

export const RESEARCH_LINK_CATEGORIES = [
  "flights",
  "trains",
  "car-rental",
  "hotels",
  "alternative-accommodation",
  "campervan",
  "museums",
  "zoos",
  "safaris",
  "concerts",
  "festivals",
  "events",
  "restaurants",
  "experiences",
] as const;

export type ResearchLinkCategory = (typeof RESEARCH_LINK_CATEGORIES)[number];

export interface ResearchQuery {
  destination: string;
  originCity?: string;
  startDate?: string;
  endDate?: string;
  adults?: number;
  children?: number;
  categories?: ResearchLinkCategory[];
}

export interface ResearchLink {
  category: ResearchLinkCategory;
  label: string;
  url: string;
  provider: string;
  note: string;
}

const EXTERNAL_NOTE = "External search — prices and availability are checked on the provider site, not in Roamly.";

function clean(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().replace(/\s+/g, " ");
}

function googleSearch(query: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

export function buildResearchLinks(query: ResearchQuery): ResearchLink[] {
  const destination = clean(query.destination);
  const origin = clean(query.originCity ?? "") || "Munich";
  const adults = Math.max(1, Math.floor(query.adults ?? 2));
  const children = Math.max(0, Math.floor(query.children ?? 0));
  const travellers = adults + children;
  const party = `${travellers} travellers (${adults} adults, ${children} children)`;
  const dates = query.startDate && query.endDate ? `${query.startDate} to ${query.endDate}` : "flexible dates";
  const dateParams =
    query.startDate && query.endDate ? `&checkin=${query.startDate}&checkout=${query.endDate}` : "";

  const all: ResearchLink[] = [
    {
      category: "flights",
      label: `Flights ${origin} → ${destination}`,
      provider: "Google Flights",
      url: `https://www.google.com/travel/flights?q=${encodeURIComponent(
        `Flights from ${origin} to ${destination} ${dates} ${party}`,
      )}`,
      note: EXTERNAL_NOTE,
    },
    {
      category: "trains",
      label: `Trains ${origin} → ${destination}`,
      provider: "Google Search",
      url: googleSearch(`train from ${origin} to ${destination}, ${dates}, ${party}, timetable and tickets`),
      note: EXTERNAL_NOTE,
    },
    {
      category: "car-rental",
      label: `Car rental in ${destination}`,
      provider: "Google Search",
      url: googleSearch(`car rental ${destination}, ${dates}, total price, insurance and cancellation`),
      note: EXTERNAL_NOTE,
    },
    {
      category: "hotels",
      label: `Hotels in ${destination}`,
      provider: "Booking.com",
      url:
        `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(destination)}` +
        `${dateParams}&group_adults=${adults}&group_children=${children}&no_rooms=1`,
      note: EXTERNAL_NOTE,
    },
    {
      category: "alternative-accommodation",
      label: `Apartments & homes in ${destination}`,
      provider: "Airbnb",
      url:
        `https://www.airbnb.com/s/${encodeURIComponent(destination)}/homes?adults=${adults}` +
        `${children > 0 ? `&children=${children}` : ""}${dateParams}`,
      note: EXTERNAL_NOTE,
    },
    {
      category: "campervan",
      label: `Campervan rental near ${destination}`,
      provider: "Google Search",
      url: googleSearch(`campervan rental ${destination}, ${dates}, ${party}, total price and mileage`),
      note: EXTERNAL_NOTE,
    },
    {
      category: "museums",
      label: `Museums in ${destination}`,
      provider: "Google Search",
      url: googleSearch(`best museums in ${destination}, opening hours and tickets, ${dates}`),
      note: EXTERNAL_NOTE,
    },
    {
      category: "zoos",
      label: `Zoos & aquariums near ${destination}`,
      provider: "Google Search",
      url: googleSearch(`zoo aquarium near ${destination}, opening hours and family tickets, ${dates}`),
      note: EXTERNAL_NOTE,
    },
    {
      category: "safaris",
      label: `Safaris & wildlife near ${destination}`,
      provider: "Google Search",
      url: googleSearch(`safari wildlife tours near ${destination}, ${dates}, ${party}`),
      note: EXTERNAL_NOTE,
    },
    {
      category: "concerts",
      label: `Concerts in ${destination}`,
      provider: "Ticketmaster",
      url: `https://www.ticketmaster.com/search?q=${encodeURIComponent(`${destination} concert`)}`,
      note: EXTERNAL_NOTE,
    },
    {
      category: "festivals",
      label: `Festivals in ${destination}`,
      provider: "Google Search",
      url: googleSearch(`festivals in ${destination}, ${dates}`),
      note: EXTERNAL_NOTE,
    },
    {
      category: "events",
      label: `Events in ${destination}`,
      provider: "Ticketmaster",
      url: `https://www.ticketmaster.com/search?q=${encodeURIComponent(destination)}`,
      note: EXTERNAL_NOTE,
    },
    {
      category: "restaurants",
      label: `Restaurants in ${destination}`,
      provider: "Google Maps",
      url: `https://www.google.com/maps/search/${encodeURIComponent(`restaurants in ${destination}`)}`,
      note: EXTERNAL_NOTE,
    },
    {
      category: "experiences",
      label: `Experiences in ${destination}`,
      provider: "GetYourGuide",
      url: `https://www.getyourguide.com/s/?q=${encodeURIComponent(destination)}`,
      note: EXTERNAL_NOTE,
    },
  ];

  if (!query.categories || query.categories.length === 0) return all;
  const wanted = new Set(query.categories);
  return all.filter((link) => wanted.has(link.category));
}

// ---------------------------------------------------------------------------
// Legacy API (existing trip UI)
// ---------------------------------------------------------------------------

export interface DestinationResearchInput {
  originCity: string;
  destination: string;
  startDate: string;
  endDate: string;
  adults: number;
  children: number;
  preferredTransportModes?: string[];
}

export function buildDestinationResearchLinks(input: DestinationResearchInput) {
  const origin = clean(input.originCity) || "Munich";
  const destination = clean(input.destination);
  const travellers = input.adults + input.children;
  const party = `${travellers} travellers (${input.adults} adults, ${input.children} children)`;
  const dates = `${input.startDate} to ${input.endDate}`;
  const modes = input.preferredTransportModes?.length
    ? input.preferredTransportModes.join(" or ")
    : "train, flight or car";
  const search = (query: string) => googleSearch(query);
  return {
    transport: search(`travel from ${origin} to ${destination}, ${dates}, ${party}, compare ${modes} prices and journey times`),
    stays: search(`family accommodation in ${destination}, ${dates}, ${party}, total price and cancellation policy`),
    activities: search(`family activities and attractions in ${destination}, ${dates}`),
  };
}

