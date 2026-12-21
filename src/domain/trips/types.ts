export type TripTransportMode = "car" | "rail" | "flight" | "bus" | "ferry" | "walk" | "mixed";
export type ActivityCategory = "sightseeing" | "food" | "nature" | "museum" | "family" | "event" | "other";

export interface TripTraveller {
  id: string;
  displayName: string;
  ageBand: "adult" | "child";
}
export interface TripStop {
  id: string;
  name: string;
  countryCode: string;
  region?: string;
  latitude?: number;
  longitude?: number;
  arrivalDate: string;
  departureDate: string;
  notes?: string;
}
export interface TransportLeg {
  id: string;
  fromStopId: string;
  toStopId: string;
  mode: TripTransportMode;
  distanceKm: number;
  estimatedCostEur?: number;
  travellers: number;
  vehicleOccupancy?: number;
  fuelType?: "petrol" | "diesel" | "electric" | "hybrid";
  notes?: string;
}
export interface Accommodation {
  id: string;
  stopId: string;
  name: string;
  checkIn: string;
  checkOut: string;
  estimatedTotalEur: number;
  bookingUrl?: string;
  bookingStatus: "idea" | "shortlisted" | "booked";
  /** Hotel shortlist attributes (tour planning). */
  central?: boolean;
  cancellable?: boolean;
  breakfast?: boolean;
  pool?: boolean;
  sizeSqm?: number;
  cancellationDeadline?: string;
}
export interface TripActivity {
  id: string;
  stopId: string;
  date: string;
  title: string;
  category: ActivityCategory;
  estimatedCostEur: number;
  bookingUrl?: string;
  notes?: string;
}
export interface TripDay {
  date: string;
  stopId: string;
  activityIds: string[];
  notes?: string;
}
export interface TripPlan {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  travellers: TripTraveller[];
  stops: TripStop[];
  transportLegs: TransportLeg[];
  accommodations: Accommodation[];
  activities: TripActivity[];
  days: TripDay[];
  /** easy = city weekend checklist; tour = day-by-day road trip. */
  kind?: "easy" | "tour";
  assumptions?: import("./day-plan").TripAssumptions;
  budgetEur: number;
  currency: "EUR";
}
