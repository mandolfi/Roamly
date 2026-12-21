"use client";

import { saveTravelProfile } from "./actions";

export interface TravelProfileFormData {
  preferred_trip_styles?: string[]; preferred_transport_modes?: string[];
  preferred_accommodation_types?: string[]; travel_pace?: string; comfort_level?: string;
  visited_destinations?: string[]; wishlist_destinations?: string[];
  annual_intentions?: Array<{season?:string;style?:string;notes?:string}>; notes?: string;
}

const styles=[["beach","Beach & seaside"],["mountains","Mountains"],["city","City breaks"],["nature","Nature & outdoors"],["road-trip","Road trips"],["resort","Resorts"],["agriturismo","Agriturismo & rural stays"],["culture","Culture & history"],["theme-parks","Theme parks & family attractions"]];
const transports=[["train","Train"],["car","Car"],["plane","Plane"],["bus","Bus"],["ferry","Ferry"]];
const stays=[["hotel","Hotels"],["apartment","Apartments"],["holiday-home","Holiday homes"],["camping","Camping"],["camper","Camper / motorhome"],["resort","Resorts"]];
function ChoiceGroup({title,name,items,selected}:{title:string;name:string;items:string[][];selected:string[]}){
  return <fieldset><legend className="text-sm font-semibold text-ink">{title}</legend><div className="mt-3 flex flex-wrap gap-2">{items.map(([value,label])=><label key={value} className="cursor-pointer rounded-full border border-ink/10 bg-white px-3 py-2 text-xs font-semibold text-ink/65 has-[:checked]:border-ocean has-[:checked]:bg-ocean has-[:checked]:text-white"><input className="sr-only" type="checkbox" name={name} value={value} defaultChecked={selected.includes(value)}/>{label}</label>)}</div></fieldset>;
}
export default function TravelProfileForm({householdId,profile}:{householdId:string;profile:TravelProfileFormData|null}){
  return <form action={saveTravelProfile} className="space-y-5">
    <input type="hidden" name="householdId" value={householdId}/>
    <section className="rounded-3xl bg-white p-6 shadow-soft"><h2 className="text-lg font-semibold">What does a great trip look like?</h2><p className="mt-1 text-sm text-ink/50">Choose as many as you like. Roamly uses these signals to rank suggestions, not to lock you into a style.</p><div className="mt-5 space-y-6">
      <ChoiceGroup title="Favourite trip styles" name="tripStyles" items={styles} selected={profile?.preferred_trip_styles??[]}/>
      <ChoiceGroup title="Preferred ways to travel" name="transportModes" items={transports} selected={profile?.preferred_transport_modes??["train","car"]}/>
      <ChoiceGroup title="Where you like to stay" name="accommodationTypes" items={stays} selected={profile?.preferred_accommodation_types??[]}/>
      <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold text-ink">Travel pace<select name="travelPace" defaultValue={profile?.travel_pace??"balanced"} className="mt-2 w-full rounded-xl bg-sand px-3 py-3 text-sm"><option value="slow">Slow — fewer stops, more time</option><option value="balanced">Balanced</option><option value="active">Active — see and do more</option></select></label><label className="text-sm font-semibold text-ink">Comfort & budget level<select name="comfortLevel" defaultValue={profile?.comfort_level??"mid-range"} className="mt-2 w-full rounded-xl bg-sand px-3 py-3 text-sm"><option value="budget">Budget-conscious</option><option value="mid-range">Mid-range</option><option value="comfort">Comfort</option><option value="premium">Premium</option></select></label></div>
    </div></section>
    <section className="rounded-3xl bg-white p-6 shadow-soft"><h2 className="text-lg font-semibold">Your travel history</h2><p className="mt-1 text-sm text-ink/50">One destination per line. Include countries, regions or cities.</p><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold text-ink">Places you have already visited<textarea name="visitedDestinations" rows={7} defaultValue={(profile?.visited_destinations??[]).join("\n")} placeholder={"Rome\nSweden\nLake Garda"} className="mt-2 w-full rounded-xl bg-sand p-3 text-sm font-normal"/></label><label className="text-sm font-semibold text-ink">Places on your wishlist<textarea name="wishlistDestinations" rows={7} defaultValue={(profile?.wishlist_destinations??[]).join("\n")} placeholder={"Norway fjords\nJapan\nAndalusia"} className="mt-2 w-full rounded-xl bg-sand p-3 text-sm font-normal"/></label></div></section>
    <section className="rounded-3xl bg-white p-6 shadow-soft"><h2 className="text-lg font-semibold">What would you like from this year?</h2><p className="mt-1 text-sm text-ink/50">One intention per line in the format: Season | trip style | optional note.</p><textarea name="annualIntentions" rows={5} defaultValue={(profile?.annual_intentions??[]).map((x:{season?:string;style?:string;notes?:string})=>[x.season,x.style,x.notes].filter(Boolean).join(" | ")).join("\n")} placeholder={"Summer | Beach resort | At least 10 days\nAutumn | City break | Long weekend\nWinter | Mountains | Prefer train"} className="mt-4 w-full rounded-xl bg-sand p-3 text-sm"/><label className="mt-4 block text-sm font-semibold text-ink">Anything else Roamly should know?<textarea name="notes" rows={3} defaultValue={profile?.notes??""} maxLength={2000} placeholder="For example: avoid changing hotels too often, prefer direct connections..." className="mt-2 w-full rounded-xl bg-sand p-3 text-sm font-normal"/></label></section>
    <button className="w-full rounded-full bg-coral px-6 py-4 text-sm font-bold text-white">Save travel profile</button>
  </form>;
}
