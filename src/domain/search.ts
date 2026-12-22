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
  /** Ideas the family kept for this period. */
  saved?: DestinationCard[];
  /** Number of tweaks/messages used (max TWEAKS_PER_SEARCH). */
  turns: number;
  chosenId?: string;
  tripId?: string;
  createdAt: string;
  updatedAt: string;
};

export const TWEAKS = [
  { id: "vicino", label: "Più vicino" },
  { id: "natura", label: "Più natura" },
  { id: "economico", label: "Meno caro" },
  { id: "bambini", label: "Più adatto ai bambini" },
  { id: "insolito", label: "Più insolito" },
] as const;
export type TweakId = (typeof TWEAKS)[number]["id"];

/** The period's idea board: the most recently updated search for that period. */
export function boardFor(searches: DestinationSearch[], periodId: string): DestinationSearch | undefined {
  return searches.filter((s) => s.periodId === periodId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
}
