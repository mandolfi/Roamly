import type { CalendarEvent } from "../types";

const sourceUrl="https://www.kmk.org/fileadmin/Dateien/bilder/KMK/KMK_Kalender2027_WEB.pdf";
const sourceName="Kultusministerkonferenz (KMK)";
const verifiedAt="2026-12-20";

type RegionData={code:string;name:string;periods:Array<[string,string,string]>};
const regions:RegionData[]=[
  {code:"DE-BW",name:"Baden-Württemberg",periods:[["Christmas 2026/27","2027-01-01","2027-01-09"],["Easter","2027-03-25","2027-04-03"],["Whitsun","2027-05-18","2027-05-29"],["Summer","2027-07-29","2027-09-11"],["Autumn","2027-11-02","2027-11-06"],["Christmas 2027/28","2027-12-23","2027-12-31"]]},
  {code:"DE-BY",name:"Bavaria",periods:[["Christmas 2026/27","2027-01-01","2027-01-08"],["Spring","2027-02-08","2027-02-12"],["Easter","2027-03-22","2027-04-02"],["Whitsun","2027-05-18","2027-05-28"],["Summer","2027-08-02","2027-09-13"],["Autumn","2027-11-02","2027-11-05"],["Christmas 2027/28","2027-12-24","2027-12-31"]]},
  {code:"DE-BE",name:"Berlin",periods:[["Christmas 2026/27","2027-01-01","2027-01-02"],["Winter","2027-02-01","2027-02-06"],["Easter","2027-03-22","2027-04-02"],["Ascension/Pentecost","2027-05-18","2027-05-19"],["Summer","2027-07-01","2027-08-14"],["Autumn","2027-10-11","2027-10-23"],["Christmas 2027/28","2027-12-22","2027-12-31"]]},
  {code:"DE-BB",name:"Brandenburg",periods:[["Christmas 2026/27","2027-01-01","2027-01-02"],["Winter","2027-02-01","2027-02-06"],["Easter","2027-03-22","2027-04-03"],["Pentecost","2027-05-18","2027-05-18"],["Summer","2027-07-01","2027-08-14"],["Autumn","2027-10-11","2027-10-23"],["Christmas 2027/28","2027-12-23","2027-12-31"]]},
  {code:"DE-HB",name:"Bremen",periods:[["Christmas 2026/27","2027-01-01","2027-01-09"],["Winter","2027-02-01","2027-02-02"],["Easter","2027-03-22","2027-04-03"],["Ascension/Pentecost","2027-05-18","2027-05-18"],["Summer","2027-07-08","2027-08-18"],["Autumn","2027-10-18","2027-10-30"],["Christmas 2027/28","2027-12-23","2027-12-31"]]},
  {code:"DE-HH",name:"Hamburg",periods:[["Christmas 2026/27","2027-01-01","2027-01-01"],["Winter","2027-01-29","2027-01-29"],["Spring","2027-03-01","2027-03-12"],["Ascension","2027-05-07","2027-05-14"],["Summer","2027-07-01","2027-08-11"],["Autumn","2027-10-11","2027-10-22"],["Christmas 2027/28","2027-12-20","2027-12-31"]]},
  {code:"DE-HE",name:"Hesse",periods:[["Christmas 2026/27","2027-01-01","2027-01-12"],["Easter","2027-03-22","2027-04-02"],["Summer","2027-06-28","2027-08-06"],["Autumn","2027-10-04","2027-10-16"],["Christmas 2027/28","2027-12-23","2027-12-31"]]},
  {code:"DE-MV",name:"Mecklenburg-Vorpommern",periods:[["Christmas 2026/27","2027-01-01","2027-01-02"],["Winter","2027-02-08","2027-02-19"],["Easter","2027-03-22","2027-03-31"],["Spring break","2027-05-14","2027-05-18"],["Summer","2027-07-05","2027-08-14"],["Autumn","2027-10-14","2027-10-23"],["Christmas 2027/28","2027-12-22","2027-12-31"]]},
  {code:"DE-NI",name:"Lower Saxony",periods:[["Christmas 2026/27","2027-01-01","2027-01-09"],["Winter","2027-02-01","2027-02-02"],["Easter","2027-03-22","2027-04-03"],["Ascension/Pentecost","2027-05-07","2027-05-07"],["Summer","2027-07-08","2027-08-18"],["Autumn","2027-10-16","2027-10-30"],["Christmas 2027/28","2027-12-23","2027-12-31"]]},
  {code:"DE-NW",name:"North Rhine-Westphalia",periods:[["Christmas 2026/27","2027-01-01","2027-01-09"],["Easter","2027-03-22","2027-04-03"],["Summer","2027-07-19","2027-08-31"],["Autumn","2027-10-23","2027-11-06"],["Christmas 2027/28","2027-12-24","2027-12-31"]]},
  {code:"DE-RP",name:"Rhineland-Palatinate",periods:[["Christmas 2026/27","2027-01-01","2027-01-06"],["Easter","2027-03-22","2027-04-03"],["Summer","2027-06-28","2027-08-06"],["Autumn","2027-10-04","2027-10-15"],["Christmas 2027/28","2027-12-23","2027-12-31"]]},
  {code:"DE-SL",name:"Saarland",periods:[["Christmas 2026/27","2027-01-01","2027-01-08"],["Winter","2027-02-08","2027-02-12"],["Easter","2027-03-30","2027-04-09"],["Summer","2027-06-28","2027-08-06"],["Autumn","2027-10-04","2027-10-15"],["Christmas 2027/28","2027-12-20","2027-12-31"]]},
  {code:"DE-SN",name:"Saxony",periods:[["Christmas 2026/27","2027-01-01","2027-01-02"],["Winter","2027-02-08","2027-02-19"],["Easter","2027-03-26","2027-04-02"],["Pentecost","2027-05-15","2027-05-22"],["Summer","2027-07-10","2027-08-20"],["Autumn","2027-10-11","2027-10-23"],["Christmas 2027/28","2027-12-23","2027-12-31"]]},
  {code:"DE-ST",name:"Saxony-Anhalt",periods:[["Christmas 2026/27","2027-01-01","2027-01-02"],["Winter","2027-02-01","2027-02-06"],["Easter","2027-03-22","2027-03-27"],["Summer","2027-07-10","2027-08-20"],["Autumn","2027-10-18","2027-10-23"],["Christmas 2027/28","2027-12-20","2027-12-31"]]},
  {code:"DE-SH",name:"Schleswig-Holstein",periods:[["Christmas 2026/27","2027-01-01","2027-01-06"],["Easter","2027-03-30","2027-04-10"],["Summer","2027-07-03","2027-08-14"],["Autumn","2027-10-11","2027-10-23"],["Christmas 2027/28","2027-12-23","2027-12-31"]]},
  {code:"DE-TH",name:"Thuringia",periods:[["Christmas 2026/27","2027-01-01","2027-01-02"],["Winter","2027-02-01","2027-02-06"],["Easter","2027-03-22","2027-04-02"],["Summer","2027-07-10","2027-08-20"],["Autumn","2027-10-09","2027-10-23"],["Christmas 2027/28","2027-12-23","2027-12-31"]]},
];

export const germanSchoolEvents2027:CalendarEvent[]=regions.flatMap(region=>region.periods.map(([name,startDate,endDate])=>({
  id:`de-${region.code.toLowerCase().replace("de-","")}-school-2027-${name.toLowerCase().replace(/[^a-z0-9]+/g,"-")}`,
  name:`${region.name}: ${name} holidays`,startDate,endDate,kind:"school-holiday" as const,
  jurisdiction:region.code,sourceName,sourceUrl,verifiedAt,
})));

export function germanSchoolEventsForRegion2027(regionCode:string):CalendarEvent[]{
  return germanSchoolEvents2027.filter(event=>event.jurisdiction===regionCode);
}
