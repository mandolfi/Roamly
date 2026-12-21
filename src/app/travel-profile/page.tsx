"use client";
import { Check, Compass } from "lucide-react";
import { DestinationPhoto, inputCls, labelCls, useApp } from "@/components/app-shell";
import { PageHero, SectionCard, SectionTitle } from "@/components/page-hero";
import { IMAGES, imageForInterest } from "@/lib/images";

const INTERESTS = ["beach", "resort", "mountains", "nature", "city", "road-trip", "culture", "adventure", "family", "theme-parks", "relaxation", "outdoor", "agriturismo"];
const TRANSPORT = ["train", "car", "plane", "bus", "ferry", "camper"];
const STAYS = ["hotel", "apartment", "holiday-home", "camping", "camper", "resort", "agriturismo"];
function Chips({ values, options, onChange }: { values: string[]; options: string[]; onChange: (v: string[]) => void }) {
  return <div className="mt-2 flex flex-wrap gap-2">{options.map((option) => {
    const active = values.includes(option);
    return <button key={option} aria-pressed={active} onClick={() => onChange(active ? values.filter((v) => v !== option) : [...values, option])}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-bold capitalize transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean/50 ${active ? "bg-ocean text-white shadow-sm" : "bg-sand text-ink/60 hover:bg-sky"}`}>{active && <Check size={14} />}{option.replace("-", " ")}</button>;
  })}</div>;
}
const lines = (v: string[]) => v.join("\n");
const parseLines = (v: string) => v.split(/\n|,/).map((x) => x.trim()).filter(Boolean).slice(0, 100);

export default function TravelProfilePage() {
  const { t, state, update } = useApp();
  const p = state.profile;
  const setP = (patch: Partial<typeof p>) => update((s) => ({ ...s, isDemo: false, profile: { ...s.profile, ...patch } }));
  const cards = [
    { title: t("beachResorts"), sub: t("beachSub"), seed: "Beach resort family", value: "beach" },
    { title: t("natureMountains"), sub: t("natureSub"), seed: "Alpine lake mountains", value: "mountains" },
    { title: t("cityBreaks"), sub: t("citySub"), seed: "Old town city break", value: "city" },
    { title: t("roadTrips"), sub: t("roadSub"), seed: "Coastal road trip", value: "road-trip" },
  ];
  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      <PageHero image={IMAGES.beach} size="sm" eyebrow={<><Compass size={13} /> {t("navTravelProfile")}</>}
        title={t("travelProfileTitle")}
        subtitle="Editable at any time. Roamly uses this to rank opportunities and destinations — scoring is transparent, never a black box." />
      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label={t("interests")}>
        {cards.map((card) => {
          const active = p.interests.includes(card.value);
          return (
            <button key={card.value} aria-pressed={active} onClick={() => setP({ interests: active ? p.interests.filter((x) => x !== card.value) : [...p.interests, card.value] })}
              className={`group relative overflow-hidden rounded-[1.75rem] bg-white text-left shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-xl focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ocean/60 ${active ? "ring-4 ring-ocean" : "ring-4 ring-transparent"}`}>
              <span className="relative block">
                <DestinationPhoto name={card.title} src={imageForInterest(card.value).src} alt={imageForInterest(card.value).alt} className="h-44 w-full [&_img]:transition-transform [&_img]:duration-700 group-hover:[&_img]:scale-105" />
                {active && <span className="absolute right-3.5 top-3.5 grid h-8 w-8 place-items-center rounded-full bg-ocean text-white shadow"><Check size={16} /></span>}
              </span>
              <span className="block p-5"><strong className="tracking-tight">{card.title}</strong><span className="mt-1 block text-sm leading-5 text-ink/55">{card.sub}</span></span>
            </button>
          );
        })}
      </section>
      <SectionCard className="mt-5 space-y-7">
        <div><SectionTitle icon={<Compass size={17} />}>{t("interests")}</SectionTitle><Chips values={p.interests} options={INTERESTS} onChange={(v) => setP({ interests: v })} /></div>
        <div><SectionTitle icon={<Compass size={17} />}>{t("transport")}</SectionTitle><Chips values={p.transport} options={TRANSPORT} onChange={(v) => setP({ transport: v })} /></div>
        <div><SectionTitle icon={<Compass size={17} />}>{t("accommodation")}</SectionTitle><Chips values={p.accommodation} options={STAYS} onChange={(v) => setP({ accommodation: v })} /></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className={labelCls}>{t("pace")}
            <select className={inputCls} value={p.pace} onChange={(e) => setP({ pace: e.target.value })}>{["slow", "balanced", "active"].map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className={labelCls}>Comfort
            <select className={inputCls} value={p.comfort} onChange={(e) => setP({ comfort: e.target.value })}>{["budget", "mid-range", "comfort", "premium"].map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className={labelCls}>{t("climate")}
            <select className={inputCls} value={p.climate} onChange={(e) => setP({ climate: e.target.value })}>{["any", "warm", "mild", "cool", "snow"].map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className={labelCls}>{t("maxDriving")}<input type="number" min={0} max={24} className={inputCls} value={p.maxDrivingHours} onChange={(e) => setP({ maxDrivingHours: Math.max(0, Math.min(24, Number(e.target.value))) })} /></label>
          <label className={labelCls}>Per-trip budget (€)<input type="number" min={0} step={100} className={inputCls} value={p.perTripBudgetEur} onChange={(e) => setP({ perTripBudgetEur: Math.max(0, Number(e.target.value)) })} /></label>
          <label className="flex items-center gap-3 pt-6 text-sm font-semibold">
            <input type="checkbox" className="h-5 w-5 accent-[#176B87]" checked={p.withChildren} onChange={(e) => setP({ withChildren: e.target.checked })} />{t("withChildren")}
          </label>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <label className={labelCls}>{t("visited")}<textarea rows={5} className={inputCls} value={lines(p.visited)} onChange={(e) => setP({ visited: parseLines(e.target.value) })} /></label>
          <label className={labelCls}>{t("wishlist")}<textarea rows={5} className={inputCls} value={lines(p.wishlist)} onChange={(e) => setP({ wishlist: parseLines(e.target.value) })} /></label>
          <label className={labelCls}>{t("avoid")}<textarea rows={5} className={inputCls} value={lines(p.avoid)} onChange={(e) => setP({ avoid: parseLines(e.target.value) })} /></label>
        </div>
        <label className={labelCls}>{t("intentions")} <span className="font-normal">(one per line: Season | style | notes)</span>
          <textarea rows={4} className={inputCls} value={lines(p.intentions)} onChange={(e) => setP({ intentions: e.target.value.split("\n").slice(0, 30) })} /></label>
        <label className={labelCls}>Notes<textarea rows={3} className={inputCls} value={p.notes} onChange={(e) => setP({ notes: e.target.value.slice(0, 2000) })} /></label>
      </SectionCard>
    </div>
  );
}
