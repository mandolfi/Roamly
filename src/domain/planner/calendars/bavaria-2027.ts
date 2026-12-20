import type { HouseholdCalendar } from "../types";

/**
 * Curated public-holiday baseline for Bavaria, Germany, 2027.
 * Before production use, replace/verify this adapter against the official
 * Bavarian state calendar and attach per-event source metadata.
 */
export const bavaria2027: HouseholdCalendar = {
  year: 2027,
  countryCode: "DE",
  regionCode: "DE-BY",
  adults: [
    { id: "adult-1", name: "Adult 1", annualLeaveDays: 30, workingWeekdays: [1,2,3,4,5] },
    { id: "adult-2", name: "Adult 2", annualLeaveDays: 30, workingWeekdays: [1,2,3,4,5] },
  ],
  schoolCalendars: [],
  events: [
    { id:"de-by-2027-nyd", name:"New Year's Day", startDate:"2027-01-01", endDate:"2027-01-01", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"Curated baseline" },
    { id:"de-by-2027-epiphany", name:"Epiphany", startDate:"2027-01-06", endDate:"2027-01-06", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"Curated baseline" },
    { id:"de-by-2027-good-friday", name:"Good Friday", startDate:"2027-03-26", endDate:"2027-03-26", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"Curated baseline" },
    { id:"de-by-2027-easter-monday", name:"Easter Monday", startDate:"2027-03-29", endDate:"2027-03-29", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"Curated baseline" },
    { id:"de-by-2027-labour", name:"Labour Day", startDate:"2027-05-01", endDate:"2027-05-01", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"Curated baseline" },
    { id:"de-by-2027-ascension", name:"Ascension Day", startDate:"2027-05-06", endDate:"2027-05-06", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"Curated baseline" },
    { id:"de-by-2027-whit-monday", name:"Whit Monday", startDate:"2027-05-17", endDate:"2027-05-17", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"Curated baseline" },
    { id:"de-by-2027-corpus-christi", name:"Corpus Christi", startDate:"2027-05-27", endDate:"2027-05-27", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"Curated baseline" },
    { id:"de-by-2027-assumption", name:"Assumption Day", startDate:"2027-08-15", endDate:"2027-08-15", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"Curated baseline" },
    { id:"de-by-2027-german-unity", name:"German Unity Day", startDate:"2027-10-03", endDate:"2027-10-03", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"Curated baseline" },
    { id:"de-by-2027-all-saints", name:"All Saints' Day", startDate:"2027-11-01", endDate:"2027-11-01", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"Curated baseline" },
    { id:"de-by-2027-christmas-1", name:"Christmas Day", startDate:"2027-12-25", endDate:"2027-12-25", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"Curated baseline" },
    { id:"de-by-2027-christmas-2", name:"St Stephen's Day", startDate:"2027-12-26", endDate:"2027-12-26", kind:"public-holiday", jurisdiction:"DE-BY", sourceName:"Curated baseline" },
  ],
};
