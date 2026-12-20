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
    expect(opportunities.every(x=>x.includedChildIds.includes("child"))).toBe(true);
  });
});
