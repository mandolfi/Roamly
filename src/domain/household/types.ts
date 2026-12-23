import type { ISODate, Range } from "../calendar/dates";

export type Adult = {
  id: string;
  name: string;
  /** Annual leave entitlement (days). */
  leavePerYear: number;
  /** Leave carried over from the previous year. */
  carryOver: number;
  /** Working weekdays, 1 = Monday … 5 = Friday (6/7 allowed for weekend workers). */
  workDays: number[];
  /** Company closures: days that cost no leave. */
  companyClosures: Range[];
};

export type Attends = "school" | "kita" | "hort" | "none";

export type Child = {
  id: string;
  name: string;
  birthYear: number;
  attends: Attends;
  /** If false, variants may never take this child out of an open school/Kita day. */
  canSkip: boolean;
  /** Extra closures entered by hand (Kita/Hort closures, local school days off). */
  manualClosures: Range[];
  /** Days the official dataset shows as closed but which are school days for this child. */
  manualOpenDays: ISODate[];
};

export type BudgetRules = {
  carPerDay: number;
  litersPer100: number;
  fuelPrice: number;
  lodgingPerNight: number;
  spendPerDay: number;
};

export type TripType = "citta" | "mare" | "montagna" | "roadtrip" | "campeggio" | "altro";

export type Household = {
  id: string;
  name: string;
  regionCode: string;
  homeCity: string;
  homeLat?: number;
  homeLng?: number;
  adults: Adult[];
  children: Child[];
  budgetRules: BudgetRules;
  annualBudget?: number;
  /** Places already visited (free text, city or region). */
  visited: string[];
  /** Last preferences used for a destination search, offered again next time. */
  searchPrefs?: import("../search").SearchPrefs;
  /** Ids of in-app notifications the family has dismissed. */
  dismissed?: string[];
  preferredTypes: TripType[];
  /** Manually added free periods (e.g. a random long weekend). */
  manualPeriods: Array<Range & { id: string; name: string }>;
  locale: "it" | "de" | "en";
  createdAt: string;
};

export const DEFAULT_BUDGET_RULES: BudgetRules = {
  carPerDay: 30,
  litersPer100: 7.5,
  fuelPrice: 2.2,
  lodgingPerNight: 200,
  spendPerDay: 200,
};

/** A child constrains the plan when they attend an institution and may not skip days. */
export function isConstrained(child: Child): boolean {
  return child.attends !== "none" && !child.canSkip;
}
