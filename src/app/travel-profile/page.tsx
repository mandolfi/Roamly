"use client";
import { DestinationPhoto, Card, inputCls, labelCls, useApp } from "@/components/app-shell";

const INTERESTS = ["beach", "resort", "mountains", "nature", "city", "road-trip", "culture", "adventure", "family", "theme-parks", "relaxation", "outdoor", "agriturismo"];
const TRANSPORT = ["train", "car", "plane", "bus", "ferry", "camper"];
const STAYS = ["hotel", "apartment", "holiday-home", "camping", "camper", "resort", "agriturismo"];
function Chips({ values, options, onChange }: { values: string[]; options: string[]; onChange: (v: string[]) => void }) {
  return <div className="mt-2 flex flex-wrap gap-2">{options.map((option) => {
    const active = values.includes(option);
    return <button key={option} aria-pressed={active} onClick={() => onChange(active ? values.filter((v) => v !== option) : [...values, option])}
      className={`rounded-full px-3.5 py-2 text-xs font-bold capitalize ${active ? "bg-ocean text-white" : "bg-sand text-ink/60"}`}>{option.replace("-", " ")}</button>;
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
      <h1 className="text-3xl font-extrabold tracking-tight">{t("travelProfileTitle")}</h1>
      <p className="mt-2 text-sm leading-6 text-ink/60">Editable at any time. Roamly uses this to rank opportunities and destinations — scoring is transparent, never a black box.</p>
      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label={t("interests")}>
        {cards.map((card) => {
          const active = p.interests.includes(card.value);
          return (
            <button key={card.value} aria-pressed={active} onClick={() => setP({ interests: active ? p.interests.filter((x) => x !== card.value) : [...p.interests, card.value] })}
              className={`overflow-hidden rounded-3xl bg-white text-left shadow-soft ring-4 ${active ? "ring-ocean" : "ring-transparent"}`}>
              <DestinationPhoto name={card.seed} className="h-36" />
              <span className="block p-5"><strong>{card.title}</strong><span className="mt-1 block text-sm text-ink/55">{card.sub}</span></span>
            </button>
          );
        })}
      </section>
      <Card className="mt-5 space-y-6">
        <div><h2 className="font-extrabold">{t("interests")}</h2><Chips values={p.interests} options={INTERESTS} onChange={(v) => setP({ interests: v })} /></div>
        <div><h2 className="font-extrabold">{t("transport")}</h2><Chips values={p.transport} options={TRANSPORT} onChange={(v) => setP({ transport: v })} /></div>
        <div><h2 className="font-extrabold">{t("accommodation")}</h2><Chips values={p.accommodation} options={STAYS} onChange={(v) => setP({ accommodation: v })} /></div>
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
      </Card>
    </div>
  );
}
