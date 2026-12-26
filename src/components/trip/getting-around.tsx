"use client";
import clsx from "clsx";
import { Button, Card, inputCls } from "@/components/ui";
import { useT } from "@/i18n/client";
import { cityName } from "@/domain/trips/lodging";
import { LOCAL_ID, legs, localEstimate, needsLocal, rentalCost, rentalDays, travelTimes, type Local } from "@/domain/trips/travel";
import { transportScenarios } from "@/domain/trips/transport";
import type { Booking } from "@/domain/trips/types";
import { uid } from "./fields";
import type { TripCtx } from "./trip-view";

/** The first and last day are half days: the family says when they arrive and leave. */
export function TravelTimes({ c }: { c: TripCtx }) {
  const { t: tr, f } = useT();
  const t = c.trip;
  if (!t.transportMode || !c.home || !t.destination) return null;
  const hours = transportScenarios({ home: c.home, dest: t.destination, homeCountry: c.homeCountry, destCountry: t.destination.country, from: t.from, to: t.to, party: c.party, rules: c.rules, agent: t.travel, stops: t.stops })
    .find((s) => s.mode === t.transportMode)?.hours;
  const times = travelTimes(t, hours);
  return (
    <Card className="p-4 text-[13px]">
      <h3 className="mb-2 text-sm font-bold">{tr("Arrival and departure")}</h3>
      <div className="flex flex-wrap gap-4">
        <label className="text-xs">{tr("We arrive on {date} around", { date: f.weekdayDay(t.from) })}
          <input type="time" className={inputCls} value={times.arrive} onChange={(e) => c.update({ arriveAt: e.target.value })} />
        </label>
        <label className="text-xs">{tr("We leave on {date} around", { date: f.weekdayDay(t.to) })}
          <input type="time" className={inputCls} value={times.leave} onChange={(e) => c.update({ leaveAt: e.target.value })} />
        </label>
      </div>
      <p className="mt-1 text-xs text-muted">{tr("The agent plans little on these two days.")}</p>
      {(hours ?? 0) > 12 && <p className="mt-1 text-xs text-[#8a6500]">{tr("This journey takes more than half a day: think about leaving the day before.")}</p>}
    </Card>
  );
}

/** A tour needs a way between its places: rental car or train, side by side. */
export function GettingAround({ c }: { c: TripCtx }) {
  const { t: tr, f } = useT();
  const t = c.trip;
  if (!needsLocal(t)) return null;
  const moves = legs(t.bases);
  const fuelPerKm = (c.rules.litersPer100 / 100) * c.rules.fuelPrice;
  const days = rentalDays(moves, t.from, t.to);
  const sum = (mode: Local) => moves.map((l) => localEstimate(mode, l, c.party, fuelPerKm))
    .reduce((a, x) => ({ km: a.km + x.km, hours: a.hours + x.hours, cost: a.cost + x.cost }), { km: 0, hours: 0, cost: 0 });
  const name = (i: number) => cityName(moves[i].from.place.name);
  const first = name(0);
  const last = cityName(moves.at(-1)!.to.place.name);

  const choose = (mode: Local) => {
    const kept = t.bookings.filter((b) => !b.id.startsWith(LOCAL_ID) || b.status === "prenotato");
    const rows: Booking[] = mode === "noleggio"
      ? [{
          id: `${LOCAL_ID}${uid()}`, kind: "auto", status: "da_prenotare", on: t.from, until: t.to,
          title: tr("Rental car: {from} → {to}", { from: first, to: last }), seenPrice: rentalCost(days) + sum(mode).cost,
          note: tr("Child seats for the little ones; giving the car back in another city usually costs extra."),
          url: `https://www.kayak.com/cars/${encodeURIComponent(first)}${first === last ? "" : `/${encodeURIComponent(last)}`}/${t.from}/${t.to}`,
        }]
      : moves.map((l) => {
          const from = cityName(l.from.place.name), to = cityName(l.to.place.name);
          return {
            id: `${LOCAL_ID}${uid()}`, kind: "treno" as const, status: "da_prenotare" as const, on: l.date,
            title: tr("Train {from} → {to}", { from, to }), seenPrice: localEstimate(mode, l, c.party, fuelPerKm).cost,
            url: `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", origin: from, destination: to, travelmode: "transit" })}`,
          };
        });
    c.update({ localTransport: mode, bookings: [...kept, ...rows.filter((r) => !kept.some((k) => k.title === r.title))] });
  };

  const options: Array<{ mode: Local; label: string; cost: number; detail: string }> = [
    { mode: "noleggio", label: tr("🚗 Rental car"), cost: rentalCost(days) + sum("noleggio").cost, detail: tr("{n} days of rental and fuel", { n: days }) },
    { mode: "treno", label: tr("🚆 Train between the cities"), cost: sum("treno").cost, detail: tr("Journeys: {n}", { n: moves.length }) },
  ];
  return (
    <Card className="p-4 text-[13px]">
      <h3 className="mb-1 text-sm font-bold">{tr("Getting around")}</h3>
      <p className="text-xs text-muted">{[first, ...moves.map((l) => cityName(l.to.place.name))].join(" → ")} · {tr("estimates, whole family")}</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <div key={o.mode} className={clsx("rounded-md border p-3", t.localTransport === o.mode ? "border-green bg-[#f2faf6]" : "border-line")}>
            <b>{o.label}</b>
            <div className="text-lg font-extrabold">~{f.euro(o.cost)}</div>
            <div className="text-xs text-muted">{o.detail} · ~{Math.round(sum(o.mode).hours)} h</div>
            <div className="mt-2">{t.localTransport === o.mode ? <span className="text-xs font-semibold text-[#1d5e4a]">✓ {tr("Our choice: budget and bookings updated")}</span> : <Button onClick={() => choose(o.mode)}>{tr("Choose")}</Button>}</div>
          </div>
        ))}
      </div>
    </Card>
  );
}
