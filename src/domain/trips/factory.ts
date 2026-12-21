import type { ISODate } from "../calendar/dates";
import type { TripType } from "../household/types";
import type { Trip } from "./types";

export function newTrip(p: {
  id: string; householdId: string; year: number; periodId?: string; from: ISODate; to: ISODate; title: string; type: TripType; now: string;
}): Trip {
  return {
    id: p.id, householdId: p.householdId, year: p.year, periodId: p.periodId, from: p.from, to: p.to,
    title: p.title, type: p.type, status: "scelto", travellers: [], stops: [], bases: [], pois: [], days: [],
    bookings: [], decisions: [], openQuestions: [],
    budget: { transport: 0, useCar: p.type === "roadtrip" || p.type === "campeggio", km: 0, lodging: true },
    createdAt: p.now, updatedAt: p.now,
  };
}
