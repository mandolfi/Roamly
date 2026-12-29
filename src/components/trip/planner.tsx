"use client";
import clsx from "clsx";
import Link from "next/link";
import { useState } from "react";
import { Button, Card, inputCls, Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/core";
import { nextStep, planSteps, type PlanPrefs } from "@/domain/trips/plan";
import { AgentError, type TabId, type TripCtx } from "./trip-view";

const STEP = { transport: msg("How to get there"), route: msg("Stops and days"), sights: msg("What to see"), events: msg("Events on your dates"), lodging: msg("Places to sleep") } as const;
/** The tab that shows what each step produced. */
const STEP_TAB: Record<keyof typeof STEP, TabId> = { transport: "transport", route: "route", sights: "places", events: "places", lodging: "lodging" };
const PACE = { calm: msg("Relaxed"), normal: msg("Normal"), full: msg("Packed") } as const;
const MODE = { any: msg("No preference"), aereo: msg("Plane"), treno: msg("Train"), notte: msg("Night train"), auto: msg("Car"), auto_soste: msg("Car with stops") } as const;
const KIND = { any: msg("No preference"), hotel: msg("Hotel"), appartamento: msg("Apartment"), insolito: msg("Something unusual"), campeggio: msg("Campsite") } as const;

/** The agent that drives the whole plan. It sits above the tabs, which show what it filled in. */
export function PlanBar({ c, open, goTo }: { c: TripCtx; open: boolean; goTo: (tab: TabId) => void }) {
  const { t: tr } = useT();
  const t = c.trip;
  const [prefs, setPrefs] = useState<PlanPrefs>(t.plan?.prefs ?? { pace: "normal", mode: t.transportMode ?? "any", lodging: "any", mustSee: "" });
  const [asking, setAsking] = useState(open && !t.plan);
  const next = nextStep(t);
  const { running, result } = c.planner;

  const select = <K extends "pace" | "mode" | "lodging">(k: K, label: string, options: Record<string, string>) => (
    <label className="text-xs text-muted">{label}
      <select className={inputCls} value={prefs[k]} onChange={(e) => setPrefs({ ...prefs, [k]: e.target.value })}>
        {Object.entries(options).map(([v, l]) => <option key={v} value={v}>{tr(l)}</option>)}
      </select>
    </label>
  );

  if (!t.destination) return <Card className="p-3 text-[13px] text-muted">{tr("Choose the destination first.")}</Card>;
  return (
    <div className="space-y-2">
      <Card className="border-blue2 p-3 text-[13px]">
        {asking ? (
          <div className="space-y-2">
            <h3 className="text-sm font-bold">{tr("A few questions before the agent plans the trip")}</h3>
            <div className="grid gap-2 sm:grid-cols-3">
              {select("pace", tr("Pace"), PACE)}
              {select("mode", tr("How you want to travel"), MODE)}
              {select("lodging", tr("Where you like to sleep"), KIND)}
            </div>
            <label className="block text-xs text-muted">{tr("Anything you must see?")}
              <input className={inputCls} maxLength={300} value={prefs.mustSee} onChange={(e) => setPrefs({ ...prefs, mustSee: e.target.value })} />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" disabled={!c.agentOn || running} onClick={() => void c.planner.start(prefs, () => setAsking(false))}>{tr("Plan my trip")}</Button>
              <Button onClick={() => setAsking(false)}>{tr("Cancel")}</Button>
              <p className="text-xs text-muted">{t.days.length ? tr("It writes again the days you have not edited. Bookings already made stay.") : tr("It never changes what you have already filled in or booked.")}</p>
            </div>
          </div>
        ) : !t.plan ? (
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" disabled={!c.agentOn} onClick={() => setAsking(true)}>✨ {tr("Plan with the agent")}</Button>
            <span className="text-muted">{tr("It fills the tabs below one step at a time: how to get there, days, sights, lodging.")}</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <ol className="flex flex-wrap gap-x-4 gap-y-1">
              {planSteps(t).map((s) => {
                const done = t.plan?.done.includes(s);
                const active = running && s === next;
                const key = s.split(":")[0] as keyof typeof STEP;
                const base = t.bases.find((b) => `lodging:${b.id}` === s);
                return (
                  <li key={s}>
                    <button onClick={() => goTo(STEP_TAB[key])} className={clsx("hover:underline", !done && !active && "text-muted", active && "font-bold")}>
                      <span aria-hidden>{done ? "✅" : active ? "⏳" : "○"}</span> {tr(STEP[key])}{base && t.bases.length > 1 ? ` · ${base.place.name}` : ""}
                    </button>
                  </li>
                );
              })}
            </ol>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {next && !running && <Button variant="primary" disabled={!c.agentOn} onClick={() => c.planner.resume()}>{result && !result.ok ? tr("Try this step again") : tr("Continue")}</Button>}
              {!running && <Button onClick={() => setAsking(true)}>{tr("Change the answers")}</Button>}
              {running && <span className="text-xs text-muted">{tr("Each step is saved. You can leave and come back.")}</span>}
              {!next && <><span className="font-bold text-[#1d5e4a]">{tr("The plan is ready.")}</span><Link className="text-blue2 underline" href={`/trips/${t.id}/review`}>{tr("Review and accept")}</Link></>}
            </div>
          </div>
        )}
      </Card>
      {!c.agentOn && <Notice>{tr("The agent buttons are off. See how you use the AI in Account.")}</Notice>}
      <AgentError r={result} />
    </div>
  );
}
