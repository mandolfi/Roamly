"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, CalendarDays, Check, Compass, Save, Sparkles, Users } from "lucide-react";
import Link from "next/link";
import { bavaria2027 } from "@/domain/planner/calendars/bavaria-2027";
import { generateOpportunities } from "@/domain/planner/opportunities";
import { optimizeAnnualPlan } from "@/domain/planner/optimizer";
import type { OptimizationMode } from "@/domain/planner/types";
import { recommendDestinations, type TravelProfileSignals } from "@/domain/planner/recommendations";
import { buildDestinationResearchLinks } from "@/domain/research/links";

const fmt = (date: string) => new Date(date + "T12:00:00Z").toLocaleDateString("en-GB", { day:"numeric", month:"short" });
const modeLabels: Record<OptimizationMode,string> = {
  balanced:"Balanced",
  "maximum-time-off":"Maximum time off",
  "budget-conscious":"Budget conscious",
};

export default function AnnualPlannerPage() {
  const [adults,setAdults] = useState(bavaria2027.adults.map(a=>({...a})));
  const [budget,setBudget] = useState(7000);
  const [mode,setMode] = useState<OptimizationMode>("balanced");
  const [selectedIds,setSelectedIds] = useState<string[]>([]);
  const [hasGenerated,setHasGenerated] = useState(false);
  const [saved,setSaved] = useState(false);
  const [homeRegionCode,setHomeRegionCode] = useState("DE-BY");
  const [homeCountry,setHomeCountry] = useState("DE");
  const [originCity,setOriginCity] = useState("Munich");
  const [familyLoaded,setFamilyLoaded] = useState(false);
  const [travelProfile,setTravelProfile] = useState<TravelProfileSignals|null>(null);
  const [schoolCalendars,setSchoolCalendars] = useState<{childId:string;childName:string;closedDates:string[];sourceName:string;sourceUrl?:string;verifiedAt?:string}[]>([]);
  const [schoolEvents,setSchoolEvents] = useState<typeof bavaria2027.events>([]);
  useEffect(()=>{fetch("/api/family/calendar-settings?year=2027").then(async r=>{if(!r.ok)return null;return r.json();}).then(data=>{if(!data)return;if(Array.isArray(data.adults)&&data.adults.length)setAdults(data.adults);if(data.household){setBudget(Number(data.household.annual_budget_eur)||7000);setHomeCountry(data.household.home_country??"DE");setHomeRegionCode(data.household.home_region_code??"");if(data.household.home_city)setOriginCity(data.household.home_city);}if(Array.isArray(data.schoolCalendars))setSchoolCalendars(data.schoolCalendars);if(Array.isArray(data.schoolEvents))setSchoolEvents(data.schoolEvents);if(data.travelProfile)setTravelProfile(data.travelProfile);setFamilyLoaded(true);}).catch(()=>{});},[]);
  const calendar = useMemo(()=>({...bavaria2027,countryCode:homeCountry,regionCode:homeRegionCode,events:[...(homeCountry==="DE"&&homeRegionCode==="DE-BY"?bavaria2027.events:[]),...schoolEvents],schoolCalendars,adults}),[adults,homeCountry,homeRegionCode,schoolCalendars,schoolEvents]);
  const opportunities = useMemo(()=>generateOpportunities(calendar,{maxDays:10,maxExtensionDays:3,minimumDays:3}),[calendar]);
  const selected = opportunities.filter(o=>selectedIds.includes(o.id));
  const plan = optimizeAnnualPlan(calendar,selected,{mode,annualBudgetEur:budget});
  const generatedPlan = optimizeAnnualPlan(calendar,opportunities,{mode,annualBudgetEur:budget});
  const visiblePlan = hasGenerated ? generatedPlan : plan;

  function setAllowance(id:string,value:number) {
    setAdults(current=>current.map(a=>a.id===id?{...a,annualLeaveDays:Math.max(0,Math.min(60,value||0))}:a));
    setSaved(false);
  }
  function toggle(id:string) {
    const next = selectedIds.includes(id) ? selectedIds.filter(x=>x!==id) : [...selectedIds,id];
    const valid = optimizeAnnualPlan(calendar,opportunities.filter(o=>next.includes(o.id)),{mode,annualBudgetEur:budget});
    setSelectedIds(valid.selected.map(o=>o.id));
    setHasGenerated(false);
    setSaved(false);
  }
  function generate() {
    setSelectedIds(generatedPlan.selected.map(o=>o.id));
    setHasGenerated(true);
    setSaved(false);
  }
  function save() {
    localStorage.setItem("roamly-annual-plan-2027",JSON.stringify({adults,budget,mode,selectedIds:visiblePlan.selected.map(o=>o.id)}));
    setSaved(true);
  }
  function load() {
    try {
      const raw=localStorage.getItem("roamly-annual-plan-2027");
      if(!raw) return;
      const data=JSON.parse(raw);
      if(Array.isArray(data.adults)) setAdults(data.adults);
      if(Number.isFinite(data.budget)) setBudget(data.budget);
      if(data.mode in modeLabels) setMode(data.mode);
      if(Array.isArray(data.selectedIds)) setSelectedIds(data.selectedIds);
      setHasGenerated(false);
      setSaved(true);
    } catch { setSaved(false); }
  }

  return <main className="min-h-screen bg-sand text-ink">
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
      <Link href="/" className="flex items-center gap-2 text-sm font-semibold text-ink/60"><ArrowLeft size={16}/> Roamly home</Link>
      <div className="flex items-center gap-2 text-xl font-bold"><span className="grid h-8 w-8 place-items-center rounded-xl bg-ink text-white"><Compass size={18}/></span> roamly<span className="-ml-2 text-coral">.</span></div>
      <button onClick={load} className="rounded-full border border-ink/10 bg-white px-4 py-2 text-xs font-semibold">Load saved plan</button>
    </header>
    <div className="mx-auto max-w-6xl px-5 pb-16">
      <div className="mb-8 rounded-[2rem] bg-ink p-7 text-white md:p-10">
        <div className="flex items-center gap-2 text-xs font-bold tracking-[.18em] text-[#A9D3D0]"><Sparkles size={14}/> ANNUAL PLANNER · 2027</div>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight md:text-5xl">Make your days off go further.</h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-white/65">A deterministic planner that finds date windows and selects a compatible set within each adult’s leave allowance and your household budget. School calendars and verified regional holidays are being connected separately; unsupported regions are not silently treated as Bavaria.</p>
        <div className="mt-7 flex flex-wrap gap-3 text-xs text-white/65"><span className="rounded-full bg-white/10 px-3 py-2"><CalendarDays className="mr-1 inline" size={14}/> {homeRegionCode || homeCountry} · {homeCountry}</span><span className="rounded-full bg-white/10 px-3 py-2"><Users className="mr-1 inline" size={14}/> Per-adult leave limits</span><span className="rounded-full bg-white/10 px-3 py-2">No bookings, no commitments</span>{familyLoaded?<span className="rounded-full bg-white/10 px-3 py-2">Family profile connected</span>:null}</div>
      </div>

      <section className="grid gap-5 lg:grid-cols-[.8fr_1.2fr]">
        <div className="space-y-5">
          <div className="rounded-3xl bg-white p-6 shadow-soft">
            <h2 className="text-lg font-semibold">Household availability</h2>
            <p className="mt-1 text-xs leading-5 text-ink/50">Each adult has an independent annual leave allowance.</p>
            <div className="mt-5 space-y-4">{adults.map(adult=><label key={adult.id} className="block"><span className="text-xs font-semibold text-ink/55">{adult.name}</span><div className="mt-1 flex items-center gap-3"><input type="range" min="0" max="40" value={adult.annualLeaveDays} onChange={e=>setAllowance(adult.id,Number(e.target.value))} className="w-full accent-[#327C88]"/><strong className="w-14 text-right text-lg">{adult.annualLeaveDays} d</strong></div></label>)}</div>
            <div className="mt-6 border-t border-ink/5 pt-5"><label className="text-xs font-semibold text-ink/55">Annual household travel budget</label><div className="mt-2 flex items-center gap-2"><span className="text-2xl font-semibold">€</span><input type="number" min="0" step="100" value={budget} onChange={e=>{setBudget(Math.max(0,Number(e.target.value)));setSaved(false)}} className="w-full rounded-xl bg-sand px-3 py-3 text-xl font-semibold outline-none"/></div></div>
          </div>
          <div className="rounded-3xl bg-white p-6 shadow-soft">
            <h2 className="text-lg font-semibold">What matters most?</h2>
            <div className="mt-4 space-y-2">{(Object.keys(modeLabels) as OptimizationMode[]).map(key=><button key={key} onClick={()=>{setMode(key);setHasGenerated(false);setSaved(false)}} className={`w-full rounded-xl px-4 py-3 text-left text-sm font-semibold ${mode===key?"bg-ocean text-white":"bg-sand text-ink/70"}`}>{modeLabels[key]}</button>)}</div>
            <button onClick={generate} className="mt-5 flex w-full items-center justify-center gap-2 rounded-full bg-coral px-5 py-3.5 text-sm font-bold text-white"><Sparkles size={16}/> Optimize my year</button>
            <button onClick={save} className="mt-2 flex w-full items-center justify-center gap-2 rounded-full border border-ink/10 px-5 py-3 text-sm font-semibold"><Save size={15}/>{saved?"Saved in this browser":"Save this plan"}</button>
          </div>
        </div>

        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="rounded-2xl bg-white p-4"><div className="text-xs text-ink/45">Breaks selected</div><div className="mt-2 text-3xl font-semibold">{visiblePlan.selected.length}</div></div>
            <div className="rounded-2xl bg-white p-4"><div className="text-xs text-ink/45">Days away</div><div className="mt-2 text-3xl font-semibold">{visiblePlan.totalCalendarDays}</div></div>
            <div className="rounded-2xl bg-white p-4"><div className="text-xs text-ink/45">Estimated cost</div><div className="mt-2 text-3xl font-semibold">€{visiblePlan.totalEstimatedCostEur.toLocaleString("en-GB")}</div></div>
            <div className="rounded-2xl bg-white p-4"><div className="text-xs text-ink/45">Budget left</div><div className="mt-2 text-3xl font-semibold">€{visiblePlan.unusedBudgetEur.toLocaleString("en-GB")}</div></div>
          </div>
          <div className="rounded-3xl bg-white p-6 shadow-soft">
            <div className="flex flex-wrap items-end justify-between gap-3"><div><div className="text-xs font-bold tracking-[.16em] text-ocean">CANDIDATE WINDOWS</div><h2 className="mt-2 text-xl font-semibold">Possible breaks in 2027</h2></div><span className="text-xs text-ink/45">{opportunities.length} generated windows</span></div>
            <div className="mt-5 space-y-3">{opportunities.map(item=>{
              const active=visiblePlan.selected.some(x=>x.id===item.id);
              const leaveTotal=Object.values(item.leaveByAdult).reduce((a,b)=>a+b,0);
              return <article key={item.id} className={`rounded-2xl border p-4 ${active?"border-ocean/35 bg-[#F0F6F4]":"border-ink/10 bg-white"}`}>
                <div className="flex items-start justify-between gap-3"><div><div className="text-xs font-semibold text-ink/45">{fmt(item.startDate)} – {fmt(item.endDate)}</div><h3 className="mt-1 font-semibold">{item.title}</h3><div className="mt-2 flex flex-wrap gap-2 text-[11px] text-ink/55"><span>{item.calendarDays} calendar days</span><span>·</span><span>{leaveTotal} leave days total</span><span>·</span><span>~€{item.estimatedCostEur.toLocaleString("en-GB")}</span></div></div><button onClick={()=>toggle(item.id)} aria-label={active?"Remove opportunity":"Add opportunity"} className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${active?"bg-ocean text-white":"bg-sand text-ink"}`}>{active?<Check size={17}/>:<span className="text-lg">+</span>}</button></div>
                <div className="mt-3 flex flex-wrap gap-2">{adults.map(a=><span key={a.id} className="rounded-full bg-white px-2.5 py-1 text-[10px] text-ink/60">{a.name}: {item.leaveByAdult[a.id]??0} leave days</span>)}</div>
                {(()=>{const suggestions=recommendDestinations(item,travelProfile,2);return suggestions.length>0?<div className="mt-4 border-t border-ink/5 pt-3"><div className="mb-2 flex items-center gap-1.5 text-[10px] font-bold tracking-[.12em] text-ocean"><Compass size={12}/> DESTINATION IDEAS · PROFILE MATCH</div><div className="grid gap-2 sm:grid-cols-2">{suggestions.map(place=><div key={place.name} className="rounded-xl bg-white/80 p-3"><div className="text-xs font-semibold">{place.name} <span className="font-normal text-ink/45">· {place.country}</span></div><p className="mt-1 text-[11px] leading-4 text-ink/55">{place.summary}</p><p className="mt-1 text-[10px] text-ocean">{place.reasons.slice(0,2).join(" · ")}</p>{(()=>{const links=buildDestinationResearchLinks({originCity,destination:place.name,startDate:item.startDate,endDate:item.endDate,adults:item.includedAdultIds.length,children:item.includedChildIds.length,preferredTransportModes:travelProfile?.preferred_transport_modes??[]});return <div className="mt-3 flex flex-wrap gap-3 text-[10px] font-semibold"><a href={links.transport} target="_blank" rel="noreferrer" className="text-ocean underline underline-offset-2">Compare transport</a><a href={links.stays} target="_blank" rel="noreferrer" className="text-ocean underline underline-offset-2">Find stays</a><a href={links.activities} target="_blank" rel="noreferrer" className="text-ocean underline underline-offset-2">Activities</a></div>})()}</div>)}</div></div>:null})()}
              </article>;
            })}</div>
          </div>
          <div className="rounded-3xl bg-[#E8EFEA] p-6">
            <h3 className="font-semibold">Leave usage by adult</h3>
            <div className="mt-4 space-y-3">{adults.map(a=>{const used=visiblePlan.leaveUsedByAdult[a.id]??0;return <div key={a.id}><div className="mb-1 flex justify-between text-xs"><span>{a.name}</span><strong>{used} / {a.annualLeaveDays} days</strong></div><div className="h-2 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full bg-leaf" style={{width:`${a.annualLeaveDays?Math.min(100,used/a.annualLeaveDays*100):0}%`}}/></div></div>})}</div>
          </div>
        </div>
      </section>
      <p className="mt-7 text-xs leading-5 text-ink/45">{visiblePlan.searchComplete ? "Optimizer search completed for this candidate set. " : "Optimizer reached its deterministic search limit; this is the best plan found so far, not a proven global optimum. " }Data coverage note: this is a Bavaria 2027 public-holiday baseline, not yet a complete official calendar feed. School holidays, company closures, local exceptions, part-time schedules and verified source links are not yet integrated. Cost estimates are illustrative, rounded planning estimates—not live prices. The optimizer enforces date overlap, per-adult leave and annual budget constraints for the candidates shown.</p>
    </div>
  </main>;
}
