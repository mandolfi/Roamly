"use client";
import clsx from "clsx";
import Link from "next/link";
import { useState } from "react";
import { Button, Card, inputCls, Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/core";
import { nextStep, planSteps, type PlanPrefs } from "@/domain/trips/plan";
import { AgentError, type TripCtx } from "./trip-view";

const STEP = { transport: msg("How to get there"), route: msg("Stops and days"), sights: msg("What to see"), events: msg("Events on your dates"), lodging: msg("Places to sleep") } as const;
const PACE = { calm: msg("Relaxed"), normal: msg("Normal"), full: msg("Packed") } as const;
const MODE = { any: msg("No preference"), aereo: msg("Plane"), treno: msg("Train"), notte: msg("Night train"), auto: msg("Car"), auto_soste: msg("Car with stops") } as const;
const KIND = { any: msg("No preference"), hotel: msg("Hotel"), appartamento: msg("Apartment"), insolito: msg("Something unusual"), campeggio: msg("Campsite") } as const;

export function PlannerTab({ c }: { c: TripCtx }) {
  const { t: tr, f } = useT();
  const t = c.trip;
  const [prefs, setPrefs] = useState<PlanPrefs>(t.plan?.prefs ?? { pace: "normal", mode: t.transportMode ?? "any", lodging: "any", mustSee: "" });
  const [asking, setAsking] = useState(!t.plan);
  const next = nextStep(t);
  const { running, result } = c.planner;

  const select = <K extends "pace" | "mode" | "lodging">(k: K, label: string, options: Record<string, string>) => (
    <label className="text-xs text-muted">{label}
      <select className={inputCls} value={prefs[k]} onChange={(e) => setPrefs({ ...prefs, [k]: e.target.value })}>
        {Object.entries(options).map(([v, l]) => <option key={v} value={v}>{tr(l)}</option>)}
      </select>
    </label>
  );

  if (!t.destination) return <Card className="p-4 text-[13px] text-muted">{tr("Choose the destination first.")}</Card>;
  return (
    <div className="space-y-4">
      {!c.agentOn && <Notice>{tr("The agent is not active on this installation yet.")}</Notice>}
      {asking ? (
        <Card className="space-y-2 p-4">
          <h3 className="text-sm font-bold">{tr("A few questions before the agent plans the trip")}</h3>
          <div className="grid gap-2 sm:grid-cols-3">
            {select("pace", tr("Pace"), PACE)}
            {select("mode", tr("How you want to travel"), MODE)}
            {select("lodging", tr("Where you like to sleep"), KIND)}
          </div>
          <label className="block text-xs text-muted">{tr("Anything you must see?")}
            <input className={inputCls} maxLength={300} value={prefs.mustSee} onChange={(e) => setPrefs({ ...prefs, mustSee: e.target.value })} />
          </label>
          <Button variant="primary" disabled={!c.agentOn || running} onClick={() => void c.planner.start(prefs, () => setAsking(false))}>{tr("Plan my trip")}</Button>
          <p className="text-xs text-muted">{tr("It never changes what you have already filled in or booked.")}</p>
        </Card>
      ) : (
        <Card className="p-4 text-[13px]">
          <ol className="space-y-1">
            {planSteps(t).map((s) => {
              const done = t.plan?.done.includes(s);
              const active = running && s === next;
              const base = t.bases.find((b) => `lodging:${b.id}` === s);
              return (
                <li key={s} className={clsx("flex gap-2", !done && !active && "text-muted")}>
                  <span aria-hidden>{done ? "✅" : active ? "⏳" : "○"}</span>
                  <span className={clsx(active && "font-bold")}>{tr(STEP[s.split(":")[0] as keyof typeof STEP])}{base && t.bases.length > 1 ? ` · ${base.place.name}` : ""}</span>
                </li>
              );
            })}
          </ol>
          <div className="mt-3 flex flex-wrap gap-2">
            {next && !running && <Button variant="primary" disabled={!c.agentOn} onClick={() => c.planner.resume()}>{result && !result.ok ? tr("Try this step again") : tr("Continue")}</Button>}
            {!running && <Button onClick={() => setAsking(true)}>{tr("Change the answers")}</Button>}
            {running && <span className="text-xs text-muted">{tr("Each step is saved. You can leave and come back.")}</span>}
          </div>
          {!next && <p className="mt-2 font-bold text-[#1d5e4a]">{tr("The plan is ready.")} <Link className="ml-2 text-blue2 underline" href={`/trips/${t.id}/review`}>{tr("Review and accept")}</Link></p>}
        </Card>
      )}
      <AgentError r={result} />
      {!!t.events?.length && (
        <Card className="p-4 text-[13px]">
          <h3 className="mb-1 text-sm font-bold">{tr("Events on your dates")}</h3>
          <ul className="space-y-1">
            {t.events.map((e) => (
              <li key={e.id} className="flex flex-wrap items-baseline gap-2">
                <b>{f.date(e.date)}</b><a className="text-blue2 underline" href={e.url} target="_blank" rel="noreferrer">{e.name}</a>
                <span className="text-muted">{e.note}</span>
                <button className="ml-auto text-xs text-muted hover:text-hol" onClick={() => c.update({ events: t.events!.filter((x) => x.id !== e.id) })}>{tr("Remove")}</button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
