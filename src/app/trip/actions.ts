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

  const tripId = trip.id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i) ? trip.id : randomUUID();
  const stopIds = new Map(trip.stops.map(s=>[s.id,randomUUID()]));
  const { error: tripError } = await supabase.from("trips").upsert({
    id:tripId, household_id:householdId, title:trip.title, start_date:trip.startDate,
    end_date:trip.endDate, budget_eur:trip.budgetEur, currency:trip.currency, created_by:user.id,
    status:"draft", updated_at:new Date().toISOString(),
  },{onConflict:"id"});
  if (tripError) return { error: tripError.message };

  const { error: deleteError } = await supabase.from("trip_stops").delete().eq("trip_id",tripId);
  if (deleteError) return { error: deleteError.message };
  const stops = trip.stops.map((s,i)=>({id:stopIds.get(s.id),trip_id:tripId,name:s.name,country_code:s.countryCode,
    arrival_date:s.arrivalDate||null,departure_date:s.departureDate||null,position:i,notes:s.notes??null}));
  if(stops.length){const {error}=await supabase.from("trip_stops").insert(stops);if(error)return {error:error.message};}

  const legs=trip.transportLegs.filter(l=>stopIds.has(l.fromStopId)&&stopIds.has(l.toStopId)).map((l,i)=>({
    id:randomUUID(),trip_id:tripId,from_stop_id:stopIds.get(l.fromStopId),to_stop_id:stopIds.get(l.toStopId),
    mode:l.mode,distance_km:l.distanceKm,estimated_cost_eur:l.estimatedCostEur??0,travellers:l.travellers,
    vehicle_occupancy:l.vehicleOccupancy??null,fuel_type:l.fuelType??null,position:i,
  }));
  if(legs.length){const {error}=await supabase.from("transport_legs").insert(legs);if(error)return {error:error.message};}

  const accommodations=trip.accommodations.filter(a=>stopIds.has(a.stopId)).map(a=>({
    id:randomUUID(),trip_id:tripId,stop_id:stopIds.get(a.stopId),name:a.name,check_in:a.checkIn||null,
    check_out:a.checkOut||null,estimated_total_eur:a.estimatedTotalEur,booking_status:a.bookingStatus,
    booking_url:a.bookingUrl??null,
  }));
  if(accommodations.length){const {error}=await supabase.from("accommodations").insert(accommodations);if(error)return {error:error.message};}

  const activities=trip.activities.filter(a=>stopIds.has(a.stopId)).map(a=>({
    id:randomUUID(),trip_id:tripId,stop_id:stopIds.get(a.stopId),activity_date:a.date||null,title:a.title,
    category:a.category,estimated_cost_eur:a.estimatedCostEur,booking_url:a.bookingUrl??null,notes:a.notes??null,
  }));
  if(activities.length){const {error}=await supabase.from("trip_activities").insert(activities);if(error)return {error:error.message};}
  return {error:null,tripId};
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
  const stops=(stopsQ.data??[]).map(s=>({id:s.id,name:s.name,countryCode:s.country_code??"",arrivalDate:s.arrival_date??"",departureDate:s.departure_date??"",notes:s.notes??undefined}));
  const stopNameById=new Map(stops.map(s=>[s.id,s.id]));
  return {error:null,trip:{
    id:trip.id,title:trip.title,startDate:trip.start_date,endDate:trip.end_date,
    travellers:[{id:"adult-1",displayName:"Adult 1",ageBand:"adult"},{id:"adult-2",displayName:"Adult 2",ageBand:"adult"}],
    stops,
    transportLegs:(legsQ.data??[]).map(l=>({id:l.id,fromStopId:stopNameById.get(l.from_stop_id)??l.from_stop_id,toStopId:stopNameById.get(l.to_stop_id)??l.to_stop_id,mode:l.mode,distanceKm:Number(l.distance_km),estimatedCostEur:Number(l.estimated_cost_eur),travellers:l.travellers,vehicleOccupancy:l.vehicle_occupancy??undefined,fuelType:l.fuel_type??undefined})),
    accommodations:(accomQ.data??[]).map(a=>({id:a.id,stopId:a.stop_id,name:a.name,checkIn:a.check_in??"",checkOut:a.check_out??"",estimatedTotalEur:Number(a.estimated_total_eur),bookingStatus:a.booking_status,bookingUrl:a.booking_url??undefined})),
    activities:(activitiesQ.data??[]).map(a=>({id:a.id,stopId:a.stop_id,date:a.activity_date??"",title:a.title,category:a.category,estimatedCostEur:Number(a.estimated_cost_eur),bookingUrl:a.booking_url??undefined,notes:a.notes??undefined})),
    days:[],budgetEur:Number(trip.budget_eur),currency:"EUR",
  }};
}
