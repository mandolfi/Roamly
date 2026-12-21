"use client";
import clsx from "clsx";
import { useState } from "react";
import { Button, Card, euro, Notice } from "@/components/ui";
import { eachDay } from "@/domain/calendar/dates";
import { roadKmEstimate } from "@/domain/geo";
import type { TripDay } from "@/domain/trips/types";
import { fmtDay } from "@/lib/format";
import type { AgentResult } from "@/app/viaggi/actions";
import { AddPlace } from "./add-place";
import { NumIn, TextIn } from "./fields";
import { AgentError, type TripCtx } from "./trip-view";

const COSTS: Array<[keyof TripDay["costs"], string]> = [["fuel", "Carburante"], ["tolls", "Pedaggi"], ["parking", "Parcheggio"], ["food", "Pasti"], ["activities", "Attività"], ["other", "Altro"]];
const KMH = 85;

export function RouteTab({ c }: { c: TripCtx }) {
  const t = c.trip;
  const [ar, setAr] = useState<AgentResult | null>(null);
  const chain = [...(c.home ? [{ name: c.home.name, lat: c.home.lat, lng: c.home.lng }] : []), ...t.stops, ...(t.destination ? [t.destination] : [])];
  const legs = chain.slice(1).map((p, i) => ({ from: chain[i], to: p, km: roadKmEstimate(chain[i], p) }));
  const move = (i: number, d: number) => {
    const s = [...t.stops];
    const j = i + d;
    if (j < 0 || j >= s.length) return;
    [s[i], s[j]] = [s[j], s[i]];
    c.update({ stops: s });
  };

  const setDay = (i: number, patch: Partial<TripDay>) => c.update({ days: t.days.map((d, k) => (k === i ? { ...d, ...patch } : d)) });
  const makeDays = () => {
    const have = new Map(t.days.map((d) => [d.date, d]));
    c.update({ days: eachDay(t.from, t.to).map((date) => have.get(date) ?? { date, stops: [], costs: {} }) });
  };
  const dayTotal = (d: TripDay) => Object.values(d.costs).reduce<number>((s, x) => s + (x ?? 0), 0);

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold">Percorso</h3>
          {t.destination && c.agentOn && (
            <Button disabled={!!c.agentBusy} onClick={async () => setAr(await c.runAgent("stops"))}>{c.agentBusy === "stops" ? "Cerco tappe…" : "Suggerisci 2–3 tappe"}</Button>
          )}
        </div>
        <ol className="space-y-1 text-[13px]">
          {c.home && <li className="text-muted">Casa · {c.home.name}</li>}
          {t.stops.map((s, i) => (
            <li key={`${s.name}-${i}`} onMouseEnter={() => c.select(`stop-${i}`)} className={clsx("flex items-center gap-2 rounded px-1", c.selected === `stop-${i}` && "bg-[#e3f0f7]")}>
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue text-[11px] font-bold text-white">{i + 1}</span>
              <b>{s.name}</b>
              <span className="ml-auto flex gap-1">
                <Button variant="ghost" onClick={() => move(i, -1)} aria-label="Su">↑</Button>
                <Button variant="ghost" onClick={() => move(i, 1)} aria-label="Giù">↓</Button>
                <Button variant="ghost" onClick={() => c.update({ stops: t.stops.filter((_, k) => k !== i) })}>Togli</Button>
              </span>
            </li>
          ))}
          {t.destination && <li><span className="text-hol">★</span> <b>{t.destination.name}</b> <span className="text-muted">(meta)</span></li>}
        </ol>
        <div className="mt-3"><AddPlace placeholder="Aggiungi una tappa, es. Heidelberg" onAdd={(p) => c.update({ stops: [...t.stops, p] })} /></div>
        <AgentError r={ar} />
        {!t.destination && (
          <div className="mt-3">
            <p className="mb-1 text-xs text-muted">Il viaggio non ha ancora una meta sulla mappa:</p>
            <AddPlace placeholder="Meta, es. Amsterdam" onAdd={(p) => c.update({ destination: p })} />
          </div>
        )}
        {legs.length > 0 && (
          <table className="mt-3 w-full text-[13px]">
            <thead className="text-left text-xs text-muted"><tr><th className="font-semibold">Tratta</th><th className="font-semibold">Km (stima)</th><th className="font-semibold">Guida</th></tr></thead>
            <tbody>
              {legs.map((l, i) => {
                const h = l.km / KMH;
                return (
                  <tr key={i} className="border-t border-line">
                    <td className="py-1">{l.from.name} → {l.to.name}</td>
                    <td className="tabular-nums">{l.km}</td>
                    <td className={clsx("tabular-nums", h > 6 && "font-bold text-hol")}>~{h.toFixed(1)} h{h > 6 ? " · tanta guida con i bambini" : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </Card>

      <Card className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-bold">Giorno per giorno</h3>
          <Button onClick={makeDays}>{t.days.length ? "Allinea alle date" : "Crea le giornate"}</Button>
        </div>
        {t.days.length === 0 && <p className="text-[13px] text-muted">Una riga per giorno, come nel tuo Trip planner: partenza, tappe, arrivo, km, ore di guida e costi.</p>}
        <div className="space-y-2">
          {t.days.map((d, i) => (
            <details key={d.date} className="rounded-md border border-line" open={i === 0 && t.days.length < 4}>
              <summary className="flex cursor-pointer items-center gap-3 px-3 py-2 text-[13px]">
                <b className="w-20">{fmtDay(d.date)}</b>
                <span className="flex-1 truncate text-muted">{[d.start, ...d.stops, d.end].filter(Boolean).join(" → ") || "—"}</span>
                {d.driveHours != null && d.driveHours > 6 && <span className="text-xs font-bold text-hol">{d.driveHours} h guida</span>}
                <span className="tabular-nums">{euro(dayTotal(d))}</span>
              </summary>
              <div className="grid gap-2 border-t border-line p-3 text-[13px] sm:grid-cols-3">
                <label>Partenza<TextIn value={d.start} onCommit={(v) => setDay(i, { start: v || undefined })} /></label>
                <label>Tappe (separate da virgola)<TextIn value={d.stops.join(", ")} onCommit={(v) => setDay(i, { stops: v.split(",").map((x) => x.trim()).filter(Boolean) })} /></label>
                <label>Arrivo / dove si dorme<TextIn value={d.end} onCommit={(v) => setDay(i, { end: v || undefined })} /></label>
                <label>Km<NumIn value={d.km} onCommit={(v) => setDay(i, { km: v, driveHours: v != null && d.driveHours == null ? Math.round((v / KMH) * 10) / 10 : d.driveHours })} /></label>
                <label>Ore di guida<NumIn value={d.driveHours} onCommit={(v) => setDay(i, { driveHours: v })} /></label>
                <label>Nota<TextIn value={d.note} onCommit={(v) => setDay(i, { note: v || undefined })} /></label>
                {COSTS.map(([k, label]) => (
                  <label key={k}>{label} €<NumIn value={d.costs[k]} onCommit={(v) => setDay(i, { costs: { ...d.costs, [k]: v } })} /></label>
                ))}
                {d.driveHours != null && d.driveHours > 6 && <div className="sm:col-span-3"><Notice>Più di 6 ore di guida in un giorno: valuta una tappa in più.</Notice></div>}
              </div>
            </details>
          ))}
        </div>
      </Card>
    </div>
  );
}
