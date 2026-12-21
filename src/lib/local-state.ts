import type { TripPlan } from "@/domain/trips/types";

/** Local-first state: the app is fully usable without external services.
 * When Supabase is configured, server actions persist the same shapes to
 * Postgres with RLS. Storage is versioned and validated on load. */
export interface AdultState { id: string; name: string; email?: string; annualLeaveDays: number; workingWeekdays: number[]; unavailableDates: string[]; preferences?: string }
export interface ChildState { id: string; name: string; dateOfBirth: string; schoolSystem: string; schoolCountry: string; schoolRegionCode: string }
export interface ClosureState { id: string; name: string; startDate: string; endDate: string; kind: "company-closure" | "personal" }
export interface ProfileState {
  interests: string[]; visited: string[]; wishlist: string[]; avoid: string[];
  transport: string[]; accommodation: string[]; pace: string; comfort: string; climate: string;
  maxDrivingHours: number; withChildren: boolean; intentions: string[]; perTripBudgetEur: number; notes: string;
}
export interface BookingRef { id: string; category: string; label: string; url: string; status: "idea" | "shortlisted" | "booked" | "cancelled"; priceEur?: number; cancellationDeadline?: string; note?: string }
export interface TripMeta { status: "planned" | "booked" | "completed" | "cancelled"; actualBudgetEur: number; bookings: BookingRef[]; sharedWith: string[] }
export interface RoamlyState {
  version: 2;
  household: { name: string; city: string; country: string; region: string; budgetEur: number; adults: AdultState[]; children: ChildState[] };
  profile: ProfileState;
  closures: ClosureState[];
  decisions: Record<string, "accepted" | "rejected" | "saved">;
  selectedOpportunityIds: string[];
  mode: "balanced" | "maximum-time-off" | "budget-conscious";
  year: number;
  trips: TripPlan[];
  tripMeta: Record<string, TripMeta>;
  shortlist: BookingRef[];
  paidEntitlements: number;
  isDemo: boolean;
  /** Spreadsheet-style planning rates (€/day), editable in My Year settings. */
  assumptions: { stayPerNightEur: number; onSitePerDayEur: number; carPerDayEur: number };
}
export const STORAGE_KEY = "roamly-state-v2";
/** Children count is editable everywhere (0 = travelling without children). */
export const MAX_CHILDREN = 6;
export function makeChild(country: string, region: string, year: number): ChildState {
  return {
    id: newId("child"), name: "Child",
    dateOfBirth: `${year - 8}-01-01`, schoolSystem: "primary",
    schoolCountry: country, schoolRegionCode: region,
  };
}
/** Age the child turns in the planning year. */
export function childAge(child: ChildState, year: number): number {
  const birthYear = Number(child.dateOfBirth.slice(0, 4));
  return Number.isFinite(birthYear) ? Math.max(0, Math.min(17, year - birthYear)) : 8;
}
export function childWithAge(child: ChildState, age: number, year: number): ChildState {
  const clamped = Math.max(0, Math.min(17, Math.round(age)));
  return {
    ...child,
    dateOfBirth: `${year - clamped}-01-01`,
    schoolSystem: clamped < 6 ? "kindergarten" : clamped <= 10 ? "primary"
      : clamped <= 15 ? "lower-secondary" : "upper-secondary",
  };
}
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 9)}`;
export const newId = uid;

export function defaultState(): RoamlyState {
  return {
    version: 2, isDemo: true, year: 2027, mode: "balanced",
    household: {
      name: "Demo family", city: "Munich", country: "DE", region: "DE-BY", budgetEur: 7000,
      adults: [
        { id: "adult-1", name: "Anna", annualLeaveDays: 30, workingWeekdays: [1, 2, 3, 4, 5], unavailableDates: [] },
        { id: "adult-2", name: "Ben", annualLeaveDays: 28, workingWeekdays: [1, 2, 3, 4, 5], unavailableDates: [] },
      ],
      children: [
        { id: "child-1", name: "Mia", dateOfBirth: "2017-05-12", schoolSystem: "primary", schoolCountry: "DE", schoolRegionCode: "DE-BY" },
        { id: "child-2", name: "Leo", dateOfBirth: "2020-09-03", schoolSystem: "kindergarten", schoolCountry: "DE", schoolRegionCode: "DE-BY" },
      ],
    },
    profile: {
      interests: ["beach", "mountains", "city", "road-trip"], visited: ["Paris"], wishlist: ["Lake Garda", "Vienna"], avoid: [],
      transport: ["train", "car"], accommodation: ["hotel", "apartment", "holiday-home"], pace: "balanced", comfort: "mid-range",
      climate: "warm", maxDrivingHours: 6, withChildren: true,
      intentions: ["Summer | beach | one major summer holiday", "Autumn | mountains | short break", "Winter | city | city break"],
      perTripBudgetEur: 2500, notes: "",
    },
    closures: [], decisions: {}, selectedOpportunityIds: [], trips: [], tripMeta: {}, shortlist: [], paidEntitlements: 0,
    assumptions: { stayPerNightEur: 120, onSitePerDayEur: 60, carPerDayEur: 45 },
  };
}
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const str = (v: unknown, fb = "") => (typeof v === "string" ? v.slice(0, 500) : fb);
const num = (v: unknown, fb = 0) => (typeof v === "number" && Number.isFinite(v) ? v : fb);
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export function validateState(raw: unknown): RoamlyState {
  const d = defaultState();
  if (!isObj(raw) || raw.version !== 2 || !isObj(raw.household)) return d;
  const h = raw.household as Record<string, unknown>;
  const adults = arr<Record<string, unknown>>(h.adults).slice(0, 10).map((a, i) => ({
    id: str(a.id, `adult-${i + 1}`), name: str(a.name, "Adult"), email: str(a.email) || undefined,
    annualLeaveDays: Math.max(0, Math.min(80, num(a.annualLeaveDays, 25))),
    workingWeekdays: arr<number>(a.workingWeekdays).filter((x) => Number.isInteger(x) && x >= 0 && x <= 6),
    unavailableDates: arr<string>(a.unavailableDates).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)).slice(0, 366),
    preferences: str(a.preferences) || undefined,
  }));
  const children = arr<Record<string, unknown>>(h.children).slice(0, 20).map((c, i) => ({
    id: str(c.id, `child-${i + 1}`), name: str(c.name, "Child"), dateOfBirth: /^\d{4}-\d{2}-\d{2}$/.test(str(c.dateOfBirth)) ? str(c.dateOfBirth) : "2018-01-01",
    schoolSystem: str(c.schoolSystem, "primary"), schoolCountry: str(c.schoolCountry, "DE"), schoolRegionCode: str(c.schoolRegionCode, "DE-BY"),
  }));
  const p = isObj(raw.profile) ? raw.profile : {};
  const trips = arr<TripPlan>(raw.trips).filter((t) => isObj(t) && typeof t.id === "string" && Array.isArray(t.stops)).slice(0, 200);
  return {
    ...d,
    isDemo: raw.isDemo !== false,
    year: Math.max(2026, Math.min(2028, num(raw.year, 2027))),
    mode: raw.mode === "maximum-time-off" || raw.mode === "budget-conscious" ? raw.mode : "balanced",
    household: {
      name: str(h.name, d.household.name), city: str(h.city, d.household.city), country: str(h.country, "DE"),
      region: str(h.region, "DE-BY"), budgetEur: Math.max(0, num(h.budgetEur, 7000)),
      adults: adults.length ? adults : d.household.adults, children,
    },
    profile: {
      interests: arr<string>(p.interests).slice(0, 30), visited: arr<string>(p.visited).slice(0, 200),
      wishlist: arr<string>(p.wishlist).slice(0, 200), avoid: arr<string>(p.avoid).slice(0, 200),
      transport: arr<string>(p.transport).slice(0, 10), accommodation: arr<string>(p.accommodation).slice(0, 10),
      pace: str(p.pace, "balanced"), comfort: str(p.comfort, "mid-range"), climate: str(p.climate, "any"),
      maxDrivingHours: Math.max(0, Math.min(24, num(p.maxDrivingHours, 6))), withChildren: p.withChildren !== false,
      intentions: arr<string>(p.intentions).slice(0, 30), perTripBudgetEur: Math.max(0, num(p.perTripBudgetEur, 2500)), notes: str(p.notes).slice(0, 2000),
    },
    closures: arr<ClosureState>(raw.closures).filter((c) => isObj(c) && /^\d{4}-\d{2}-\d{2}$/.test(c.startDate)).slice(0, 100),
    decisions: isObj(raw.decisions) ? (raw.decisions as RoamlyState["decisions"]) : {},
    selectedOpportunityIds: arr<string>(raw.selectedOpportunityIds).slice(0, 100),
    trips,
    tripMeta: isObj(raw.tripMeta) ? (raw.tripMeta as Record<string, TripMeta>) : {},
    shortlist: arr<BookingRef>(raw.shortlist).slice(0, 200),
    paidEntitlements: Math.max(0, Math.floor(num(raw.paidEntitlements, 0))),
    assumptions: (() => { const a = isObj(raw.assumptions) ? raw.assumptions : {};
      const rate = (v: unknown, fb: number) => Math.max(0, Math.min(2000, num(v, fb)));
      return { stayPerNightEur: rate(a.stayPerNightEur, 120), onSitePerDayEur: rate(a.onSitePerDayEur, 60), carPerDayEur: rate(a.carPerDayEur, 45) }; })(),
  };
}
export function loadState(): RoamlyState {
  if (typeof window === "undefined") return defaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return validateState(JSON.parse(raw));
  } catch { return defaultState(); }
}
export function saveState(state: RoamlyState): void {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* storage full/blocked: app keeps working in memory */ }
}
/** First detailed trip free, then €10 each (paid entitlements tracked server-side when Stripe is configured). */
export function canCreateDetailedTrip(state: RoamlyState): { allowed: boolean; reason: "first-free" | "paid-entitlement" | "payment-required" } {
  const detailed = state.trips.length;
  if (detailed === 0) return { allowed: true, reason: "first-free" };
  if (state.paidEntitlements >= detailed) return { allowed: true, reason: "paid-entitlement" };
  return { allowed: false, reason: "payment-required" };
}
