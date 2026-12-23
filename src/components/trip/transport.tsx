"use client";
import clsx from "clsx";
import { Button, Card, euro } from "@/components/ui";
import type { Booking } from "@/domain/trips/types";
import { transportLinks, transportScenarios, type Scenario, type TransportMode } from "@/domain/trips/transport";
import { uid } from "./fields";
import type { TripCtx } from "./trip-view";

const LABEL: Record<TransportMode, string> = { aereo: "✈️ Plane", treno: "🚆 Train", auto: "🚗 Car", auto_soste: "🚗 Car with stops" };
const hours = (h: number) => `${Math.floor(h)} h${h % 1 ? ` ${String(Math.round((h % 1) * 60)).padStart(2, "0")}` : ""}`;

/** Plane, train and car side by side: door-to-door time and cost for the family; choosing one sets budget and bookings. */
export function HowWeGetThere({ c }: { c: TripCtx }) {
  const t = c.trip;
  if (!c.home || !t.destination) {
    return (
      <Card className="p-4 text-[13px]">
        <h3 className="mb-1 text-sm font-bold">How we get there</h3>
        <p className="text-muted">{!t.destination ? "Choose the destination first." : "Add your home town in the family settings to compare plane, train and car."}</p>
      </Card>
    );
  }
  const scenarios = transportScenarios({
    home: c.home, dest: t.destination, homeCountry: c.homeCountry, destCountry: t.destination.country,
    from: t.from, to: t.to, party: c.party, rules: c.rules, agent: t.travel,
  }).filter((s) => s.sensible || s.mode === t.transportMode);
  const cheapest = Math.min(...scenarios.map((s) => s.cost));
  const fastest = Math.min(...scenarios.map((s) => s.hours));

  const choose = (s: Scenario) => {
    const car = s.mode === "auto" || s.mode === "auto_soste";
    const km = s.km ?? 0;
    // For the car, fuel comes from the family's budget rule (km); tolls, vignettes and nights on the way are the "transport" part.
    const transport = car ? s.lines.filter((l) => !l.label.startsWith("Fuel")).reduce((x, l) => x + l.amount, 0) : s.cost;
    const auto = t.bookings.filter((b) => !b.id.startsWith("tr-"));
    const rows: Booking[] = car
      ? s.lines.filter((l) => /Vignette|toll|night/i.test(l.label) && !/Motorway/.test(l.label)).map((l) => ({
        id: `tr-${uid()}`, kind: l.label.includes("night") ? "alloggio" : "auto", title: l.label, status: "da_prenotare", seenPrice: Math.round(l.amount),
      }))
      : [{ id: `tr-${uid()}`, kind: s.mode === "aereo" ? "volo" : "treno", title: s.mode === "aereo" ? "Flights, return" : "Train, return", status: "da_prenotare", seenPrice: s.cost }];
    c.update({ transportMode: s.mode, budget: { ...t.budget, useCar: car, km, transport: Math.round(transport) }, bookings: [...auto, ...rows] });
  };

  return (
    <Card className="p-4">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold">How we get there</h3>
        <span className="text-xs text-muted">{c.home.name} → {t.destination.name} · estimates, return trip, whole family</span>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {scenarios.map((s) => {
          const on = t.transportMode === s.mode;
          const links = transportLinks(s.mode, { from: c.home!.name, to: t.destination!.name, out: t.from, back: t.to, party: c.party });
          return (
            <div key={s.mode} className={clsx("flex flex-col rounded-md border p-3 text-[13px]", on ? "border-green bg-[#f2faf6]" : "border-line bg-white")}>
              <div className="flex items-center justify-between gap-1">
                <b>{LABEL[s.mode]}</b>
                <span className="flex gap-1">
                  {s.cost === cheapest && <span className="rounded bg-green-soft px-1.5 text-[11px] font-semibold text-[#1d5e4a]">cheapest</span>}
                  {s.hours === fastest && <span className="rounded bg-[#e3f0f7] px-1.5 text-[11px] font-semibold text-blue">fastest</span>}
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-3">
                <div><div className="text-lg font-extrabold leading-tight">{hours(s.hours)}</div><div className="text-[11px] text-muted">{s.mode === "auto_soste" ? "driving, one way" : "door to door"}</div></div>
                <div><div className="text-lg font-extrabold leading-tight">~{euro(s.cost)}</div><div className="text-[11px] text-muted">return</div></div>
              </div>
              {s.extraDays > 0 && <div className="mt-1 text-xs text-[#8a6500]">+{s.extraDays} day{s.extraDays > 1 ? "s" : ""} on the road</div>}
              <ul className="mt-2 space-y-0.5 text-xs text-muted">
                {s.lines.map((l) => <li key={l.label} className="flex justify-between gap-2"><span>{l.label}</span><span>{euro(l.amount)}</span></li>)}
              </ul>
              {s.notes.map((n) => <p key={n} className="mt-1 text-xs">{n}</p>)}
              <div className="mt-2 flex flex-wrap gap-x-2 text-xs">
                {links.map((l) => <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="text-blue2 underline">{l.label} ↗</a>)}
              </div>
              <div className="mt-auto pt-2">
                {on ? <span className="text-xs font-semibold text-[#1d5e4a]">✓ Our choice: budget and bookings updated</span> : <Button className="w-full" onClick={() => choose(s)}>Choose</Button>}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
