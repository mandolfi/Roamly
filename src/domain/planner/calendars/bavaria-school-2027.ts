import type { CalendarEvent } from "../types";

const sourceUrl="https://www.km.bayern.de/termine/ferien-und-feiertage";
const sourceName="Bavarian State Ministry of Education and Culture";
const verifiedAt="2026-12-20";

/** Official Bavarian school holidays falling in calendar year 2027 (school year 2026/27). */
export const bavariaSchoolEvents2027:CalendarEvent[]=[
  {id:"de-by-school-2027-christmas-2026",name:"Christmas holidays 2026/27",startDate:"2027-01-01",endDate:"2027-01-08",kind:"school-holiday",jurisdiction:"DE-BY",sourceName,sourceUrl,verifiedAt},
  {id:"de-by-school-2027-spring",name:"Spring holidays",startDate:"2027-02-08",endDate:"2027-02-12",kind:"school-holiday",jurisdiction:"DE-BY",sourceName,sourceUrl,verifiedAt},
  {id:"de-by-school-2027-easter",name:"Easter holidays",startDate:"2027-03-22",endDate:"2027-04-02",kind:"school-holiday",jurisdiction:"DE-BY",sourceName,sourceUrl,verifiedAt},
  {id:"de-by-school-2027-pentecost",name:"Whitsun holidays",startDate:"2027-05-18",endDate:"2027-05-28",kind:"school-holiday",jurisdiction:"DE-BY",sourceName,sourceUrl,verifiedAt},
  {id:"de-by-school-2027-summer",name:"Summer holidays",startDate:"2027-08-02",endDate:"2027-09-13",kind:"school-holiday",jurisdiction:"DE-BY",sourceName,sourceUrl,verifiedAt},
];

export function datesInSchoolEvents(events:CalendarEvent[],year:number):string[]{
  const dates=new Set<string>();
  for(const event of events){
    const start=new Date(event.startDate+"T12:00:00Z");
    const end=new Date(event.endDate+"T12:00:00Z");
    for(let d=new Date(start);d<=end;d.setUTCDate(d.getUTCDate()+1)){
      if(d.getUTCFullYear()===year)dates.add(d.toISOString().slice(0,10));
    }
  }
  return [...dates].sort();
}
