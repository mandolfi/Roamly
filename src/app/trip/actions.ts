"use server";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { isIsoDate, isUuid } from "@/lib/security";
import type { TripPlan } from "@/domain/trips/types";

const MODES = ["car", "rail", "flight", "bus", "ferry", "walk", "mixed"];
function validateTrip(trip: TripPlan): string | null {
  if (!trip || typeof trip.title !== "string" || !trip.title.trim() || trip.title.length > 200) return "Trip title is required (max 200 chars).";
  if (!isIsoDate(trip.startDate) || !isIsoDate(trip.endDate) || trip.endDate < trip.startDate) return "Invalid trip dates.";
  if (!Array.isArray(trip.stops) || trip.stops.length > 100) return "Too many stops.";
  if (!Array.isArray(trip.transportLegs) || trip.transportLegs.length > 200) return "Too many transport legs.";
  if (!Array.isArray(trip.travellers) || trip.travellers.length > 50) return "Too many travellers.";
  if (trip.transportLegs.some((l) => !MODES.includes(l.mode) || !Number.isFinite(l.distanceKm) || l.distanceKm < 0)) return "Invalid transport leg.";
  if (!Number.isFinite(trip.budgetEur) || trip.budgetEur < 0) return "Invalid budget.";
  return null;
}

export async function listHouseholdTrips() {
  if (!hasSupabaseEnv()) return { error: "Supabase is not configured.", households: [], trips: [] };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to access household trips.", households: [], trips: [] };
  const { data: memberships, error } = await supabase.from("household_members")
    .select("household_id, households(name)").eq("user_id", user.id);
  if (error) return { error: error.message, households: [], trips: [] };
  const households = (memberships ?? []).map((m: { household_id: string; households: { name: string } | { name: string }[] | null }) => ({
    id: m.household_id,
    name: (Array.isArray(m.households) ? m.households[0]?.name : m.households?.name) ?? "Household",
  }));
  if (!households.length) return { error: null, households, trips: [] };
  const { data: trips, error: tripsError } = await supabase.from("trips")
    .select("id, household_id, title, start_date, end_date, budget_eur, currency, status, updated_at")
    .in("household_id", households.map((h) => h.id)).order("updated_at", { ascending: false });
  if (tripsError) return { error: tripsError.message, households, trips: [] };
  return { error: null, households, trips: trips ?? [] };
}

export async function saveHouseholdTrip(householdId: string, trip: TripPlan) {
  if (!hasSupabaseEnv()) return { error: "Supabase is not configured; trip saved locally only." };
  if (!isUuid(householdId)) return { error: "Invalid household." };
  const invalid = validateTrip(trip);
  if (invalid) return { error: invalid };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to save a shared trip." };
  const { data: membership } = await supabase.from("household_members").select("id")
    .eq("household_id", householdId).eq("user_id", user.id).maybeSingle();
  if (!membership) return { error: "You are not a member of this household." };
  const tripId = isUuid(trip.id) ? trip.id : randomUUID();
  // Single atomic RPC: stops, legs, stays, activities, travellers and daily
  // itinerary are all inside the document (see save_trip_atomic migration).
  const document = {
    ...trip, id: tripId,
    stops: trip.stops.map((stop, position) => ({ ...stop, position })),
    transportLegs: trip.transportLegs.map((leg, position) => ({ ...leg, position })),
    itineraryDays: (trip.days ?? []).map((day) => ({
      date: day.date,
      stopPosition: Math.max(0, trip.stops.findIndex((s) => s.id === day.stopId)),
      notes: day.notes ?? null,
    })),
  };
  const atomic = await supabase.rpc("save_trip_atomic", { target_household_id: householdId, trip_document: document });
  if (!atomic.error) return { error: null, tripId: atomic.data as string };
  // Fallback for databases that have not applied the newest migration yet.
  const legacy = await supabase.rpc("save_household_trip", { target_household_id: householdId, trip_document: document });
  if (legacy.error) return { error: legacy.error.message };
  return { error: null, tripId: legacy.data as string };
}

export async function loadHouseholdTrip(tripId: string): Promise<{ error: string | null; trip: TripPlan | null }> {
  if (!hasSupabaseEnv()) return { error: "Supabase is not configured.", trip: null };
  if (!isUuid(tripId)) return { error: "Invalid trip id.", trip: null };
  const supabase = await createClient();
  const { data: trip, error } = await supabase.from("trips").select("*").eq("id", tripId).maybeSingle();
  if (error || !trip) return { error: error?.message ?? "Trip not found.", trip: null };
  const [stopsQ, legsQ, accomQ, activitiesQ] = await Promise.all([
    supabase.from("trip_stops").select("*").eq("trip_id", tripId).order("position"),
    supabase.from("transport_legs").select("*").eq("trip_id", tripId).order("position"),
    supabase.from("accommodations").select("*").eq("trip_id", tripId),
    supabase.from("trip_activities").select("*").eq("trip_id", tripId),
  ]);
  const issue = [stopsQ.error, legsQ.error, accomQ.error, activitiesQ.error].find(Boolean);
  if (issue) return { error: issue.message, trip: null };
  const stops = (stopsQ.data ?? []).map((s) => ({
    id: s.id, name: s.name, countryCode: s.country_code ?? "",
    latitude: s.latitude == null ? undefined : Number(s.latitude),
    longitude: s.longitude == null ? undefined : Number(s.longitude),
    arrivalDate: s.arrival_date ?? "", departureDate: s.departure_date ?? "", notes: s.notes ?? undefined,
  }));
  const travellers = Array.isArray(trip.travellers) && trip.travellers.length
    ? trip.travellers.map((t: { id?: string; displayName?: string; ageBand?: string }, i: number) => ({
        id: String(t.id ?? `traveller-${i + 1}`), displayName: String(t.displayName ?? "Traveller"),
        ageBand: t.ageBand === "child" ? "child" as const : "adult" as const,
      }))
    : [{ id: "adult-1", displayName: "Adult 1", ageBand: "adult" as const }];
  return {
    error: null,
    trip: {
      id: trip.id, title: trip.title, startDate: trip.start_date, endDate: trip.end_date, travellers, stops,
      transportLegs: (legsQ.data ?? []).map((l) => ({
        id: l.id, fromStopId: l.from_stop_id, toStopId: l.to_stop_id, mode: l.mode, distanceKm: Number(l.distance_km),
        estimatedCostEur: Number(l.estimated_cost_eur), travellers: l.travellers,
        vehicleOccupancy: l.vehicle_occupancy ?? undefined, fuelType: l.fuel_type ?? undefined,
      })),
      accommodations: (accomQ.data ?? []).map((a) => ({
        id: a.id, stopId: a.stop_id, name: a.name, checkIn: a.check_in ?? "", checkOut: a.check_out ?? "",
        estimatedTotalEur: Number(a.estimated_total_eur), bookingStatus: a.booking_status, bookingUrl: a.booking_url ?? undefined,
      })),
      activities: (activitiesQ.data ?? []).map((a) => ({
        id: a.id, stopId: a.stop_id, date: a.activity_date ?? "", title: a.title, category: a.category,
        estimatedCostEur: Number(a.estimated_cost_eur), bookingUrl: a.booking_url ?? undefined, notes: a.notes ?? undefined,
      })),
      days: (Array.isArray(trip.itinerary_days) ? trip.itinerary_days : []).map((day: { date?: string; stopPosition?: number; notes?: string }) => ({
        date: String(day.date ?? ""),
        stopId: stops[Math.max(0, Number(day.stopPosition ?? 0))]?.id ?? stops[0]?.id ?? "",
        activityIds: (activitiesQ.data ?? []).filter((a) => a.activity_date === day.date).map((a) => a.id),
        notes: day.notes ?? undefined,
      })),
      budgetEur: Number(trip.budget_eur), currency: "EUR",
    },
  };
}
