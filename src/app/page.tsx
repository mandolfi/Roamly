import { ArrowRight, CalendarDays, ChevronDown, Compass, Leaf, MapPin, Plane, Plus, Sparkles, Sun, TrainFront, Users } from "lucide-react";

const opportunities = [
  { dates: "14–17 May", title: "A long weekend, made longer", place: "4 days away · 1 leave day", tag: "Great value", tone: "bg-[#E3F0EA] text-[#477B62]" },
  { dates: "23 May – 7 June", title: "Early summer escape", place: "16 days away · 8 leave days", tag: "Family time", tone: "bg-[#FCE9DF] text-[#B85D3C]" },
  { dates: "1–9 August", title: "The summer window", place: "9 days away · 5 leave days", tag: "Worth exploring", tone: "bg-[#E5EFF5] text-[#176B87]" },
];

const months = [
  { name: "JAN", days: [{ d: "1", c: "holiday" }, { d: "2" }, { d: "3" }, { d: "4" }, { d: "5" }, { d: "6" }, { d: "7" }] },
  { name: "FEB", days: [{ d: "2" }, { d: "3" }, { d: "4" }, { d: "5" }, { d: "6" }, { d: "7" }, { d: "8" }] },
  { name: "MAR", days: [{ d: "2" }, { d: "3" }, { d: "4" }, { d: "5" }, { d: "6", c: "holiday" }, { d: "7" }, { d: "8" }] },
  { name: "APR", days: [{ d: "3" }, { d: "4" }, { d: "5" }, { d: "6", c: "holiday" }, { d: "7" }, { d: "8" }, { d: "9" }] },
];

function Brand() {
  return <div className="flex items-center gap-2.5"><div className="grid h-9 w-9 place-items-center rounded-xl bg-ink text-white"><Compass size={20} /></div><span className="text-xl font-bold tracking-tight text-ink">roamly<span className="text-coral">.</span></span></div>;
}

export default function Home() {
  return (
    <main className="min-h-screen bg-sand">
      <header className="mx-auto flex max-w-[1440px] items-center justify-between px-6 py-5 lg:px-12">
        <Brand />
        <nav className="hidden items-center gap-8 text-sm font-medium text-ink/65 md:flex">
          <a className="text-ink" href="#year">My year</a><a href="#opportunities">Opportunities</a><a href="#trips">My trips</a>
        </nav>
        <div className="flex items-center gap-3"><button className="hidden rounded-full px-4 py-2 text-sm font-semibold text-ink/70 sm:block">EN <ChevronDown className="ml-1 inline" size={14} /></button><button className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white shadow-soft">Your travel space <ArrowRight className="ml-2 inline" size={15} /></button></div>
      </header>

      <section className="mx-auto grid max-w-[1440px] gap-8 px-6 pb-12 pt-8 lg:grid-cols-[1.05fr_.95fr] lg:px-12 lg:pt-14">
        <div className="flex flex-col justify-center">
          <div className="mb-5 inline-flex w-fit items-center gap-2 rounded-full border border-[#D8E4DF] bg-white/70 px-3.5 py-2 text-xs font-semibold tracking-wide text-leaf"><Sparkles size={14} /> YOUR YEAR, WITH ROOM TO ROAM</div>
          <h1 className="max-w-[680px] text-5xl font-semibold leading-[1.04] tracking-[-.045em] text-ink sm:text-6xl xl:text-7xl">Make room for <span className="font-serif font-normal italic text-ocean">more</span> of what matters.</h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-ink/65">A little more time away. A little less calendar juggling. Plan your holidays around the people, places and moments you love.</p>
          <div className="mt-8 flex flex-wrap gap-3"><button className="rounded-full bg-coral px-6 py-3.5 text-sm font-bold text-white shadow-soft">Plan my year <ArrowRight className="ml-2 inline" size={16} /></button><button className="rounded-full border border-ink/15 bg-white/60 px-6 py-3.5 text-sm font-semibold text-ink">Explore how it works</button></div>
          <div className="mt-10 flex items-center gap-5 text-sm text-ink/55"><div className="flex -space-x-2"><span className="grid h-9 w-9 place-items-center rounded-full border-2 border-sand bg-[#F4D6C6] text-xs">M</span><span className="grid h-9 w-9 place-items-center rounded-full border-2 border-sand bg-[#D9E8D8] text-xs">L</span><span className="grid h-9 w-9 place-items-center rounded-full border-2 border-sand bg-[#DCE7F1] text-xs">+</span></div><span>Made for the whole family, not just the calendar.</span></div>
        </div>
        <div className="relative min-h-[430px] overflow-hidden rounded-[2rem] bg-[#C6D9D5] shadow-soft">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_25%,rgba(255,255,255,.6),transparent_35%),linear-gradient(145deg,#D8E7DF_0%,#A8C6C1_50%,#6F9B9A_100%)]" />
          <div className="absolute -right-10 top-8 h-64 w-64 rounded-full bg-[#F5D6A7]/70 blur-2xl" />
          <div className="absolute bottom-0 left-0 right-0 h-[58%] bg-[linear-gradient(155deg,transparent_0_18%,#73958B_19%_35%,#547A72_36%_60%,#315D5B_61%)]" />
          <div className="absolute bottom-[18%] left-[-8%] h-36 w-[120%] rotate-[-8deg] rounded-[50%] bg-[#E8E2D2]/80" />
          <div className="absolute bottom-[8%] left-[12%] h-28 w-[80%] rotate-[7deg] rounded-[50%] bg-[#F7F4EE]/70" />
          <div className="absolute left-7 top-7 rounded-2xl border border-white/60 bg-white/75 p-4 shadow-soft backdrop-blur"><div className="flex items-center gap-2 text-xs font-semibold text-leaf"><Sun size={14} /> YOUR NEXT CHAPTER</div><div className="mt-1 text-xl font-semibold text-ink">Somewhere beautiful.</div><div className="mt-1 text-xs text-ink/55">The dates are closer than you think.</div></div>
          <div className="absolute bottom-7 right-7 rounded-2xl bg-white/90 p-4 shadow-soft backdrop-blur"><div className="flex items-center gap-2 text-xs font-semibold text-ink/55"><MapPin size={14} /> IDEA TO EXPLORE</div><div className="mt-1 font-semibold text-ink">Lake days & mountain air</div><div className="mt-1 text-xs text-ink/55">Northern Italy · 6–8 days</div></div>
          <div className="absolute bottom-[35%] left-[18%] h-3 w-3 rounded-full border-2 border-white bg-coral shadow-lg" />
          <div className="absolute bottom-[39%] left-[18%] h-12 w-12 rounded-full border border-white/60" />
        </div>
      </section>

      <section id="year" className="mx-auto max-w-[1440px] px-6 py-8 lg:px-12">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold tracking-[.18em] text-ocean">YOUR YEAR AT A GLANCE</p><h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink">2027, looking promising.</h2></div><button className="rounded-full border border-ink/15 bg-white px-4 py-2.5 text-sm font-semibold text-ink">Set up your calendar <ArrowRight className="ml-2 inline" size={14} /></button></div>
        <div className="grid gap-4 rounded-[1.75rem] border border-ink/5 bg-white p-5 shadow-soft md:grid-cols-4 md:p-7">
          <div className="md:col-span-1"><div className="text-sm text-ink/55">Your household leave</div><div className="mt-2 text-4xl font-semibold tracking-tight text-ink">58 <span className="text-base font-medium text-ink/45">days</span></div><div className="mt-1 text-xs text-ink/45">Combined available allowance · example</div><div className="mt-5 flex items-center gap-2 text-xs text-leaf"><Users size={14} /> 2 adults · 2 children</div></div>
          <div className="grid grid-cols-2 gap-3 md:col-span-3 md:grid-cols-4">{months.map((m) => <div key={m.name} className="rounded-2xl bg-sand/80 p-3"><div className="mb-3 text-[10px] font-bold tracking-[.2em] text-ink/40">{m.name}</div><div className="grid grid-cols-7 gap-1">{m.days.map((d,i)=><div key={i} className={`grid aspect-square place-items-center rounded-lg text-[10px] ${d.c==="holiday"?"bg-coral/15 font-bold text-[#B85D3C]":"text-ink/55"}`}>{d.d}</div>)}</div></div>)}</div>
          <div className="flex flex-wrap gap-4 border-t border-ink/5 pt-4 text-xs text-ink/50 md:col-span-4"><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-coral" /> Public holiday</span><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-leaf" /> School holiday</span><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-ocean" /> Planned time off</span><span className="ml-auto">Illustrative preview · calendar data not connected yet</span></div>
        </div>
      </section>

      <section id="opportunities" className="mx-auto max-w-[1440px] px-6 py-12 lg:px-12">
        <div className="mb-6 flex items-end justify-between gap-4"><div><p className="text-xs font-bold tracking-[.18em] text-ocean">A SMARTER WAY TO TAKE TIME OFF</p><h2 className="mt-2 text-3xl font-semibold tracking-tight text-ink">Your next opportunities.</h2><p className="mt-2 text-sm text-ink/55">A preview of how Roamly will turn your calendar into possibilities.</p></div><button className="hidden text-sm font-semibold text-ocean md:block">See all opportunities <ArrowRight className="ml-1 inline" size={14} /></button></div>
        <div className="grid gap-4 md:grid-cols-3">{opportunities.map((o,i)=><article key={o.dates} className="rounded-[1.5rem] border border-ink/5 bg-white p-5 shadow-soft"><div className="flex items-center justify-between"><span className="text-xs font-bold tracking-wide text-ink/45">{o.dates}</span><span className={`rounded-full px-3 py-1 text-[10px] font-bold ${o.tone}`}>{o.tag}</span></div><h3 className="mt-6 text-xl font-semibold text-ink">{o.title}</h3><p className="mt-2 text-sm text-ink/55">{o.place}</p><div className="mt-6 flex items-center justify-between border-t border-ink/5 pt-4"><span className="text-xs text-ink/40">Opportunity preview {i+1}</span><ArrowRight size={17} className="text-ocean" /></div></article>)}</div>
      </section>

      <section id="trips" className="mx-auto max-w-[1440px] px-6 pb-16 lg:px-12"><div className="overflow-hidden rounded-[2rem] bg-ink p-8 text-white md:flex md:items-center md:justify-between md:p-10"><div><div className="flex items-center gap-2 text-xs font-bold tracking-[.18em] text-[#A9D3D0]"><Sparkles size={14} /> WHEN YOU'RE READY TO GO</div><h2 className="mt-3 max-w-xl text-3xl font-semibold tracking-tight">From a free weekend to a trip worth remembering.</h2><p className="mt-3 max-w-xl text-sm leading-6 text-white/60">Build a visual itinerary, explore places on a map, compare ways to get there and keep your plans in one place.</p><button className="mt-6 rounded-full bg-white px-5 py-3 text-sm font-bold text-ink">Explore trip planning <ArrowRight className="ml-2 inline" size={15} /></button></div><div className="mt-8 flex gap-3 md:mt-0"><div className="rounded-2xl bg-white/10 p-4"><Plane size={22} /><div className="mt-3 text-xs text-white/60">Flights</div></div><div className="rounded-2xl bg-white/10 p-4"><TrainFront size={22} /><div className="mt-3 text-xs text-white/60">Trains</div></div><div className="rounded-2xl bg-white/10 p-4"><Leaf size={22} /><div className="mt-3 text-xs text-white/60">CO₂ impact</div></div></div></div>
      </section>
      <footer className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-6 pb-8 text-xs text-ink/40 lg:px-12"><Brand /><span>Make room for more. © 2026 Roamly</span><span>Product preview · Not connected to live travel data</span></footer>
    </main>
  );
}
