"use client";
import clsx from "clsx";
import { useState } from "react";
import { Button, Card } from "@/components/ui";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/core";
import type { Booking } from "@/domain/trips/types";
import { bookingWindow, transportLinks, transportScenarios, type Scenario, type TransportMode } from "@/domain/trips/transport";
import { uid } from "./fields";
import type { TripCtx } from "./trip-view";

const LABEL: Record<TransportMode, string> = { aereo: msg("✈️ Plane"), treno: msg("🚆 Train"), notte: msg("🌙 Night train"), auto: msg("🚗 Car"), auto_soste: msg("🚗 Car with stops") };
const hours = (h: number) => `${Math.floor(h)} h${h % 1 ? ` ${String(Math.round((h % 1) * 60)).padStart(2, "0")}` : ""}`;

/** Plane, train and car side by side: door-to-door time and cost for the family; choosing one sets budget and bookings. */
export function HowWeGetThere({ c }: { c: TripCtx }) {
  const { t: tr, f } = useT();
  const [stopsMsg, setStopsMsg] = useState<string | null>(null);
  const t = c.trip;
  if (!c.home || !t.destination) {
    return (
      <Card className="p-4 text-[13px]">
        <h3 className="mb-1 text-sm font-bold">{tr("How we get there")}</h3>
        <p className="text-muted">{!t.destination ? tr("Choose the destination first.") : tr("Add your home town in the family settings to compare plane, train and car.")}</p>
      </Card>
    );
  }
  const scenarios = transportScenarios({
    home: c.home, dest: t.destination, homeCountry: c.homeCountry, destCountry: t.destination.country,
    from: t.from, to: t.to, party: c.party, rules: c.rules, agent: t.travel, stops: t.stops, returnDirect: t.returnDirect,
  }, tr).filter((s) => s.sensible || s.mode === t.transportMode);
  const cheapest = Math.min(...scenarios.map((s) => s.cost));
  const fastest = Math.min(...scenarios.map((s) => s.hours));

  const today = new Date().toISOString().slice(0, 10);
  const choose = (s: Scenario) => {
    const car = s.mode === "auto" || s.mode === "auto_soste";
    const km = s.km ?? 0;
    // For the car, fuel comes from the family's budget rule (km); tolls, vignettes and nights on the way are the "transport" part.
    const transport = car ? s.lines.filter((l) => l.kind !== "fuel").reduce((x, l) => x + l.amount, 0) : s.cost;
    const auto = t.bookings.filter((b) => !b.id.startsWith("tr-"));
    const rows: Booking[] = car
      ? [
        ...s.lines.filter((l) => l.kind === "vignette").map((l): Booking => ({
          id: `tr-${uid()}`, kind: "auto", title: l.label, status: "da_prenotare", seenPrice: Math.round(l.amount),
        })),
        // One lodging per night on the way: at each planned stop, otherwise a generic line.
        ...(s.mode !== "auto_soste" ? [] : t.stops.length
          ? [...t.stops, ...(t.returnDirect ? [] : [...t.stops].reverse())].map((p, i): Booking => ({
            id: `tr-${uid()}`, kind: "alloggio", title: i < t.stops.length ? tr("Night in {place} (outbound)", { place: p.name }) : tr("Night in {place} (return)", { place: p.name }), status: "da_prenotare", seenPrice: c.rules.lodgingPerNight,
          }))
          : s.lines.filter((l) => l.kind === "nights").map((l): Booking => ({ id: `tr-${uid()}`, kind: "alloggio", title: l.label, status: "da_prenotare", seenPrice: Math.round(l.amount) }))),
      ]
      : [{
        id: `tr-${uid()}`, kind: s.mode === "aereo" ? "volo" : "treno", status: "da_prenotare", seenPrice: s.cost,
        title: s.mode === "aereo" ? tr("Flights, return") : s.mode === "notte" ? tr("Night train, return") : tr("Train, return"),
        bookFrom: bookingWindow(s.mode, t.from, today)?.opens,
      }];
    c.update({ transportMode: s.mode, budget: { ...t.budget, useCar: car, km, transport: Math.round(transport) }, bookings: [...auto, ...rows] });
  };

  return (
    <Card className="p-4">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold">{tr("How we get there")}</h3>
        <span className="text-xs text-muted">{c.home.name} → {t.destination.name} · {tr("estimates, return trip, whole family")}</span>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {scenarios.map((s) => {
          const on = t.transportMode === s.mode;
          const links = transportLinks(s.mode, { from: c.home!.name, to: t.destination!.name, out: t.from, back: t.to, party: c.party });
          return (
            <div key={s.mode} className={clsx("flex flex-col rounded-md border p-3 text-[13px]", on ? "border-green bg-[#f2faf6]" : "border-line bg-white")}>
              <div className="flex items-center justify-between gap-1">
                <b>{tr(LABEL[s.mode])}</b>
                <span className="flex gap-1">
                  {s.cost === cheapest && <span className="rounded bg-green-soft px-1.5 text-[11px] font-semibold text-[#1d5e4a]">{tr("cheapest")}</span>}
                  {s.hours === fastest && <span className="rounded bg-[#e3f0f7] px-1.5 text-[11px] font-semibold text-blue">{tr("fastest")}</span>}
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-3">
                <div><div className="text-lg font-extrabold leading-tight">{s.mode === "notte" ? tr("Overnight") : hours(s.hours)}</div><div className="text-[11px] text-muted">{s.mode === "auto_soste" ? tr("driving, one way") : s.mode === "notte" ? tr("sleep on board") : tr("door to door")}</div></div>
                <div><div className="text-lg font-extrabold leading-tight">~{f.euro(s.cost)}</div><div className="text-[11px] text-muted">{tr("return")}</div></div>
              </div>
              {s.extraDays > 0 && <div className="mt-1 text-xs text-[#8a6500]">{s.extraDays === 1 ? tr("+1 day on the road") : tr("+{n} days on the road", { n: s.extraDays })}</div>}
              <ul className="mt-2 space-y-0.5 text-xs text-muted">
                {s.lines.map((l) => <li key={l.label} className="flex justify-between gap-2"><span>{l.label}</span><span>{f.euro(l.amount)}</span></li>)}
              </ul>
              {s.notes.map((n) => <p key={n} className="mt-1 text-xs">{n}</p>)}
              <SaleWindow mode={s.mode} departure={t.from} today={today} />
              {s.mode === "auto_soste" && (
                <div className="mt-2 space-y-1 text-xs">
                  <label className="flex items-center gap-1"><input type="checkbox" checked={!!t.returnDirect} onChange={(e) => c.update({ returnDirect: e.target.checked })} /> {tr("Stops on the way out, straight home")}</label>
                  {c.agentOn && <button disabled={!!c.agentBusy} onClick={async () => { const r = await c.runAgent("stops"); setStopsMsg(r.ok ? null : r.error === "paywall" ? tr("Stopover suggestions are part of the Year Pass or Single trip.") : r.message ?? tr("The agent did not answer.")); }} className="font-semibold text-blue2 underline disabled:opacity-50">{c.agentBusy === "stops" ? tr("Looking for stopovers…") : t.stops.length ? tr("Suggest more stopovers") : tr("Suggest stopovers with the agent")}</button>}
                  {stopsMsg && <p className="text-hol">{stopsMsg}</p>}
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-x-2 text-xs">
                {links.map((l) => <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="text-blue2 underline">{l.label} ↗</a>)}
              </div>
              <div className="mt-auto pt-2">
                {on ? <span className="text-xs font-semibold text-[#1d5e4a]">✓ {tr("Our choice: budget and bookings updated")}</span> : <Button className="w-full" onClick={() => choose(s)}>{tr("Choose")}</Button>}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function SaleWindow({ mode, departure, today }: { mode: TransportMode; departure: string; today: string }) {
  const { t, f } = useT();
  const w = bookingWindow(mode, departure, today);
  if (!w || departure < today) return null;
  return (
    <p className={clsx("mt-1 rounded px-1.5 py-0.5 text-xs", w.open ? "bg-green-soft text-[#1d5e4a]" : "bg-[#fff4d6] text-[#8a6500]")} title={t(w.note)}>
      {w.open ? t("Tickets on sale now") : t("Tickets on sale from ~{date}", { date: f.date(w.opens) })}
    </p>
  );
}
