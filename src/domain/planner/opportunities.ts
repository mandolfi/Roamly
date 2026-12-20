import { addDays, eachDate, inclusiveDays } from "./dates";
import type { HouseholdCalendar, Opportunity } from "./types";

export interface OpportunityGenerationOptions {
  maxDays?: number;
  maxExtensionDays?: number;
  minimumDays?: number;
  estimatedDailyCostPerPersonEur?: number;
  adultsTravelling?: string[];
  childrenTravelling?: string[];
}

/** Generates candidate breaks around validated public holidays and school closures. */
export function generateOpportunities(calendar:HouseholdCalendar,options:OpportunityGenerationOptions={}):Opportunity[] {
  const maxDays=options.maxDays??10,extension=options.maxExtensionDays??3,minimumDays=options.minimumDays??3;
  const dailyCost=options.estimatedDailyCostPerPersonEur??75;
  const adults=calendar.adults.filter(a=>!options.adultsTravelling||options.adultsTravelling.includes(a.id));
  const children=calendar.schoolCalendars.filter(c=>!options.childrenTravelling||options.childrenTravelling.includes(c.childId));
  const anchors=calendar.events.filter(e=>e.kind==="public-holiday"||e.kind==="school-holiday");
  const candidates=new Map<string,Opportunity>();
  for(const event of anchors){
    const ranges:Array<{startDate:string;endDate:string}>=[];
    if(event.kind==="school-holiday"){
      const lengths=[...new Set([minimumDays,Math.min(maxDays,5),Math.min(maxDays,7),maxDays])].filter(n=>n>=minimumDays&&n<=maxDays);
      for(let start=event.startDate;start<=event.endDate;start=addDays(start,1))for(const length of lengths){const end=addDays(start,length-1);if(end<=event.endDate)ranges.push({startDate:start,endDate:end});}
    } else {
      for(let before=0;before<=extension;before++)for(let after=0;after<=extension;after++)ranges.push({startDate:addDays(event.startDate,-before),endDate:addDays(event.endDate,after)});
    }
    for(const {startDate,endDate} of ranges){
    const calendarDays=inclusiveDays(startDate,endDate);
    if(calendarDays<minimumDays||calendarDays>maxDays)continue;
    const dates=eachDate(startDate,endDate),leaveByAdult:Record<string,number>={};
    for(const adult of adults){
      const unavailable=new Set(adult.unavailableDates??[]);
      leaveByAdult[adult.id]=dates.filter(date=>adult.workingWeekdays.includes(new Date(date+"T00:00:00Z").getUTCDay())
        &&!unavailable.has(date)
        &&!calendar.events.some(e=>e.kind==="public-holiday"&&date>=e.startDate&&date<=e.endDate)
        &&!calendar.events.some(e=>e.kind==="company-closure"&&date>=e.startDate&&date<=e.endDate)).length;
    }
    if(adults.some(a=>(a.unavailableDates??[]).some(d=>d>=startDate&&d<=endDate)))continue;
    if(event.kind==="school-holiday"&&!children.some(child=>dates.some(date=>child.closedDates.includes(date))))continue;
    const eventChildren=event.kind==="school-holiday"?children.filter(child=>dates.some(date=>child.closedDates.includes(date))):children;
    const schoolDaysClosed=dates.filter(date=>eventChildren.length>0&&eventChildren.every(child=>child.closedDates.includes(date))).length;
    const personCount=adults.length+eventChildren.length;
    const estimatedCostEur=Math.ceil(calendarDays*Math.max(1,personCount)*dailyCost/100)*100;
    const key=`${startDate}/${endDate}`;
    const opportunity:Opportunity={id:`opp-${startDate}-${endDate}`,title:`${event.name} break`,startDate,endDate,calendarDays,leaveByAdult,schoolDaysClosed,
      estimatedCostEur,costConfidence:"rough",includedAdultIds:adults.map(a=>a.id),includedChildIds:eventChildren.map(c=>c.childId),eventIds:[event.id],
      explanation:[`Includes ${event.name} (${event.startDate}–${event.endDate}).`,`${calendarDays} calendar days; leave is calculated per adult's working pattern.`,"Budget is an indicative estimate rounded up to €100, not a live quote."]};
    const existing=candidates.get(key);
    if(!existing||Object.values(leaveByAdult).reduce((a,b)=>a+b,0)<Object.values(existing.leaveByAdult).reduce((a,b)=>a+b,0))candidates.set(key,opportunity);
    }
  }
  return [...candidates.values()].filter(o=>Object.values(o.leaveByAdult).every(Number.isFinite))
    .sort((a,b)=>a.startDate.localeCompare(b.startDate)||a.endDate.localeCompare(b.endDate));
}
