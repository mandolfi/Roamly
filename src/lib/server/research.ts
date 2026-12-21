import {
  buildResearchLinks,
  type ResearchLink,
  type ResearchLinkCategory,
  type ResearchQuery,
} from "../../domain/research/links";

/**
 * Optional live research providers (server-only keys):
 *   TICKETMASTER_API_KEY                 events / concerts / festivals
 *   AMADEUS_CLIENT_ID + AMADEUS_CLIENT_SECRET   flight offers
 *   AMADEUS_BASE_URL                     default https://test.api.amadeus.com
 *
 * Without keys (or when a provider does not apply / fails) the result is
 * pre-filled external search links. Prices are only ever copied from a
 * provider response, together with currency and retrieval time.
 */

export interface ResearchPrice {
  amount: number;
  currency: string;
  retrievedAt: string;
}

export interface ResearchItem {
  id: string;
  title: string;
  category: ResearchLinkCategory;
  provider: string;
  url?: string;
  startDate?: string;
  venue?: string;
  city?: string;
  price?: ResearchPrice;
  note?: string;
}

export interface ResearchResult {
  source: "provider" | "external-links";
  providerStatus: "ok" | "not_configured" | "not_applicable" | "provider_error";
  items: ResearchItem[];
  links: ResearchLink[];
  disclaimer: string;
  retrievedAt: string;
  warning?: string;
}

export const RESEARCH_DISCLAIMER =
  "Roamly does not sell travel. Prices, when shown, come from the named provider at the retrieval time and can change; external links open third-party searches where prices and availability must be verified.";

const EVENT_CATEGORIES: ResearchLinkCategory[] = ["events", "concerts", "festivals"];

function linkItems(links: ResearchLink[]): ResearchItem[] {
  return links.map((link) => ({
    id: `link:${link.category}`,
    title: link.label,
    category: link.category,
    provider: link.provider,
    url: link.url,
    note: link.note,
  }));
}

async function fetchJson(url: string, init: RequestInit, timeoutMs = 10_000): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, cache: "no-store" });
    if (!response.ok) throw new Error(`provider_http_${response.status}`);
    return (await response.json()) as unknown;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Ticketmaster Discovery
// ---------------------------------------------------------------------------

interface TicketmasterEvent {
  id?: string;
  name?: string;
  url?: string;
  dates?: { start?: { localDate?: string; dateTime?: string } };
  priceRanges?: Array<{ min?: number; currency?: string }>;
  _embedded?: { venues?: Array<{ name?: string; city?: { name?: string } }> };
}

async function searchTicketmaster(query: ResearchQuery, apiKey: string): Promise<ResearchItem[]> {
  const params = new URLSearchParams({
    apikey: apiKey,
    keyword: query.destination,
    size: "10",
    sort: "date,asc",
  });
  if (query.startDate) params.set("startDateTime", `${query.startDate}T00:00:00Z`);
  if (query.endDate) params.set("endDateTime", `${query.endDate}T23:59:59Z`);
  const data = (await fetchJson(`https://app.ticketmaster.com/discovery/v2/events.json?${params}`, {
    headers: { Accept: "application/json" },
  })) as { _embedded?: { events?: TicketmasterEvent[] } };

  const retrievedAt = new Date().toISOString();
  return (data._embedded?.events ?? []).flatMap((event) => {
    if (!event.id || !event.name) return [];
    const range = event.priceRanges?.[0];
    const venue = event._embedded?.venues?.[0];
    return [
      {
        id: `ticketmaster:${event.id}`,
        title: event.name,
        category: "events" as const,
        provider: "Ticketmaster",
        url: event.url,
        startDate: event.dates?.start?.dateTime ?? event.dates?.start?.localDate,
        venue: venue?.name,
        city: venue?.city?.name,
        price:
          typeof range?.min === "number" && range.currency
            ? { amount: range.min, currency: range.currency, retrievedAt }
            : undefined,
        note: "Event data from Ticketmaster Discovery; verify price and availability on the event page.",
      },
    ];
  });
}

// ---------------------------------------------------------------------------
// Amadeus flight offers (needs IATA codes in originCity/destination)
// ---------------------------------------------------------------------------

let amadeusToken: { value: string; expiresAt: number } | null = null;

async function amadeusAccessToken(baseUrl: string, clientId: string, clientSecret: string): Promise<string> {
  if (amadeusToken && amadeusToken.expiresAt > Date.now() + 30_000) return amadeusToken.value;
  const data = (await fetchJson(`${baseUrl}/v1/security/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
    }).toString(),
  })) as { access_token?: string; expires_in?: number };
  if (!data.access_token) throw new Error("amadeus_token_missing");
  amadeusToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in ?? 1800) * 1000 };
  return data.access_token;
}

interface AmadeusOffer {
  id?: string;
  price?: { total?: string; currency?: string };
  itineraries?: Array<{
    segments?: Array<{
      departure?: { iataCode?: string; at?: string };
      arrival?: { iataCode?: string; at?: string };
      carrierCode?: string;
      number?: string;
    }>;
  }>;
}

const IATA_RE = /^[A-Za-z]{3}$/;

async function searchAmadeusFlights(query: ResearchQuery): Promise<ResearchItem[] | null> {
  const clientId = process.env.AMADEUS_CLIENT_ID?.trim();
  const clientSecret = process.env.AMADEUS_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  if (!query.originCity || !IATA_RE.test(query.originCity) || !IATA_RE.test(query.destination) || !query.startDate) {
    return null; // Provider configured but query lacks IATA codes / date.
  }
  const baseUrl = (process.env.AMADEUS_BASE_URL?.trim() || "https://test.api.amadeus.com").replace(/\/$/, "");
  const token = await amadeusAccessToken(baseUrl, clientId, clientSecret);
  const params = new URLSearchParams({
    originLocationCode: query.originCity.toUpperCase(),
    destinationLocationCode: query.destination.toUpperCase(),
    departureDate: query.startDate,
    adults: String(Math.max(1, query.adults ?? 1)),
    currencyCode: "EUR",
    max: "10",
  });
  if (query.endDate) params.set("returnDate", query.endDate);
  if (query.children) params.set("children", String(query.children));
  const data = (await fetchJson(`${baseUrl}/v2/shopping/flight-offers?${params}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  })) as { data?: AmadeusOffer[] };

  const retrievedAt = new Date().toISOString();
  const isTestHost = baseUrl.includes("test.api.amadeus.com");
  return (data.data ?? []).flatMap((offer) => {
    const segments = offer.itineraries?.[0]?.segments ?? [];
    const first = segments[0];
    const last = segments[segments.length - 1];
    if (!first?.departure?.iataCode || !last?.arrival?.iataCode) return [];
    const amount = Number(offer.price?.total);
    return [
      {
        id: `amadeus:${offer.id ?? `${first.departure.at ?? ""}-${last.arrival.at ?? ""}`}`,
        title: `${first.departure.iataCode} → ${last.arrival.iataCode} (${first.carrierCode ?? ""}${first.number ?? ""})`,
        category: "flights" as const,
        provider: isTestHost ? "Amadeus (test environment)" : "Amadeus",
        startDate: first.departure.at,
        price:
          Number.isFinite(amount) && offer.price?.currency
            ? { amount, currency: offer.price.currency, retrievedAt }
            : undefined,
        note: isTestHost
          ? "Test-environment offer: not bookable, shown only to verify the integration."
          : "Flight offer from Amadeus; verify and book with the airline or a booking provider.",
      },
    ];
  });
}

// ---------------------------------------------------------------------------
// Orchestration
// ---------------------------------------------------------------------------

export async function searchResearch(query: ResearchQuery): Promise<ResearchResult> {
  const links = buildResearchLinks(query);
  const retrievedAt = new Date().toISOString();
  const categories = query.categories && query.categories.length > 0 ? query.categories : links.map((l) => l.category);

  const wantsEvents = categories.some((category) => EVENT_CATEGORIES.includes(category));
  const wantsFlights = categories.includes("flights");
  const ticketmasterKey = process.env.TICKETMASTER_API_KEY?.trim();
  const amadeusConfigured = Boolean(process.env.AMADEUS_CLIENT_ID?.trim() && process.env.AMADEUS_CLIENT_SECRET?.trim());

  const providerItems: ResearchItem[] = [];
  let attempted = false;
  let failed = false;

  if (wantsEvents && ticketmasterKey) {
    attempted = true;
    try {
      providerItems.push(...(await searchTicketmaster(query, ticketmasterKey)));
    } catch {
      failed = true;
    }
  }
  if (wantsFlights && amadeusConfigured) {
    try {
      const flights = await searchAmadeusFlights(query);
      if (flights !== null) {
        attempted = true;
        providerItems.push(...flights);
      }
    } catch {
      attempted = true;
      failed = true;
    }
  }

  if (providerItems.length > 0) {
    return {
      source: "provider",
      providerStatus: "ok",
      items: providerItems,
      links,
      disclaimer: RESEARCH_DISCLAIMER,
      retrievedAt,
      ...(failed ? { warning: "One research provider failed; results may be incomplete." } : {}),
    };
  }

  const anyConfigured = Boolean(ticketmasterKey) || amadeusConfigured;
  return {
    source: "external-links",
    providerStatus: failed ? "provider_error" : attempted ? "ok" : anyConfigured ? "not_applicable" : "not_configured",
    items: linkItems(links),
    links,
    disclaimer: RESEARCH_DISCLAIMER,
    retrievedAt,
    ...(failed
      ? { warning: "Live research provider unavailable right now; showing external search links instead." }
      : attempted
        ? { warning: "Provider returned no results for this search; showing external search links." }
        : {}),
  };
}
