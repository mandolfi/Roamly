import { msg } from "@/i18n/core";
import type { ISODate } from "./calendar/dates";
import type { TripType } from "./household/types";

export type TravelOption = { mode: "auto" | "treno" | "aereo"; hours: number; km?: number };

export type DestinationCard = {
  id: string;
  name: string;
  country: string;
  /** Missing only for a family's own idea that could not be located. */
  lat?: number;
  lng?: number;
  why: string;
  travel: TravelOption[];
  /** Rough budget for the family with the household rules. */
  budget: number;
  /** Inputs used for the budget, so the trip can start from them. */
  budgetInput: { transport: number; useCar: boolean; km: number };
  visited: boolean;
  /** Added by the family, not proposed by the agent. */
  own?: boolean;
  photoUrl?: string;
  photoCredit?: string;
  sources: string[];
  /** Suggested stops along the way (filled after choosing). */
  stops?: Array<{ name: string; lat: number; lng: number; why: string }>;
};

export type SearchMessage = { role: "user" | "agent"; text: string; at: string };

export type DestinationSearch = {
  id: string;
  householdId: string;
  year: number;
  periodId: string;
  variant: { from: ISODate; to: ISODate; label: string };
  tripType: TripType;
  messages: SearchMessage[];
  cards: DestinationCard[];
  discarded: DestinationCard[];
  /** Preferences used for the last run. */
  prefs?: SearchPrefs;
  /** Proposals of the last run dropped for being over the family's limits. */
  lastDropped?: number;
  /** Ideas the family kept for this period. */
  saved?: DestinationCard[];
  /** Number of tweaks/messages used (max TWEAKS_PER_SEARCH). */
  turns: number;
  chosenId?: string;
  tripId?: string;
  createdAt: string;
  updatedAt: string;
};

/** How the family wants to travel; "auto_soste" is the car as an adventure, with stops on the way. */
export type TravelPref = "aereo" | "treno" | "auto" | "auto_soste";
export const TRAVEL_PREFS: TravelPref[] = ["aereo", "treno", "auto", "auto_soste"];

/** What the family tells the agent before a search. Empty modes = any. */
export type SearchPrefs = { modes: TravelPref[]; maxHours?: number; maxBudget?: number };

export const MAX_HOURS = [3, 5, 8] as const;

export const TWEAKS = [
  { id: "vicino", label: msg("Closer") },
  { id: "natura", label: msg("More nature") },
  { id: "economico", label: msg("Cheaper") },
  { id: "bambini", label: msg("Better for children") },
  { id: "insolito", label: msg("More unusual") },
  { id: "treno", label: msg("Easier by train") },
  { id: "novolo", label: msg("No flights") },
] as const;
export type TweakId = (typeof TWEAKS)[number]["id"];

/** The period's idea board: the most recently updated search for that period. */
export function boardFor(searches: DestinationSearch[], periodId: string): DestinationSearch | undefined {
  return searches.filter((s) => s.periodId === periodId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
}

/** Travel modes a preference allows, as the agent reports them. */
export function allowedModes(p: SearchPrefs): Set<TravelOption["mode"]> {
  if (!p.modes.length) return new Set(["auto", "treno", "aereo"]);
  return new Set(p.modes.map((m) => (m === "auto_soste" ? "auto" : m)));
}

/**
 * Keeps the proposals that respect the family's limits and puts the preferred modes first.
 * A destination passes if one allowed mode is within the time limit (a car adventure has no limit:
 * the journey is part of the trip) and the rough budget is within the cap.
 */
export function applyPrefs(cards: DestinationCard[], p: SearchPrefs): { kept: DestinationCard[]; dropped: number } {
  const ok = allowedModes(p);
  const adventure = p.modes.includes("auto_soste");
  const kept = cards
    .map((c) => ({ ...c, travel: [...c.travel].sort((a, b) => Number(ok.has(b.mode)) - Number(ok.has(a.mode))) }))
    .filter((c) => {
      const fits = c.travel.some((t) => ok.has(t.mode) && (p.maxHours == null || t.hours <= p.maxHours || (adventure && t.mode === "auto")));
      // Own ideas carry no travel data: never drop them.
      return (c.own || fits) && (p.maxBudget == null || c.budget <= p.maxBudget);
    });
  return { kept, dropped: cards.length - kept.length };
}
