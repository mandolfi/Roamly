import { describe,expect,it } from "vitest";
import { generateOpportunities } from "./opportunities";
import { bavariaSchoolEvents2027,datesInSchoolEvents } from "./calendars/bavaria-school-2027";
import type { HouseholdCalendar } from "./types";

describe("official Bavarian school calendar",()=>{
  it("expands the 2027 closure periods into date-only values",()=>{
    const dates=datesInSchoolEvents(bavariaSchoolEvents2027,2027);
    expect(dates).toContain("2027-02-08");
    expect(dates).toContain("2027-09-13");
    expect(dates).not.toContain("2026-12-24");
  });
  it("creates short family opportunities within long school breaks",()=>{
    const calendar:HouseholdCalendar={
      year:2027,countryCode:"DE",regionCode:"DE-BY",
      adults:[{id:"adult",name:"Parent",annualLeaveDays:30,workingWeekdays:[1,2,3,4,5]}],
      schoolCalendars:[{childId:"child",childName:"Child",closedDates:datesInSchoolEvents(bavariaSchoolEvents2027,2027),sourceName:"Bavarian State Ministry",sourceUrl:"https://www.km.bayern.de/termine/ferien-und-feiertage"}],
      events:bavariaSchoolEvents2027,
    };
    const opportunities=generateOpportunities(calendar,{maxDays:10,minimumDays:3});
    expect(opportunities.some(x=>x.startDate==="2027-08-02"&&x.endDate==="2027-08-11")).toBe(true);
    // Audit rule: a child is included only when school is closed on every
    // weekday of the window; weekend anchors outside school breaks must
    // therefore exclude the child instead of silently including them.
    expect(opportunities.filter(x=>x.includedChildIds.includes("child"))
      .every(x=>x.childSchoolDays?.child.open===0)).toBe(true);
    expect(opportunities.some(x=>!x.includedChildIds.includes("child"))).toBe(true);
  });
});

import { germanSchoolEvents2027,germanSchoolEventsForRegion2027 } from "./calendars/germany-school-2027";

describe("official German school calendars 2027",()=>{
  it("covers all 16 Länder with KMK-sourced, jurisdiction-specific events",()=>{
    const regions=new Set(germanSchoolEvents2027.map(event=>event.jurisdiction));
    expect(regions.size).toBe(16);
    expect(germanSchoolEventsForRegion2027("DE-BY").some(event=>event.startDate==="2027-08-02"&&event.endDate==="2027-09-13")).toBe(true);
    expect(germanSchoolEventsForRegion2027("DE-HH").some(event=>event.startDate==="2027-03-01"&&event.endDate==="2027-03-12")).toBe(true);
    expect(germanSchoolEventsForRegion2027("DE-BE").some(event=>event.startDate==="2027-07-01"&&event.endDate==="2027-08-14")).toBe(true);
    expect(germanSchoolEventsForRegion2027("DE-NW").some(event=>event.startDate==="2027-07-19"&&event.endDate==="2027-08-31")).toBe(true);
  });
  it("retains provenance on every imported event",()=>{
    expect(germanSchoolEvents2027.every(event=>event.sourceName==="Kultusministerkonferenz (KMK)"&&event.sourceUrl?.includes("kmk.org")&&event.verifiedAt==="2026-12-20")).toBe(true);
  });
});
