import { describe, expect, it } from "vitest";
import { recommendDestinations } from "./recommendations";
import type { Opportunity } from "@/domain/planner/types";
const opportunity:Opportunity={id:"test",title:"Summer break",startDate:"2027-07-10",endDate:"2027-07-16",calendarDays:7,leaveByAdult:{"a":5},schoolDaysClosed:5,estimatedCostEur:1800,costConfidence:"rough",includedAdultIds:["a"],includedChildIds:["c"],eventIds:[],explanation:[]};
describe("profile-aware destination recommendations",()=>{
  it("boosts wishlist destinations and explains the match",()=>{
    const result=recommendDestinations(opportunity,{wishlist_destinations:["Tuscany"]},3);
    expect(result[0].name).toBe("Tuscany");
    expect(result[0].reasons).toContain("on your travel wishlist");
  });
  it("downranks places already visited",()=>{
    const visited=recommendDestinations(opportunity,{visited_destinations:["Tuscany"]},60);
    const plain=recommendDestinations(opportunity,{},60);
    expect(visited.findIndex(x=>x.name==="Tuscany")).toBeGreaterThan(plain.findIndex(x=>x.name==="Tuscany"));
  });
  it("uses accommodation and pace preferences",()=>{
    const result=recommendDestinations(opportunity,{preferred_accommodation_types:["agriturismo"],preferred_trip_styles:["agriturismo"],travel_pace:"slow"},10);
    expect(result[0].name).toBe("Tuscany");
    expect(result[0].reasons).toContain("has accommodation styles you prefer");
    expect(result[0].reasons).toContain("fits your preferred travel pace");
  });
  it("uses style and annual intention signals",()=>{
    const result=recommendDestinations(opportunity,{preferred_trip_styles:["mountains"],annual_intentions:[{season:"Summer",style:"mountains",notes:"hiking"}]},3);
    expect(result.some(x=>x.name==="South Tyrol")).toBe(true);
    expect(result.find(x=>x.name==="South Tyrol")?.reasons).toContain("matches an annual travel intention");
  });
});
