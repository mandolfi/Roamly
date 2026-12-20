"use server";

import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import type { TripPlan } from "@/domain/trips/types";

export async function listHouseholdTrips() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to access household trips.", households: [], trips: [] };
  const { data: memberships, error } = await supabase.from("household_members")
    .select("household_id, households(name)").eq("user_id", user.id);
  if (error) return { error: error.message, households: [], trips: [] };
  const households = (memberships ?? []).map((m:any)=>({id:m.household_id,name:m.households?.name ?? "Household"}));
  if (!households.length) return { error: null, households, trips: [] };
  const { data: trips, error: tripsError } = await supabase.from("trips")
    .select("id, household_id, title, start_date, end_date, budget_eur, currency, status, updated_at")
    .in("household_id", households.map(h=>h.id)).order("updated_at",{ascending:false});
  if (tripsError) return { error: tripsError.message, households, trips: [] };
  return { error: null, households, trips: trips ?? [] };
}

export async function saveHouseholdTrip(householdId: string, trip: TripPlan) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in to save a shared trip." };
  const { data: membership } = await supabase.from("household_members").select("id")
    .eq("household_id",householdId).eq("user_id",user.id).maybeSingle();
  if (!membership) return { error: "You are not a member of this household." };

  const tripId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(trip.id) ? trip.id : randomUUID();
  const document = {
    ...trip, id:tripId,
    stops:trip.stops.map((stop,position)=>({...stop,position})),
    transportLegs:trip.transportLegs.map((leg,position)=>({...leg,position})),
  };
  const { data, error } = await supabase.rpc("save_household_trip", {
    target_household_id:householdId,
    trip_document:document,
  });
  if(error)return {error:error.message};
  const persistedDays = (trip.days ?? []).map(day => ({
    date: day.date,
    stopPosition: trip.stops.findIndex(stop => stop.id === day.stopId),
    notes: day.notes ?? null,
  }));
  const { error: daysError } = await supabase.from("trips").update({ itinerary_days: persistedDays }).eq("id", data as string);
  if(daysError)return {error:`Trip saved, but daily notes could not be saved: ${daysError.message}`};
  return {error:null,tripId:data as string};
}

export async function loadHouseholdTrip(tripId: string): Promise<{error:string|null;trip:TripPlan|null}> {
  const supabase=await createClient();
  const {data:trip,error}=await supabase.from("trips").select("*").eq("id",tripId).maybeSingle();
  if(error||!trip)return {error:error?.message??"Trip not found.",trip:null};
  const [stopsQ,legsQ,accomQ,activitiesQ]=await Promise.all([
    supabase.from("trip_stops").select("*").eq("trip_id",tripId).order("position"),
    supabase.from("transport_legs").select("*").eq("trip_id",tripId).order("position"),
    supabase.from("accommodations").select("*").eq("trip_id",tripId),
    supabase.from("trip_activities").select("*").eq("trip_id",tripId),
  ]);
  const issue=[stopsQ.error,legsQ.error,accomQ.error,activitiesQ.error].find(Boolean);
  if(issue)return {error:issue.message,trip:null};
  const stops=(stopsQ.data??[]).map(s=>({id:s.id,name:s.name,countryCode:s.country_code??"",latitude:s.latitude==null?undefined:Number(s.latitude),longitude:s.longitude==null?undefined:Number(s.longitude),arrivalDate:s.arrival_date??"",departureDate:s.departure_date??"",notes:s.notes??undefined}));
  const stopNameById=new Map(stops.map(s=>[s.id,s.id]));
  return {error:null,trip:{
    id:trip.id,title:trip.title,startDate:trip.start_date,endDate:trip.end_date,
    travellers:[{id:"adult-1",displayName:"Adult 1",ageBand:"adult"},{id:"adult-2",displayName:"Adult 2",ageBand:"adult"}],
    stops,
    transportLegs:(legsQ.data??[]).map(l=>({id:l.id,fromStopId:stopNameById.get(l.from_stop_id)??l.from_stop_id,toStopId:stopNameById.get(l.to_stop_id)??l.to_stop_id,mode:l.mode,distanceKm:Number(l.distance_km),estimatedCostEur:Number(l.estimated_cost_eur),travellers:l.travellers,vehicleOccupancy:l.vehicle_occupancy??undefined,fuelType:l.fuel_type??undefined})),
    accommodations:(accomQ.data??[]).map(a=>({id:a.id,stopId:a.stop_id,name:a.name,checkIn:a.check_in??"",checkOut:a.check_out??"",estimatedTotalEur:Number(a.estimated_total_eur),bookingStatus:a.booking_status,bookingUrl:a.booking_url??undefined})),
    activities:(activitiesQ.data??[]).map(a=>({id:a.id,stopId:a.stop_id,date:a.activity_date??"",title:a.title,category:a.category,estimatedCostEur:Number(a.estimated_cost_eur),bookingUrl:a.booking_url??undefined,notes:a.notes??undefined})),
    days:(Array.isArray(trip.itinerary_days)?trip.itinerary_days:[]).map((day:any)=>({
      date:String(day.date),
      stopId:stops[Math.max(0,Number(day.stopPosition))]?.id ?? stops[0]?.id ?? "",
      activityIds:(activitiesQ.data??[]).filter(a=>a.activity_date===day.date).map(a=>a.id),
      notes:day.notes??undefined,
    })),budgetEur:Number(trip.budget_eur),currency:"EUR",
  }};
}
