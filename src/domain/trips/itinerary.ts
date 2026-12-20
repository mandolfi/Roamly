import type { TripDay, TripPlan } from "./types";

function parseDate(value: string): Date | null {
  const match = /^(\\d{4})-(\\d{2})-(\\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return date.getUTCFullYear() === Number(match[1]) && date.getUTCMonth() === Number(match[2]) - 1 && date.getUTCDate() === Number(match[3]) ? date : null;
}

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** Build one itinerary row per calendar day, assigning the stop whose stay covers that date. */
export function buildDailyItinerary(trip: Pick<TripPlan, "startDate" | "endDate" | "stops" | "activities" | "days">): TripDay[] {
  const start = parseDate(trip.startDate);
  const end = parseDate(trip.endDate);
  if (!start || !end || end < start) return [];
  const existing = new Map((trip.days ?? []).map(day => [day.date, day]));
  const rows: TripDay[] = [];
  for (let cursor = new Date(start); cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const date = isoDate(cursor);
    const prior = existing.get(date);
    const stop = trip.stops.find((candidate, index) => {
      const arrival = parseDate(candidate.arrivalDate);
      const departure = parseDate(candidate.departureDate);
      if (!arrival || !departure || departure < arrival) return false;
      const isLast = index === trip.stops.length - 1;
      return date >= candidate.arrivalDate && (date < candidate.departureDate || (isLast && date === candidate.departureDate));
    });
    const stopId = prior?.stopId && trip.stops.some(item => item.id === prior.stopId) ? prior.stopId : stop?.id ?? trip.stops[0]?.id ?? "";
    rows.push({
      date,
      stopId,
      activityIds: trip.activities.filter(activity => activity.date === date).map(activity => activity.id),
      notes: prior?.notes,
    });
  }
  return rows;
}

export function formatItineraryDate(value: string, locale = "en-GB") {
  const date = parseDate(value);
  return date ? new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" }).format(date) : value;
}
