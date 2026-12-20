"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const allowedStyles=["beach","mountains","city","nature","road-trip","resort","agriturismo","culture","theme-parks"];
const allowedTransport=["train","car","plane","bus","ferry"];
const allowedAccommodation=["hotel","apartment","holiday-home","camping","camper","resort"];
function cleanLines(value:FormDataEntryValue|null){return String(value??"").split(/\r?\n|,/).map(x=>x.trim()).filter(Boolean).slice(0,100);}
function cleanChoices(formData:FormData,key:string,allowed:string[]){return [...new Set(formData.getAll(key).map(String).filter(x=>allowed.includes(x)))];}

export async function saveTravelProfile(formData:FormData){
  const householdId=String(formData.get("householdId")??"");
  if(!householdId)redirect("/travel-profile?error=invalid");
  const supabase=await createClient();
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)redirect("/login");
  const {data:membership}=await supabase.from("household_members").select("role")
    .eq("household_id",householdId).eq("user_id",user.id).maybeSingle();
  if(!membership)redirect("/travel-profile?error=access");
  if(membership.role!=="owner")redirect("/travel-profile?error=owner");

  const pace=String(formData.get("travelPace")??"balanced");
  const comfort=String(formData.get("comfortLevel")??"mid-range");
  if(!["slow","balanced","active"].includes(pace)||!["budget","mid-range","comfort","premium"].includes(comfort))redirect("/travel-profile?error=invalid");
  const rawIntentions=cleanLines(formData.get("annualIntentions"));
  const annualIntentions=rawIntentions.map(line=>{
    const [season="Anytime",style="Flexible",...rest]=line.split("|").map(x=>x.trim());
    return {season:season.slice(0,40),style:style.slice(0,60),notes:rest.join(" | ").slice(0,200)};
  });
  const {error}=await supabase.from("household_travel_profiles").upsert({
    household_id:householdId,
    preferred_trip_styles:cleanChoices(formData,"tripStyles",allowedStyles),
    preferred_transport_modes:cleanChoices(formData,"transportModes",allowedTransport),
    preferred_accommodation_types:cleanChoices(formData,"accommodationTypes",allowedAccommodation),
    travel_pace:pace,comfort_level:comfort,
    visited_destinations:cleanLines(formData.get("visitedDestinations")),
    wishlist_destinations:cleanLines(formData.get("wishlistDestinations")),
    annual_intentions:annualIntentions,
    notes:String(formData.get("notes")??"").trim().slice(0,2000),
    updated_at:new Date().toISOString()
  },{onConflict:"household_id"});
  if(error)redirect("/travel-profile?error=save");
  redirect("/travel-profile?saved=1");
}
