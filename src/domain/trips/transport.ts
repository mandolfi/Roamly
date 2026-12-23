import { diffDays, type ISODate } from "../calendar/dates";
import { roadKmEstimate } from "../geo";
import type { BudgetRules } from "../household/types";
import type { TravelOption } from "../search";
import type { Party } from "./lodging";

/** How the family gets there. "auto_soste" is the car as an adventure: stops and a night on the way. */
export type TransportMode = "aereo" | "treno" | "auto" | "auto_soste";

export type Scenario = {
  mode: TransportMode;
  /** One way, door to door. For the car adventure: total driving hours one way. */
  hours: number;
  /** Return trip for the whole family. */
  cost: number;
  lines: Array<{ label: string; amount: number }>;
  /** Holiday days spent travelling, both ways together, beyond the first and last day. */
  extraDays: number;
  notes: string[];
  /** False when the mode makes little sense (e.g. a flight for 200 km). */
  sensible: boolean;
  /** Road km driven, return trip (car only). */
  km?: number;
};

type Pt = { lat: number; lng: number; name: string };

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
function vignettes(home: string, dest: string, days: number): Array<{ label: string; amount: number }> {
  const out: Array<{ label: string; amount: number }> = [];
  const viaAustria = (home === "DE" && ["IT", "SI", "HR", "HU", "GR"].includes(dest)) || (home === "IT" && ["DE", "CZ"].includes(dest)) || dest === "AT" || home === "AT";
  if (viaAustria && home !== "AT") out.push({ label: "Vignette Austria", amount: days <= 10 ? 12.8 : 32 });
  if (home === "DE" && dest === "IT") out.push({ label: "Brenner toll (both ways)", amount: 23 });
  if (dest === "CH" && home !== "CH") out.push({ label: "Vignette Switzerland", amount: 40 });
  if ((dest === "SI" || dest === "HR") && home !== "SI") out.push({ label: "Vignette Slovenia", amount: days <= 7 ? 16 : 32 });
  if (dest === "CZ" && home !== "CZ") out.push({ label: "Vignette Czechia", amount: 12 });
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
}): Scenario[] {
  const road = roadKmEstimate(q.home, q.dest);
  const days = Math.max(1, diffDays(q.from, q.to) + 1);
  const dest = countryCode(q.destCountry) ?? q.homeCountry;
  const people = q.party.adults + q.party.childAges.length;
  const payingTrain = q.party.adults + q.party.childAges.filter((a) => a >= 15).length;
  const seen = (m: TravelOption["mode"]) => q.agent?.find((t) => t.mode === m)?.hours;

  // Car: about 95 km/h on motorways plus a 15-minute break every 2 hours.
  const drive = seen("auto") ?? r1(road / 95 + Math.floor(road / 190) * 0.25);
  const fuel = Math.round(((road * 2 * q.rules.litersPer100) / 100) * q.rules.fuelPrice);
  const tollShare = 0.7;
  const tolls = Math.round(road * 2 * tollShare * (TOLL_PER_KM[dest] ?? 0));
  const vig = vignettes(q.homeCountry, dest, days);
  const carLines = [
    { label: `Fuel (~${road * 2} km)`, amount: fuel },
    ...(tolls ? [{ label: "Motorway tolls (estimate)", amount: tolls }] : []),
    ...vig,
  ];
  const carCost = carLines.reduce((s, l) => s + l.amount, 0);

  // Car adventure: no more than ~6 hours a day with children; each extra driving day is a night on the way.
  const nightsOnTheWay = drive > 6 ? Math.ceil(drive / 6) - 1 : 1;
  const stopLodging = nightsOnTheWay * 2 * q.rules.lodgingPerNight;

  // Train: ~95 km/h over the rail distance, plus getting to and from the stations. Children under 15 often travel free (DB, ÖBB).
  const rail = road * 1.05;
  const train = seen("treno") ?? r1(rail / 95 + 0.75);
  const trainFare = Math.round(payingTrain * 2 * (rail * 0.1));

  // Plane: airport run, check-in and security, flight, transfer at arrival.
  const air = haversine(q.home, q.dest);
  const plane = seen("aereo") ?? r1(1 + 1.5 + (air / 750 + 0.4) + 1);
  const tickets = Math.round(people * 2 * (55 + air * 0.08));
  const bags = 2 * 2 * 40;
  const transfers = people * 2 * 15;

  return [
    {
      mode: "aereo", hours: plane, cost: round(tickets + bags + transfers), extraDays: 0, sensible: air >= 450,
      lines: [{ label: `Tickets (${people} people, return)`, amount: tickets }, { label: "Two checked bags each way", amount: bags }, { label: "Airport transfers", amount: transfers }],
      notes: air < 450 ? ["Too close for a flight to save time."] : ["Prices move a lot: check them early."],
    },
    {
      mode: "treno", hours: train, cost: round(trainFare), extraDays: train > 9 ? 1 : 0, sensible: true,
      lines: [{ label: `Fares (${payingTrain} paying, return)`, amount: trainFare }],
      notes: [
        ...(q.party.childAges.some((a) => a < 15) ? ["Children under 15 travel free with their parents on DB and ÖBB; check the other railways."] : []),
        ...(train > 8 ? ["Long journey: a night train saves a day and a hotel night."] : []),
      ],
    },
    { mode: "auto", hours: drive, cost: round(carCost), km: road * 2, lines: carLines, extraDays: drive > 8 ? 2 : 0, sensible: true, notes: drive > 8 ? ["Over 8 hours with children: consider a night on the way."] : [] },
    {
      mode: "auto_soste", hours: drive, cost: round(carCost + stopLodging), km: road * 2, extraDays: nightsOnTheWay * 2, sensible: drive >= 4,
      lines: [...carLines, { label: `${nightsOnTheWay * 2} night${nightsOnTheWay * 2 > 1 ? "s" : ""} on the way`, amount: stopLodging }],
      notes: ["Towns and sights along the way become part of the holiday: add them in Route."],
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
  if (mode === "treno") {
    return [
      { label: "Connections (Google Maps)", url: maps("transit") },
      { label: "Trainline", url: "https://www.thetrainline.com/" },
      { label: "DB", url: "https://int.bahn.de/en" },
    ];
  }
  return [{ label: "Route (Google Maps)", url: maps("driving") }];
}
