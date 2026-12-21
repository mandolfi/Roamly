import type { TripPlan } from "./types";
import { buildDailyItinerary } from "./itinerary";

/** Spreadsheet-style planning assumptions for a tour (editable per trip). */
export interface TripAssumptions {
  fuelPriceEurPerLitre: number;
  consumptionLitresPer100Km: number;
  tollsEurPer100Km: number;
  foodEurPerDayPerPerson: number;
  parkingEurPerDay: number;
}
export const DEFAULT_TRIP_ASSUMPTIONS: TripAssumptions = {
  fuelPriceEurPerLitre: 1.8,
  consumptionLitresPer100Km: 7,
  tollsEurPer100Km: 6,
  foodEurPerDayPerPerson: 45,
  parkingEurPerDay: 12,
};

export interface DayPlan {
  date: string;
  fromStop?: string;
  visitStop?: string;
  sleepStop?: string;
  km: number;
  driveHours: number;
  costs: {
    fuel: number; tolls: number; transport: number; parking: number;
    food: number; hotel: number; activities: number; total: number;
  };
  warnings: Array<"long-drive" | "no-hotel">;
}

/**
 * Day-by-day tour plan in the spirit of a planning spreadsheet — departure,
 * visit, sleep, km, driving hours and itemised daily costs — computed
 * deterministically from stops, legs, stays and activities.
 */
export function buildDayPlans(trip: TripPlan, assumptions: TripAssumptions = DEFAULT_TRIP_ASSUMPTIONS): DayPlan[] {
  const days = buildDailyItinerary(trip);
  const stopName = (id?: string) => trip.stops.find((s) => s.id === id)?.name;
  return days.map((day, index) => {
    const sleepStopId = day.stopId || undefined;
    const prevSleepId = index > 0 ? days[index - 1].stopId || undefined : undefined;
    const legs = trip.transportLegs.filter((leg) => {
      const to = trip.stops.find((s) => s.id === leg.toStopId);
      return to && to.arrivalDate === day.date;
    });
    const km = legs.reduce((sum, l) => sum + l.distanceKm, 0);
    const carKm = legs.filter((l) => l.mode === "car").reduce((sum, l) => sum + l.distanceKm, 0);
    const fuel = (carKm * assumptions.consumptionLitresPer100Km) / 100 * assumptions.fuelPriceEurPerLitre;
    const tolls = (carKm / 100) * assumptions.tollsEurPer100Km;
    const transport = legs.filter((l) => l.mode !== "car").reduce((sum, l) => sum + (l.estimatedCostEur ?? 0), 0)
      + legs.filter((l) => l.mode === "car" && l.estimatedCostEur == null).length * 0;
    const parking = carKm > 0 ? assumptions.parkingEurPerDay : 0;
    const food = assumptions.foodEurPerDayPerPerson * Math.max(1, trip.travellers.length);
    const hotel = trip.accommodations
      .filter((a) => day.date >= a.checkIn && day.date < a.checkOut)
      .reduce((sum, a) => {
        const nights = Math.max(1, Math.round((Date.parse(a.checkOut) - Date.parse(a.checkIn)) / 86400000));
        return sum + a.estimatedTotalEur / nights;
      }, 0);
    const activities = trip.activities
      .filter((a) => day.activityIds.includes(a.id))
      .reduce((sum, a) => sum + a.estimatedCostEur, 0);
    const driveHours = km / 70;
    const warnings: DayPlan["warnings"] = [];
    if (driveHours > 5) warnings.push("long-drive");
    const isLastDay = index === days.length - 1;
    if (!isLastDay && hotel === 0) warnings.push("no-hotel");
    const total = fuel + tolls + transport + parking + food + hotel + activities;
    return {
      date: day.date,
      fromStop: stopName(prevSleepId && prevSleepId !== sleepStopId ? prevSleepId : sleepStopId),
      visitStop: stopName(sleepStopId),
      sleepStop: stopName(sleepStopId),
      km, driveHours,
      costs: { fuel, tolls, transport, parking, food, hotel, activities, total },
      warnings,
    };
  });
}

export function dayPlansTotal(plans: DayPlan[]): number {
  return plans.reduce((sum, d) => sum + d.costs.total, 0);
}
