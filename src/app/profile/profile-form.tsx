"use client";

import { useState } from "react";
import { saveFamilyProfile } from "./actions";

type Adult={memberId:string;displayName:string;annualLeaveAllowance:number;workingWeekdays:number[]};
type Child={id?:string;firstName:string;dateOfBirth:string;schoolSystem:string;schoolCountry:string;schoolRegionCode:string;schoolRegionName:string;schoolName:string};
const weekdays=[{n:1,l:"Mon"},{n:2,l:"Tue"},{n:3,l:"Wed"},{n:4,l:"Thu"},{n:5,l:"Fri"},{n:6,l:"Sat"},{n:0,l:"Sun"}];
export default function ProfileForm({householdId,homeCity,homeCountry,homeRegionCode,annualBudget,adults:initialAdults,children:initialChildren,year}:{householdId:string;homeCity:string;homeCountry:string;homeRegionCode:string;annualBudget:number;adults:Adult[];children:Child[];year:number}) {
  const [adults,setAdults]=useState(initialAdults);
  const [children,setChildren]=useState(initialChildren);
  const [selectedYear,setSelectedYear]=useState(year);
  function updateAdult(index:number,patch:Partial<Adult>){setAdults(xs=>xs.map((a,i)=>i===index?{...a,...patch}:a));}
  function updateChild(index:number,patch:Partial<Child>){setChildren(xs=>xs.map((c,i)=>i===index?{...c,...patch}:c));}
  function addChild(){setChildren(xs=>[...xs,{firstName:"",dateOfBirth:"2018-01-01",schoolSystem:"primary",schoolCountry:homeCountry||"DE",schoolRegionCode:homeRegionCode||"DE-BY",schoolRegionName:"",schoolName:""}]);}
  return <form action={saveFamilyProfile} className="space-y-6">
    <input type="hidden" name="householdId" value={householdId}/>
    <input type="hidden" name="adults" value={JSON.stringify(adults)}/>
    <input type="hidden" name="children" value={JSON.stringify(children)}/>
    <section className="rounded-3xl bg-white p-6 shadow-soft"><h2 className="text-lg font-semibold">Home and household budget</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="text-xs font-semibold text-ink/55">Home city<input name="homeCity" defaultValue={homeCity} placeholder="Munich" className="mt-1 w-full rounded-xl bg-sand px-3 py-3 text-sm text-ink"/></label>
      <label className="text-xs font-semibold text-ink/55">Country<select name="homeCountry" defaultValue={homeCountry||"DE"} className="mt-1 w-full rounded-xl bg-sand px-3 py-3 text-sm text-ink">{["DE","IT","AT","CH","NL"].map(x=><option key={x}>{x}</option>)}</select></label>
      <label className="text-xs font-semibold text-ink/55">Region / state code<input name="homeRegionCode" defaultValue={homeRegionCode} placeholder="DE-BY" className="mt-1 w-full rounded-xl bg-sand px-3 py-3 text-sm text-ink"/></label>
      <label className="text-xs font-semibold text-ink/55">Annual travel budget (€)<input type="number" min="0" step="100" name="annualBudget" defaultValue={annualBudget} className="mt-1 w-full rounded-xl bg-sand px-3 py-3 text-sm text-ink"/></label>
    </div></section>
    <section className="rounded-3xl bg-white p-6 shadow-soft"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Adults and time off</h2><p className="mt-1 text-xs text-ink/50">Each adult has a separate allowance and working week.</p></div><label className="text-xs font-semibold text-ink/55">Calendar year<select name="calendarYear" value={selectedYear} onChange={e=>setSelectedYear(Number(e.target.value))} className="ml-2 rounded-lg bg-sand px-2 py-2">{[2027,2028,2029,2030].map(y=><option key={y}>{y}</option>)}</select></label></div>
      <div className="mt-4 space-y-4">{adults.map((a,i)=><div key={a.memberId} className="rounded-2xl bg-sand p-4"><div className="grid gap-3 sm:grid-cols-[1fr_130px]"><label className="text-xs font-semibold text-ink/55">Display name<input value={a.displayName} onChange={e=>updateAdult(i,{displayName:e.target.value})} className="mt-1 w-full rounded-lg bg-white px-3 py-2.5 text-sm text-ink"/></label><label className="text-xs font-semibold text-ink/55">Annual leave days<input type="number" min="0" max="60" value={a.annualLeaveAllowance} onChange={e=>updateAdult(i,{annualLeaveAllowance:Number(e.target.value)})} className="mt-1 w-full rounded-lg bg-white px-3 py-2.5 text-sm text-ink"/></label></div><div className="mt-3"><p className="text-[10px] font-bold uppercase tracking-wider text-ink/45">Working days</p><div className="mt-2 flex flex-wrap gap-2">{weekdays.map(d=><label key={d.n} className={`rounded-full px-3 py-2 text-xs font-semibold ${a.workingWeekdays.includes(d.n)?"bg-ocean text-white":"bg-white text-ink/55"}`}><input type="checkbox" className="sr-only" checked={a.workingWeekdays.includes(d.n)} onChange={e=>updateAdult(i,{workingWeekdays:e.target.checked?[...a.workingWeekdays,d.n]:a.workingWeekdays.filter(x=>x!==d.n)})}/>{d.l}</label>)}</div></div></div>)}</div>
    </section>
    <section className="rounded-3xl bg-white p-6 shadow-soft"><div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Children and school calendars</h2><p className="mt-1 text-xs text-ink/50">School system and region determine which official closures apply.</p></div><button type="button" onClick={addChild} className="rounded-full bg-ocean px-4 py-2.5 text-xs font-bold text-white">Add child +</button></div>
      <div className="mt-4 space-y-4">{children.map((c,i)=><div key={c.id??"new-"+i} className="rounded-2xl bg-sand p-4"><div className="flex items-center justify-between"><strong className="text-sm">Child {i+1}</strong><button type="button" onClick={()=>setChildren(xs=>xs.filter((_,j)=>j!==i))} className="text-xs font-semibold text-coral">Remove</button></div><div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-semibold text-ink/55">First name<input value={c.firstName} onChange={e=>updateChild(i,{firstName:e.target.value})} required className="mt-1 w-full rounded-lg bg-white px-3 py-2.5 text-sm text-ink"/></label>
        <label className="text-xs font-semibold text-ink/55">Date of birth<input type="date" value={c.dateOfBirth} onChange={e=>updateChild(i,{dateOfBirth:e.target.value})} required className="mt-1 w-full rounded-lg bg-white px-3 py-2.5 text-sm text-ink"/></label>
        <label className="text-xs font-semibold text-ink/55">School type<select value={c.schoolSystem} onChange={e=>updateChild(i,{schoolSystem:e.target.value})} className="mt-1 w-full rounded-lg bg-white px-3 py-2.5 text-sm text-ink">{["kindergarten","primary","lower-secondary","upper-secondary","other"].map(x=><option key={x} value={x}>{x}</option>)}</select></label>
        <label className="text-xs font-semibold text-ink/55">School country<select value={c.schoolCountry} onChange={e=>updateChild(i,{schoolCountry:e.target.value})} className="mt-1 w-full rounded-lg bg-white px-3 py-2.5 text-sm text-ink">{["DE","IT","AT","CH","NL"].map(x=><option key={x}>{x}</option>)}</select></label>
        <label className="text-xs font-semibold text-ink/55">Region code<input value={c.schoolRegionCode} onChange={e=>updateChild(i,{schoolRegionCode:e.target.value})} placeholder="DE-BY" required className="mt-1 w-full rounded-lg bg-white px-3 py-2.5 text-sm text-ink"/></label>
        <label className="text-xs font-semibold text-ink/55">Region name<input value={c.schoolRegionName} onChange={e=>updateChild(i,{schoolRegionName:e.target.value})} placeholder="Bavaria" className="mt-1 w-full rounded-lg bg-white px-3 py-2.5 text-sm text-ink"/></label>
        <label className="text-xs font-semibold text-ink/55 sm:col-span-2">School name (optional)<input value={c.schoolName} onChange={e=>updateChild(i,{schoolName:e.target.value})} className="mt-1 w-full rounded-lg bg-white px-3 py-2.5 text-sm text-ink"/></label>
      </div></div>)}</div>
    </section>
    <button className="w-full rounded-full bg-coral px-6 py-4 text-sm font-bold text-white">Save family profile</button>
  </form>;
}
