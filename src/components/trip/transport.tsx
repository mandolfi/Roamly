"use client";
import clsx from "clsx";
import { useState } from "react";
import { Button, Card, euro } from "@/components/ui";
import type { Booking } from "@/domain/trips/types";
import { bookingWindow, transportLinks, transportScenarios, type Scenario, type TransportMode } from "@/domain/trips/transport";
import { fmtDate } from "@/lib/format";
import { uid } from "./fields";
import type { TripCtx } from "./trip-view";

const LABEL: Record<TransportMode, string> = { aereo: "✈️ Plane", treno: "🚆 Train", notte: "🌙 Night train", auto: "🚗 Car", auto_soste: "🚗 Car with stops" };
const hours = (h: number) => `${Math.floor(h)} h${h % 1 ? ` ${String(Math.round((h % 1) * 60)).padStart(2, "0")}` : ""}`;

/** Plane, train and car side by side: door-to-door time and cost for the family; choosing one sets budget and bookings. */
export function HowWeGetThere({ c }: { c: TripCtx }) {
  const [stopsMsg, setStopsMsg] = useState<string | null>(null);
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
    from: t.from, to: t.to, party: c.party, rules: c.rules, agent: t.travel, stops: t.stops, returnDirect: t.returnDirect,
  }).filter((s) => s.sensible || s.mode === t.transportMode);
  const cheapest = Math.min(...scenarios.map((s) => s.cost));
  const fastest = Math.min(...scenarios.map((s) => s.hours));

  const today = new Date().toISOString().slice(0, 10);
  const choose = (s: Scenario) => {
    const car = s.mode === "auto" || s.mode === "auto_soste";
    const km = s.km ?? 0;
    // For the car, fuel comes from the family's budget rule (km); tolls, vignettes and nights on the way are the "transport" part.
    const transport = car ? s.lines.filter((l) => !l.label.startsWith("Fuel")).reduce((x, l) => x + l.amount, 0) : s.cost;
    const auto = t.bookings.filter((b) => !b.id.startsWith("tr-"));
    const rows: Booking[] = car
      ? [
        ...s.lines.filter((l) => /Vignette|toll/i.test(l.label) && !/Motorway/.test(l.label)).map((l): Booking => ({
          id: `tr-${uid()}`, kind: "auto", title: l.label, status: "da_prenotare", seenPrice: Math.round(l.amount),
        })),
        // One lodging per night on the way: at each planned stop, otherwise a generic line.
        ...(s.mode !== "auto_soste" ? [] : t.stops.length
          ? [...t.stops, ...(t.returnDirect ? [] : [...t.stops].reverse())].map((p, i): Booking => ({
            id: `tr-${uid()}`, kind: "alloggio", title: `Night in ${p.name} (${i < t.stops.length ? "outbound" : "return"})`, status: "da_prenotare", seenPrice: c.rules.lodgingPerNight,
          }))
          : s.lines.filter((l) => /night/.test(l.label)).map((l): Booking => ({ id: `tr-${uid()}`, kind: "alloggio", title: l.label, status: "da_prenotare", seenPrice: Math.round(l.amount) }))),
      ]
      : [{
        id: `tr-${uid()}`, kind: s.mode === "aereo" ? "volo" : "treno", status: "da_prenotare", seenPrice: s.cost,
        title: { aereo: "Flights, return", treno: "Train, return", notte: "Night train, return" }[s.mode as "aereo" | "treno" | "notte"],
        bookFrom: bookingWindow(s.mode, t.from, today)?.opens,
      }];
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
                <div><div className="text-lg font-extrabold leading-tight">{s.mode === "notte" ? "Overnight" : hours(s.hours)}</div><div className="text-[11px] text-muted">{s.mode === "auto_soste" ? "driving, one way" : s.mode === "notte" ? "sleep on board" : "door to door"}</div></div>
                <div><div className="text-lg font-extrabold leading-tight">~{euro(s.cost)}</div><div className="text-[11px] text-muted">return</div></div>
              </div>
              {s.extraDays > 0 && <div className="mt-1 text-xs text-[#8a6500]">+{s.extraDays} day{s.extraDays > 1 ? "s" : ""} on the road</div>}
              <ul className="mt-2 space-y-0.5 text-xs text-muted">
                {s.lines.map((l) => <li key={l.label} className="flex justify-between gap-2"><span>{l.label}</span><span>{euro(l.amount)}</span></li>)}
              </ul>
              {s.notes.map((n) => <p key={n} className="mt-1 text-xs">{n}</p>)}
              <SaleWindow mode={s.mode} departure={t.from} today={today} />
              {s.mode === "auto_soste" && (
                <div className="mt-2 space-y-1 text-xs">
                  <label className="flex items-center gap-1"><input type="checkbox" checked={!!t.returnDirect} onChange={(e) => c.update({ returnDirect: e.target.checked })} /> Stops on the way out, straight home</label>
                  {c.agentOn && <button disabled={!!c.agentBusy} onClick={async () => { const r = await c.runAgent("stops"); setStopsMsg(r.ok ? null : r.error === "paywall" ? "Stopover suggestions are part of the Year Pass or Single trip." : r.message ?? "The agent did not answer."); }} className="font-semibold text-blue2 underline disabled:opacity-50">{c.agentBusy === "stops" ? "Looking for stopovers…" : t.stops.length ? "Suggest more stopovers" : "Suggest stopovers with the agent"}</button>}
                  {stopsMsg && <p className="text-hol">{stopsMsg}</p>}
                </div>
              )}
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

function SaleWindow({ mode, departure, today }: { mode: TransportMode; departure: string; today: string }) {
  const w = bookingWindow(mode, departure, today);
  if (!w || departure < today) return null;
  return (
    <p className={clsx("mt-1 rounded px-1.5 py-0.5 text-xs", w.open ? "bg-green-soft text-[#1d5e4a]" : "bg-[#fff4d6] text-[#8a6500]")} title={w.note}>
      {w.open ? "Tickets on sale now" : `Tickets on sale from ~${fmtDate(w.opens)}`}
    </p>
  );
}
