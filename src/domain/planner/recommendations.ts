import type { Opportunity } from "@/domain/planner/types";

export interface TravelProfileSignals {
  preferred_trip_styles?: string[] | null;
  preferred_transport_modes?: string[] | null;
  preferred_accommodation_types?: string[] | null;
  travel_pace?: string | null;
  comfort_level?: string | null;
  visited_destinations?: string[] | null;
  wishlist_destinations?: string[] | null;
  annual_intentions?: Array<{season?:string;style?:string;notes?:string}> | null;
}
export interface DestinationSuggestion {
  name:string;
  country:string;
  styles:string[];
  seasons:string[];
  transport:string[];
  summary:string;
  accommodation:string[];
  pace:string[];
}
const destinations:DestinationSuggestion[]=[
  {name:"South Tyrol",country:"Italy",styles:["mountains","nature","agriturismo","road-trip"],seasons:["spring","summer","autumn","winter"],transport:["car","train"],summary:"Alpine villages, hikes and family-friendly outdoor stays.",accommodation:["hotel","holiday-home","camping","apartment"],pace:["slow","balanced","active"]},
  {name:"Lake Garda",country:"Italy",styles:["beach","nature","resort","road-trip"],seasons:["spring","summer","autumn"],transport:["car","train"],summary:"Lakeside days, cycling and easy family excursions.",accommodation:["hotel","apartment","camping","holiday-home","resort"],pace:["slow","balanced","active"]},
  {name:"Tuscany",country:"Italy",styles:["agriturismo","culture","nature","road-trip"],seasons:["spring","summer","autumn"],transport:["car","train"],summary:"Countryside stays, historic towns and slower days.",accommodation:["agriturismo","holiday-home","hotel","apartment"],pace:["slow","balanced"]},
  {name:"Vienna",country:"Austria",styles:["city","culture"],seasons:["spring","summer","autumn","winter"],transport:["train","car","plane"],summary:"Museums, parks and a compact city break.",accommodation:["hotel","apartment"],pace:["balanced","active"]},
  {name:"Salzburg & Salzkammergut",country:"Austria",styles:["mountains","nature","culture","road-trip"],seasons:["spring","summer","autumn","winter"],transport:["train","car"],summary:"Lakes, mountains and historic towns in one trip.",accommodation:["hotel","holiday-home","camping","apartment"],pace:["slow","balanced","active"]},
  {name:"Swiss Alps",country:"Switzerland",styles:["mountains","nature"],seasons:["spring","summer","autumn","winter"],transport:["train","car"],summary:"Scenic rail journeys, mountain villages and trails.",accommodation:["hotel","holiday-home","camping"],pace:["slow","balanced"]},
  {name:"Amsterdam & Utrecht",country:"Netherlands",styles:["city","culture"],seasons:["spring","summer","autumn"],transport:["train","car","plane"],summary:"Canals, museums and easy city-to-city connections.",accommodation:["hotel","apartment"],pace:["balanced","active"]},
  {name:"Dutch coast",country:"Netherlands",styles:["beach","nature","road-trip"],seasons:["spring","summer"],transport:["train","car"],summary:"Dunes, beaches and relaxed coastal towns.",accommodation:["holiday-home","camping","hotel","apartment"],pace:["slow","balanced"]},
  {name:"Bavarian lakes",country:"Germany",styles:["mountains","nature","beach"],seasons:["spring","summer","autumn"],transport:["train","car"],summary:"Short transfers, lakeside swimming and mountain walks.",accommodation:["hotel","holiday-home","camping","apartment"],pace:["slow","balanced","active"]},
  {name:"Berlin",country:"Germany",styles:["city","culture","theme-parks"],seasons:["spring","summer","autumn","winter"],transport:["train","car","plane"],summary:"Museums, neighbourhoods and attractions for mixed ages.",accommodation:["hotel","apartment"],pace:["balanced","active"]},
];
const normalize=(value:string)=>value.toLocaleLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
function seasonFor(date:string){const month=Number(date.slice(5,7));if([12,1,2].includes(month))return "winter";if([3,4,5].includes(month))return "spring";if([6,7,8].includes(month))return "summer";return "autumn";}
function containsPlace(values:string[],place:DestinationSuggestion){const candidates=[place.name,place.country];return values.some(v=>candidates.some(c=>normalize(v).includes(normalize(c))||normalize(c).includes(normalize(v))));}
export function recommendDestinations(opportunity:Opportunity,profile:TravelProfileSignals|null|undefined,limit=3){
  const season=seasonFor(opportunity.startDate),styles=profile?.preferred_trip_styles??[],transport=profile?.preferred_transport_modes??[];
  const visited=profile?.visited_destinations??[],wishlist=profile?.wishlist_destinations??[],intentions=profile?.annual_intentions??[];
  const matchingIntentions=intentions.filter(i=>!i.season||normalize(i.season).includes(season)||normalize(i.season)==="anytime");
  const intentionStyles=matchingIntentions.map(i=>normalize(i.style??""));
  return destinations.map(place=>{
    let score=0;const reasons:string[]=[];
    if(place.seasons.includes(season)){score+=2;reasons.push(`good seasonal fit for ${season}`);}
    const matchingStyles=place.styles.filter(s=>styles.includes(s));
    if(matchingStyles.length){score+=matchingStyles.length*3;reasons.push(`matches ${matchingStyles.join(", ")} preferences`);}
    const matchingIntent=place.styles.filter(s=>intentionStyles.some(i=>i.includes(s)));
    if(matchingIntent.length){score+=matchingIntent.length*4;reasons.push("matches an annual travel intention");}
    if(transport.length&&place.transport.some(t=>transport.includes(t))){score+=1;reasons.push("works with a preferred transport mode");}
    const preferredStays=profile?.preferred_accommodation_types??[];
    if(preferredStays.length&&place.accommodation.some(t=>preferredStays.includes(t))){score+=2;reasons.push("has accommodation styles you prefer");}
    if(profile?.travel_pace&&place.pace.includes(profile.travel_pace)){score+=1;reasons.push("fits your preferred travel pace");}
    if(containsPlace(wishlist,place)){score+=8;reasons.push("on your travel wishlist");}
    if(containsPlace(visited,place)){score-=12;reasons.push("already visited — shown lower");}
    return {...place,score,reasons};
  }).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name)).slice(0,limit)
    .map(({score,...place})=>({...place,score}));
}
