import { addDays, diffDays, type ISODate } from "../calendar/dates";
import { roadKmEstimate } from "../geo";
import type { BudgetRules } from "../household/types";
import type { TravelOption } from "../search";
import { msg, translate, type T } from "@/i18n/core";
import type { Party } from "./lodging";

/** How the family gets there. "auto_soste" is the car as an adventure: stops and a night on the way. "notte" is a night train. */
export type TransportMode = "aereo" | "treno" | "notte" | "auto" | "auto_soste";

export type Scenario = {
  mode: TransportMode;
  /** One way, door to door. For the car adventure: total driving hours one way. */
  hours: number;
  /** Return trip for the whole family. */
  cost: number;
  lines: Line[];
  /** Holiday days spent travelling, both ways together, beyond the first and last day. */
  extraDays: number;
  notes: string[];
  /** False when the mode makes little sense (e.g. a flight for 200 km). */
  sensible: boolean;
  /** Road km driven, return trip (car only). */
  km?: number;
};

type Pt = { lat: number; lng: number; name: string };
/** A cost line; `kind` drives what choosing the scenario puts in budget and bookings. */
export type Line = { label: string; amount: number; kind: "fuel" | "tolls" | "vignette" | "detour" | "nights" | "fare" };

const EN: T = (k, v) => translate("en", k, v);

const COUNTRY: Record<string, string> = {
  italia: "IT", italy: "IT", italien: "IT", germania: "DE", germany: "DE", deutschland: "DE", austria: "AT", österreich: "AT",
  francia: "FR", france: "FR", frankreich: "FR", spagna: "ES", spain: "ES", españa: "ES", spanien: "ES", portogallo: "PT", portugal: "PT",
  croazia: "HR", croatia: "HR", hrvatska: "HR", kroatien: "HR", slovenia: "SI", slovenija: "SI", slowenien: "SI",
  svizzera: "CH", switzerland: "CH", schweiz: "CH", suisse: "CH", grecia: "GR", greece: "GR", griechenland: "GR",
  cechia: "CZ", czechia: "CZ", "repubblica ceca": "CZ", tschechien: "CZ", "paesi bassi": "NL", netherlands: "NL", olanda: "NL", niederlande: "NL",
  belgio: "BE", belgium: "BE", belgien: "BE", danimarca: "DK", denmark: "DK", dänemark: "DK", ungheria: "HU", hungary: "HU", ungarn: "HU",
};

/** Country code from a country name in Italian, English, German or the local language. */
export function countryCode(name?: string): string | undefined {
  if (!name) return undefined;
  const n = name.trim().toLowerCase();
  return /^[a-z]{2}$/.test(n) ? n.toUpperCase() : COUNTRY[n];
}

/** Motorway toll per km, for the share of the route inside the destination country (estimate). */
const TOLL_PER_KM: Record<string, number> = { IT: 0.075, FR: 0.09, ES: 0.08, PT: 0.08, HR: 0.07, GR: 0.06 };

/** Vignettes a car from `home` to `dest` will most likely need (both ways, one purchase). */
function vignettes(home: string, dest: string, days: number, t: T): Line[] {
  const out: Line[] = [];
  const v = (label: string, amount: number) => out.push({ label, amount, kind: "vignette" });
  const viaAustria = (home === "DE" && ["IT", "SI", "HR", "HU", "GR"].includes(dest)) || (home === "IT" && ["DE", "CZ"].includes(dest)) || dest === "AT" || home === "AT";
  if (viaAustria && home !== "AT") v(t("Vignette Austria"), days <= 10 ? 12.8 : 32);
  if (home === "DE" && dest === "IT") v(t("Brenner toll (both ways)"), 23);
  if (dest === "CH" && home !== "CH") v(t("Vignette Switzerland"), 40);
  if ((dest === "SI" || dest === "HR") && home !== "SI") v(t("Vignette Slovenia"), days <= 7 ? 16 : 32);
  if (dest === "CZ" && home !== "CZ") v(t("Vignette Czechia"), 12);
  return out;
}

const round = (x: number) => Math.round(x / 10) * 10;
const r1 = (x: number) => Math.round(x * 10) / 10;

/**
 * Plane, train, car and car-as-adventure for a family, with rough door-to-door times and return costs.
 * Agent figures (travel hours seen when the destination was proposed) win over the formulas.
 */
export function transportScenarios(q: {
  home: Pt; dest: Pt; homeCountry: string; destCountry?: string; from: ISODate; to: ISODate;
  party: Party; rules: BudgetRules; agent?: TravelOption[];
  /** Stopovers the family planned on the way out (Route tab). */
  stops?: Pt[];
  /** Stopovers on the way back, when the family picked a different way. */
  returnStops?: Pt[];
  /** Car adventure: stops on the way out only, straight home. */
  returnDirect?: boolean;
}, t: T = EN): Scenario[] {
  const road = roadKmEstimate(q.home, q.dest);
  const days = Math.max(1, diffDays(q.from, q.to) + 1);
  const dest = countryCode(q.destCountry) ?? q.homeCountry;
  const people = q.party.adults + q.party.childAges.length;
  const payingTrain = q.party.adults + q.party.childAges.filter((a) => a >= 15).length;
  const seen = (m: TravelOption["mode"]) => q.agent?.find((x) => x.mode === m)?.hours;

  // Car: about 95 km/h on motorways plus a 15-minute break every 2 hours.
  const drive = seen("auto") ?? r1(road / 95 + Math.floor(road / 190) * 0.25);
  const fuel = Math.round(((road * 2 * q.rules.litersPer100) / 100) * q.rules.fuelPrice);
  const tollShare = 0.7;
  const tolls = Math.round(road * 2 * tollShare * (TOLL_PER_KM[dest] ?? 0));
  const vig = vignettes(q.homeCountry, dest, days, t);
  const carLines: Line[] = [
    { label: t("Fuel (~{km} km)", { km: road * 2 }), amount: fuel, kind: "fuel" },
    ...(tolls ? [{ label: t("Motorway tolls (estimate)"), amount: tolls, kind: "tolls" as const }] : []),
    ...vig,
  ];
  const carCost = carLines.reduce((s, l) => s + l.amount, 0);

  // Car adventure: no more than ~6 hours a day with children; each extra driving day is a night on the way.
  // Planned stopovers decide the nights out; the return is the same unless the family drives straight home.
  const outNights = q.stops?.length ? q.stops.length : drive > 6 ? Math.ceil(drive / 6) - 1 : 1;
  const own = q.returnDirect ? undefined : q.returnStops;
  const nightsOnTheWay = outNights + (q.returnDirect ? 0 : own ? own.length : outNights);
  const stopLodging = nightsOnTheWay * q.rules.lodgingPerNight;
  const chain = [q.home, ...(q.stops ?? []), q.dest];
  const along = (pts: Pt[]) => pts.slice(1).reduce((km, p, i) => km + roadKmEstimate(pts[i], p), 0);
  const detour = Math.max(0, along(chain) - road);
  // Both ways together: the way back repeats the way out unless it has its own stops.
  const backDetour = q.returnDirect ? 0 : own ? Math.max(0, along([q.dest, ...own, q.home]) - road) : detour;
  const detours = detour + backDetour;

  // Train: ~95 km/h over the rail distance, plus getting to and from the stations. Children under 15 often travel free (DB, ÖBB).
  const rail = road * 1.05;
  const train = seen("treno") ?? r1(rail / 95 + 0.75);
  const trainFare = Math.round(payingTrain * 2 * (rail * 0.1));
  const night = nightTrain(q.home, q.dest);
  // A family compartment (couchette, 4-6 berths) one way, both directions.
  const nightFare = Math.round(2 * (people <= 4 ? 260 : 330) * Math.min(1.4, Math.max(0.8, rail / 900)));

  // Plane: airport run, check-in and security, flight, transfer at arrival.
  const air = haversine(q.home, q.dest);
  const plane = seen("aereo") ?? r1(1 + 1.5 + (air / 750 + 0.4) + 1);
  const tickets = Math.round(people * 2 * (55 + air * 0.08));
  const bags = 2 * 2 * 40;
  const transfers = people * 2 * 15;

  return [
    {
      mode: "aereo", hours: plane, cost: round(tickets + bags + transfers), extraDays: 0, sensible: air >= 450,
      lines: [
        { label: t("Tickets ({n} people, return)", { n: people }), amount: tickets, kind: "fare" },
        { label: t("Two checked bags each way"), amount: bags, kind: "fare" },
        { label: t("Airport transfers"), amount: transfers, kind: "fare" },
      ],
      notes: air < 450 ? [t("Too close for a flight to save time.")] : [t("Prices move a lot: check them early.")],
    },
    {
      mode: "treno", hours: train, cost: round(trainFare), extraDays: train > 9 ? 1 : 0, sensible: true,
      lines: [{ label: t("Fares ({n} paying, return)", { n: payingTrain }), amount: trainFare, kind: "fare" }],
      notes: [
        ...(q.party.childAges.some((a) => a < 15) ? [t("Children under 15 travel free with their parents on DB and ÖBB; check the other railways.")] : []),
        ...(train > 8 ? [t("Long journey: a night train saves a day and a hotel night.")] : []),
      ],
    },
    ...(night ? [{
      mode: "notte" as const, hours: r1(train + 2), cost: round(nightFare), extraDays: 0, sensible: true,
      lines: [{ label: t("Family couchette compartment, both ways (estimate)"), amount: nightFare, kind: "fare" as const }],
      notes: [
        t("A night train runs {from} – {to} ({operator}): you sleep on board and arrive in the morning, saving a hotel night.", { from: night.from, to: night.to, operator: night.operator }),
        t("Seasonal or not every day: check the timetable for your dates."),
      ],
    }] : []),
    { mode: "auto", hours: drive, cost: round(carCost), km: road * 2, lines: carLines, extraDays: drive > 8 ? 2 : 0, sensible: true, notes: drive > 8 ? [t("Over 8 hours with children: consider a night on the way.")] : [] },
    {
      mode: "auto_soste", hours: r1(drive + detour / 95), cost: round(carCost + stopLodging + (detours * q.rules.litersPer100 * q.rules.fuelPrice) / 100),
      km: road * 2 + Math.round(detours), extraDays: nightsOnTheWay, sensible: drive >= 4,
      lines: [
        ...carLines,
        ...(detours > 5 ? [{
          label: q.returnDirect || own ? t("Detours for the stops (~{km} km)", { km: Math.round(detours) }) : t("Detours for the stops (~{km} km each way)", { km: Math.round(detour) }),
          amount: Math.round((detours * q.rules.litersPer100 * q.rules.fuelPrice) / 100), kind: "detour" as const,
        }] : []),
        {
          label: (nightsOnTheWay === 1 ? t("1 night on the way") : t("{n} nights on the way", { n: nightsOnTheWay })) + (q.returnDirect ? ` ${t("(outbound only)")}` : ""),
          amount: stopLodging, kind: "nights",
        },
      ],
      notes: [
        q.stops?.length ? t("Stops: {list}.", { list: q.stops.map((x) => x.name).join(" → ") }) : t("Ask the agent for stopovers in Route: towns and sights on the way become part of the holiday."),
      ],
    },
  ];
}

function haversine(a: Pt, b: Pt): number {
  return roadKmEstimate(a, b) / 1.25;
}

/** Prefilled searches for each mode. */
export function transportLinks(mode: TransportMode, q: { from: string; to: string; out: ISODate; back: ISODate; party: Party }): Array<{ label: string; url: string }> {
  const kids = q.party.childAges.length;
  const maps = (m: "transit" | "driving") =>
    `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", origin: q.from, destination: q.to, travelmode: m })}`;
  if (mode === "aereo") {
    const who = `${q.party.adults} adults${kids ? ` and ${kids} children` : ""}`;
    return [{ label: "Google Flights", url: `https://www.google.com/travel/flights?${new URLSearchParams({ q: `Flights from ${q.from} to ${q.to} on ${q.out} through ${q.back} for ${who}` })}` }];
  }
  if (mode === "notte") {
    return [{ label: "Nightjet", url: "https://www.nightjet.com/en" }, { label: "European Sleeper", url: "https://www.europeansleeper.eu/" }];
  }
  if (mode === "treno") {
    return [
      { label: "Google Maps", url: maps("transit") },
      { label: "Trainline", url: "https://www.thetrainline.com/" },
      { label: "DB", url: "https://int.bahn.de/en" },
    ];
  }
  return [{ label: "Google Maps", url: maps("driving") }];
}

/** Night-train hubs and the routes between them (Nightjet, EuroNight, European Sleeper; some seasonal). */
const HUBS: Record<string, Pt> = {
  München: { lat: 48.14, lng: 11.56, name: "München" }, Wien: { lat: 48.19, lng: 16.38, name: "Wien" }, Zürich: { lat: 47.38, lng: 8.54, name: "Zürich" },
  Innsbruck: { lat: 47.26, lng: 11.4, name: "Innsbruck" }, Salzburg: { lat: 47.81, lng: 13.05, name: "Salzburg" }, Graz: { lat: 47.07, lng: 15.42, name: "Graz" },
  Villach: { lat: 46.62, lng: 13.85, name: "Villach" }, Linz: { lat: 48.29, lng: 14.29, name: "Linz" }, Berlin: { lat: 52.52, lng: 13.37, name: "Berlin" },
  Hamburg: { lat: 53.55, lng: 10.01, name: "Hamburg" }, Amsterdam: { lat: 52.38, lng: 4.9, name: "Amsterdam" }, Bruxelles: { lat: 50.84, lng: 4.34, name: "Bruxelles" },
  Paris: { lat: 48.86, lng: 2.35, name: "Paris" }, Roma: { lat: 41.9, lng: 12.5, name: "Roma" }, Firenze: { lat: 43.78, lng: 11.25, name: "Firenze" },
  Bologna: { lat: 44.51, lng: 11.34, name: "Bologna" }, Venezia: { lat: 45.44, lng: 12.32, name: "Venezia" }, Milano: { lat: 45.49, lng: 9.2, name: "Milano" },
  Verona: { lat: 45.43, lng: 10.98, name: "Verona" }, "La Spezia": { lat: 44.11, lng: 9.83, name: "La Spezia" }, Zagreb: { lat: 45.8, lng: 15.98, name: "Zagreb" },
  Rijeka: { lat: 45.33, lng: 14.44, name: "Rijeka" }, Split: { lat: 43.51, lng: 16.44, name: "Split" }, Praha: { lat: 50.08, lng: 14.44, name: "Praha" },
  Budapest: { lat: 47.5, lng: 19.04, name: "Budapest" }, Düsseldorf: { lat: 51.22, lng: 6.79, name: "Düsseldorf" }, Köln: { lat: 50.94, lng: 6.96, name: "Köln" },
};
const ROUTES: Array<[string, string[], string]> = [
  ["München", ["Roma", "Firenze", "Bologna", "Venezia", "Verona", "La Spezia", "Milano", "Zagreb", "Rijeka", "Split", "Paris", "Amsterdam", "Köln", "Düsseldorf", "Budapest"], "Nightjet / EuroNight"],
  ["Wien", ["Roma", "Firenze", "Bologna", "Venezia", "Milano", "Verona", "Paris", "Bruxelles", "Amsterdam", "Hamburg", "Berlin", "Zürich", "Köln", "Düsseldorf", "Split", "Rijeka", "Zagreb"], "Nightjet / EuroNight"],
  ["Zürich", ["Hamburg", "Berlin", "Amsterdam", "Köln", "Düsseldorf", "Wien", "Graz", "Praha", "Budapest", "Zagreb", "Roma", "Venezia"], "Nightjet / EuroNight"],
  ["Innsbruck", ["Amsterdam", "Hamburg", "Köln", "Düsseldorf", "Berlin", "Roma", "Venezia", "Milano"], "Nightjet"],
  ["Salzburg", ["Venezia", "Roma", "Amsterdam", "Hamburg", "Zagreb", "Split", "Rijeka"], "Nightjet / EuroNight"],
  ["Linz", ["Roma", "Venezia", "Hamburg", "Amsterdam", "Bruxelles", "Paris"], "Nightjet"],
  ["Villach", ["Roma", "Firenze", "Bologna", "Venezia", "Milano", "Verona"], "Nightjet"],
  ["Graz", ["Zürich", "Roma", "Bologna"], "Nightjet"],
  ["Berlin", ["Paris", "Bruxelles", "Amsterdam", "Praha", "Budapest"], "Nightjet / European Sleeper"],
  ["Hamburg", ["Innsbruck", "Zürich", "Wien", "München"], "Nightjet"],
];

/** A night train between hubs within 60 km of home and of the destination, if one runs (either direction). */
export function nightTrain(home: Pt, dest: Pt): { from: string; to: string; operator: string } | null {
  const near = (p: Pt) => Object.keys(HUBS).filter((h) => roadKmEstimate(p, HUBS[h]) / 1.25 <= 60);
  const a = near(home);
  const b = near(dest);
  for (const [hub, to, operator] of ROUTES) {
    for (const x of a) for (const y of b) {
      if ((x === hub && to.includes(y)) || (y === hub && to.includes(x))) return { from: x, to: y, operator };
    }
  }
  return null;
}

/** When tickets usually go on sale, counted back from departure. */
const SALE_DAYS: Partial<Record<TransportMode, { days: number; what: string }>> = {
  treno: { days: 180, what: msg("DB and ÖBB saver fares open about 6 months ahead; Trenitalia and Italo about 4") },
  notte: { days: 180, what: msg("Nightjet sells about 6 months ahead; family compartments go first") },
  aereo: { days: 90, what: msg("European flights are usually cheapest 2-3 months ahead") },
};

export function bookingWindow(mode: TransportMode, departure: ISODate, today: ISODate): { opens: ISODate; open: boolean; note: string } | null {
  const w = SALE_DAYS[mode];
  if (!w) return null;
  const opens = addDays(departure, -w.days);
  return { opens, open: opens <= today, note: w.what };
}
