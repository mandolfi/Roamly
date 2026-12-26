import type { ISODate } from "../calendar/dates";
import type { TripType } from "../household/types";

export type TripStatus = "idea" | "scelto" | "in_pianificazione" | "pianificato" | "prenotato" | "fatto";
export const STATUS_ORDER: TripStatus[] = ["idea", "scelto", "in_pianificazione", "pianificato", "prenotato", "fatto"];

export type LatLng = { lat: number; lng: number };

export type Place = LatLng & { name: string; country?: string };

export type PoiCategory = "museo" | "attivita" | "natura" | "ristorante" | "intrattenimento" | "altro";

export type Poi = LatLng & {
  id: string;
  name: string;
  category: PoiCategory;
  note?: string;
  url?: string;
  /** Day index (0-based) it is planned for, if any. */
  day?: number;
  price?: number;
};

export type Lodging = {
  id: string;
  name: string;
  kind: "hotel" | "appartamento" | "insolito" | "campeggio";
  url: string;
  priceFrom?: number;
  priceTotal?: number;
  seenAt?: ISODate;
  central?: boolean;
  freeCancellationUntil?: ISODate;
  /** Perks: true, false, or null when the page did not say. */
  breakfast?: boolean | null;
  pool?: boolean | null;
  parking?: boolean | null;
  freeCancellation?: boolean | null;
  address?: string;
  /** Where the per-night price was seen (e.g. Booking). */
  seenOn?: string;
  /** The hotel's own site, and its price per night when the agent could read it. */
  officialUrl?: string;
  directPrice?: number;
  /** Contact address published by the hotel, for a direct request. */
  email?: string;
  /** The exact price entered is an offer from the hotel itself. */
  directOffer?: boolean;
  sleeping?: string;
  rating?: number;
  note?: string;
  lat?: number;
  lng?: number;
  chosen?: boolean;
};

/** A place where the family sleeps for consecutive nights. */
/** An address the family cares about (friends, a fair, the station): lodgings show how far they are. */
export type Spot = { id: string; name: string; lat: number; lng: number };

export type Base = {
  id: string;
  place: Place;
  from: ISODate;
  to: ISODate;
  spots?: Spot[]; lodgings: Lodging[];
};

export type TripDay = {
  date: ISODate;
  start?: string;
  stops: string[];
  end?: string;
  km?: number;
  driveHours?: number;
  /** Written by the family: never rewritten. */ edited?: boolean; costs: { fuel?: number; tolls?: number; parking?: number; food?: number; activities?: number; other?: number };
  note?: string;
};

export type BookingKind = "volo" | "treno" | "auto" | "alloggio" | "biglietti" | "assicurazione" | "altro";

export type Booking = {
  id: string;
  /** The base this lodging row belongs to. */
  baseId?: string;
  kind: BookingKind;
  title: string;
  dates?: string;
  /** First and last day of the booked thing, when they differ from what the trip suggests. */
  on?: ISODate;
  until?: ISODate;
  url?: string;
  seenPrice?: number;
  realPrice?: number;
  status: "da_prenotare" | "prenotato";
  confirmation?: string;
  cancelBy?: ISODate;
  /** When tickets go on sale: a reminder to book as soon as they do. */
  bookFrom?: ISODate;
  /** Booking one at a time: when it was skipped, and until when it was put off. */
  skipped?: number;
  later?: ISODate;
  /** The kept original of the confirmation: the uploaded PDF or the pasted text. */
  original?: "pdf" | "text";
  note?: string;
};

export type Trip = {
  id: string;
  householdId: string;
  year: number;
  periodId?: string;
  from: ISODate;
  to: ISODate;
  title: string;
  type: TripType;
  status: TripStatus;
  travellers: string[];
  destination?: Place;
  /** Travel times seen by the agent when the destination was proposed. */
  travel?: import("../search").TravelOption[];
  /** How the family decided to get there. */
  transportMode?: import("./transport").TransportMode;
  /** Car adventure: stops on the way out only, straight home. */
  returnDirect?: boolean;
  /** When they get there on the first day and leave on the last, "HH:MM". */
  arriveAt?: string;
  leaveAt?: string;
  /** How they move between places once there. */
  localTransport?: "noleggio" | "treno";
  /** The family set the status; otherwise it follows from their choices. */
  statusManual?: boolean;
  /** Stops on the way back when they differ from the way out. */
  returnStops?: Place[];
  /** Route stops for tours (in order, excluding home). */
  stops: Place[];
  bases: Base[];
  pois: Poi[];
  days: TripDay[];
  bookings: Booking[];
  decisions: string[];
  openQuestions: string[];
  /** Rough budget inputs from the planner. */
  budget: { transport: number; useCar: boolean; km: number; lodging: boolean };
  photoUrl?: string;
  photoCredit?: string;
  kidsMission?: unknown;
  /** What the trip planner was asked and which steps it has finished. */
  plan?: import("./plan").TripPlan;
  /** Events on the trip's dates, each with its source. */
  events?: import("./plan").TripEvent[];
  createdAt: string;
  updatedAt: string;
};
