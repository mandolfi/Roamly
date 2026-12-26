"use client";
import clsx from "clsx";
import { useState } from "react";
import { Button, Card, Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/core";
import { eachDay } from "@/domain/calendar/dates";
import { roadKmEstimate } from "@/domain/geo";
import { byCar, hasRoadRoute, returnStopsOf } from "@/domain/trips/route";
import { scenariosFor } from "@/domain/trips/plan";
import type { TripPatch } from "@/domain/trips/schema";
import type { Place, Trip, TripDay } from "@/domain/trips/types";
import type { AgentResult } from "@/app/trips/actions";
import { redoDaysAction } from "@/app/trips/plan-actions";
import { AddPlace } from "./add-place";
import { transportPatch } from "@/domain/trips/choose-transport";
import { NumIn, TextIn } from "./fields";
import { AgentError, type TripCtx } from "./trip-view";

const COSTS: Array<[keyof TripDay["costs"], string]> = [["fuel", msg("Fuel")], ["tolls", msg("Tolls")], ["parking", msg("Parking")], ["food", msg("Meals")], ["activities", msg("Activities")], ["other", msg("Other")]];
const KMH = 85;

export function RouteTab({ c }: { c: TripCtx }) {
  const { t: tr, f } = useT();
  const t = c.trip;
  const [ar, setAr] = useState<AgentResult | null>(null);
  const road = hasRoadRoute(t);
  const back = returnStopsOf(t);
  const home = c.home ? { name: c.home.name, lat: c.home.lat, lng: c.home.lng } : null;
  const chain = [...(home ? [home] : []), ...t.stops, ...(t.destination ? [t.destination] : []), ...(home && t.destination ? [...back, home] : [])];
  const legs = chain.slice(1).map((p, i) => ({ from: chain[i], to: p, km: roadKmEstimate(chain[i], p) }));

  /** New stops change what the drive costs: budget and open checklist rows follow. */
  const setStops = (patch: Pick<TripPatch, "stops" | "returnStops" | "returnDirect">) => {
    const next = { ...t, ...patch } as Trip;
    if (!byCar(t.transportMode) || !c.home || !t.destination) return c.update(patch);
    const mode = next.stops.length || returnStopsOf(next).length ? "auto_soste" : "auto";
    const scenario = scenariosFor(next, { home: c.home, homeCountry: c.homeCountry, party: c.party, rules: c.rules }).find((x) => x.mode === mode);
    c.update(scenario ? { ...patch, ...transportPatch(next, scenario, { t: tr, rules: c.rules, home: c.home.name }) } : patch);
  };

  const list = (items: Place[], key: "out" | "back", save: (next: Place[]) => void) => items.map((s, i) => {
    const move = (d: number) => {
      const next = [...items];
      const j = i + d;
      if (j < 0 || j >= next.length) return;
      [next[i], next[j]] = [next[j], next[i]];
      save(next);
    };
    const id = key === "out" ? `stop-${i}` : `back-${i}`;
    return (
      <li key={`${s.name}-${i}`} onMouseEnter={() => c.select(id)} className={clsx("flex items-center gap-2 rounded px-1", c.selected === id && "bg-[#e3f0f7]")}>
        <span className={clsx("flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-white", key === "out" ? "bg-blue" : "bg-[#7a4fa0]")}>{i + 1}</span>
        <b>{s.name}</b>
        <span className="ml-auto flex gap-1">
          <Button variant="ghost" onClick={() => move(-1)} aria-label={tr("Up")}>↑</Button>
          <Button variant="ghost" onClick={() => move(1)} aria-label={tr("Down")}>↓</Button>
          <Button variant="ghost" onClick={() => save(items.filter((_, k) => k !== i))}>{tr("Remove")}</Button>
        </span>
      </li>
    );
  });

  const [redoing, setRedoing] = useState(false);
  const [redoError, setRedoError] = useState<string | null>(null);
  const setDay = (i: number, patch: Partial<TripDay>) => c.update({ days: t.days.map((d, k) => (k === i ? { ...d, ...patch, edited: true } : d)) });
  const makeDays = () => {
    const have = new Map(t.days.map((d) => [d.date, d]));
    c.update({ days: eachDay(t.from, t.to).map((date) => have.get(date) ?? { date, stops: [], costs: {} }) });
  };
  const dayTotal = (d: TripDay) => Object.values(d.costs).reduce<number>((s, x) => s + (x ?? 0), 0);

  return (
    <div className="space-y-4">
      {!t.destination && (
        <Card className="p-4">
          <p className="mb-1 text-xs text-muted">{tr("The trip has no destination on the map yet:")}</p>
          <AddPlace placeholder={tr("Destination, e.g. Amsterdam")} onAdd={(p) => c.update({ destination: p })} />
        </Card>
      )}
      {road && (
        <Card className="p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold">{tr("Route")}</h3>
            {t.destination && c.agentOn && (
              <Button disabled={!!c.agentBusy} onClick={async () => setAr(await c.runAgent("stops"))}>{c.agentBusy === "stops" ? tr("Looking for stopovers…") : tr("Suggest stopovers with the agent")}</Button>
            )}
          </div>
          <AgentError r={ar} />
          <h4 className="mb-1 mt-2 text-xs font-bold uppercase tracking-wide text-muted">{tr("Way out")}</h4>
          <ol className="space-y-1 text-[13px]">
            {c.home && <li className="text-muted">{tr("Home")} · {c.home.name}</li>}
            {list(t.stops, "out", (stops) => setStops({ stops }))}
            {t.destination && <li><span className="text-hol">★</span> <b>{t.destination.name}</b> <span className="text-muted">({tr("destination")})</span></li>}
          </ol>
          <div className="mt-2"><AddPlace placeholder={tr("Add a stop, e.g. Heidelberg")} onAdd={(p) => setStops({ stops: [...t.stops, p] })} /></div>

          <div className="mb-1 mt-4 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wide text-muted">{tr("Way back")}</h4>
            <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={!!t.returnDirect} onChange={(e) => setStops({ returnDirect: e.target.checked })} /> {tr("Drive straight home")}</label>
          </div>
          {!t.returnDirect && (
            <>
              <ol className="space-y-1 text-[13px]">
                {list(back, "back", (returnStops) => setStops({ returnStops }))}
                {c.home && <li className="text-muted">{tr("Home")} · {c.home.name}</li>}
              </ol>
              <div className="mt-2"><AddPlace placeholder={tr("Add a stop on the way back")} onAdd={(p) => setStops({ returnStops: [...back, p], returnDirect: false })} /></div>
            </>
          )}
          {legs.length > 0 && (
            <table className="mt-3 w-full text-[13px]">
              <thead className="text-left text-xs text-muted"><tr><th className="font-semibold">{tr("Leg")}</th><th className="font-semibold">{tr("Km (estimate)")}</th><th className="font-semibold">{tr("Driving")}</th></tr></thead>
              <tbody>
                {legs.map((l, i) => {
                  const h = l.km / KMH;
                  return (
                    <tr key={i} className="border-t border-line">
                      <td className="py-1">{l.from.name} → {l.to.name}</td>
                      <td className="tabular-nums">{l.km}</td>
                      <td className={clsx("tabular-nums", h > 6 && "font-bold text-hol")}>~{h.toFixed(1)} h{h > 6 ? ` · ${tr("a lot of driving with children")}` : ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      )}

      <Card className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-bold">{tr("Day by day")}</h3>
          <span className="flex flex-wrap gap-2">
            {c.agentOn && t.destination && t.days.length > 0 && (
              <Button disabled={redoing} onClick={async () => {
                if (!window.confirm(tr("The agent writes the days again. Days you edited and your costs stay."))) return;
                setRedoing(true);
                const r = await redoDaysAction(t.id);
                if (r.ok) c.replace(r.trip);
                else setRedoError(r.message ?? tr("The agent did not answer. Try again in a moment."));
                setRedoing(false);
              }}>{redoing ? tr("Searching… (up to a minute)") : tr("Redo the days")}</Button>
            )}
            <Button onClick={makeDays}>{t.days.length ? tr("Align with the dates") : tr("Create the days")}</Button>
          </span>
        </div>
        {redoError && <p className="mb-2 text-xs text-hol">{redoError}</p>}
        {t.days.length === 0 && <p className="text-[13px] text-muted">{tr("One row per day, like your trip planner: departure, stops, arrival, km, driving hours and costs.")}</p>}
        <div className="space-y-2">
          {t.days.map((d, i) => (
            <details key={d.date} className="rounded-md border border-line" open={i === 0 && t.days.length < 4}>
              <summary className="flex cursor-pointer items-center gap-3 px-3 py-2 text-[13px]">
                <b className="w-24">{f.weekdayDay(d.date)}</b>
                {(d.date === t.from || d.date === t.to) && <span className="rounded bg-[#fff4d6] px-1.5 text-[11px] font-semibold text-[#8a6500]">{d.date === t.from ? tr("arrival") : tr("departure")}</span>}
                <span className="min-w-0 flex-1 text-muted">{[d.start, ...d.stops, d.end].filter(Boolean).join(" → ") || "—"}</span>
                {d.driveHours != null && d.driveHours > 6 && <span className="text-xs font-bold text-hol">{tr("{h} h driving", { h: d.driveHours })}</span>}
                <span className="tabular-nums">{f.euro(dayTotal(d))}</span>
              </summary>
              <div className="grid gap-2 border-t border-line p-3 text-[13px] sm:grid-cols-3">
                <label>{tr("Departure")}<TextIn value={d.start} onCommit={(v) => setDay(i, { start: v || undefined })} /></label>
                <label>{tr("Stops (comma separated)")}<TextIn value={d.stops.join(", ")} onCommit={(v) => setDay(i, { stops: v.split(",").map((x) => x.trim()).filter(Boolean) })} /></label>
                <label>{tr("Arrival / where we sleep")}<TextIn value={d.end} onCommit={(v) => setDay(i, { end: v || undefined })} /></label>
                <label>Km<NumIn value={d.km} onCommit={(v) => setDay(i, { km: v, driveHours: v != null && d.driveHours == null ? Math.round((v / KMH) * 10) / 10 : d.driveHours })} /></label>
                <label>{tr("Driving hours")}<NumIn value={d.driveHours} onCommit={(v) => setDay(i, { driveHours: v })} /></label>
                <label>{tr("Note")}<TextIn value={d.note} onCommit={(v) => setDay(i, { note: v || undefined })} /></label>
                {COSTS.map(([k, label]) => (
                  <label key={k}>{tr(label)} €<NumIn value={d.costs[k]} onCommit={(v) => setDay(i, { costs: { ...d.costs, [k]: v } })} /></label>
                ))}
                {d.driveHours != null && d.driveHours > 6 && <div className="sm:col-span-3"><Notice>{tr("More than 6 hours of driving in a day: think about one more stop.")}</Notice></div>}
              </div>
            </details>
          ))}
        </div>
      </Card>
    </div>
  );
}
