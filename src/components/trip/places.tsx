"use client";
import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { Button, Card, inputCls } from "@/components/ui";
import { eachDay, isWeekend } from "@/domain/calendar/dates";
import type { PoiCategory } from "@/domain/trips/types";
import { useT } from "@/i18n/client";
import type { AgentResult } from "@/app/trips/actions";
import { moveActivity, placeWords, sameActivity, scheduled } from "@/domain/trips/day-plan";
import { isJourney } from "@/domain/trips/travel";
import { AddPlace } from "./add-place";
import { TextIn, uid } from "./fields";
import { POI_CAT } from "./meta";
import { AgentError, type TripCtx } from "./trip-view";

export function PlacesTab({ c }: { c: TripCtx }) {
  const { t: tr, f } = useT();
  const t = c.trip;
  const [cat, setCat] = useState<PoiCategory>("museo");
  const [ar, setAr] = useState<AgentResult | null>(null);
  const [target, setTarget] = useState<string>("");
  const days = eachDay(t.from, t.to);
  const places = [...(t.destination ? [{ id: "", name: t.destination.name }] : []), ...t.bases.filter((b) => b.place.name !== t.destination?.name).map((b) => ({ id: b.id, name: b.place.name }))];
  const near = t.bases.find((b) => b.id === target)?.place.name ?? t.destination?.name;
  const pois = scheduled(t);
  const ignore = placeWords(t);
  const dayName = (i: number) => `${tr("Day {n}", { n: i + 1 })} · ${f.weekdayDay(days[i])}${isWeekend(days[i]) ? ` · ${tr("weekend")}` : ""}${i === 0 ? ` · ${tr("arrival")}` : i === days.length - 1 ? ` · ${tr("departure")}` : ""}`;
  const refs = useRef<Record<string, HTMLLIElement | null>>({});

  useEffect(() => {
    if (c.selected?.startsWith("poi-")) refs.current[c.selected]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [c.selected]);

  const setPoi = (id: string, patch: Record<string, unknown>) => c.update({ pois: t.pois.map((p) => (p.id === id ? { ...p, ...patch } : p)) });

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold">{tr("What to see")}</h3>
          {c.agentOn && places.length > 0 && (
            <div className="flex items-center gap-2">
              {places.length > 1 && (
                <select className={`${inputCls} w-auto!`} value={target} onChange={(e) => setTarget(e.target.value)}>
                  {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              )}
              <Button disabled={!!c.agentBusy} onClick={async () => setAr(await c.runAgent("pois", target || undefined))}>
                {c.agentBusy?.startsWith("pois") ? tr("Searching… (up to a minute)") : tr("Suggest things to do")}
              </Button>
            </div>
          )}
        </div>
        <AgentError r={ar} />
        <div className="mt-3">
          <AddPlace placeholder={tr("Add a place, e.g. Science Museum")} near={near} onAdd={(p) => c.update({ pois: [...t.pois, { id: uid(), name: p.name, lat: p.lat, lng: p.lng, category: cat }] })}>
            <select className={`${inputCls} w-auto!`} value={cat} onChange={(e) => setCat(e.target.value as PoiCategory)}>
              {(Object.keys(POI_CAT) as PoiCategory[]).map((k) => <option key={k} value={k}>{tr(POI_CAT[k].label)}</option>)}
            </select>
          </AddPlace>
        </div>
      </Card>

      {(t.days.some((d) => d.stops.length) || pois.some((p) => p.day != null)) && (
        <Card className="overflow-hidden">
          <h3 className="border-b border-line px-4 py-2 text-sm font-bold">{tr("Your days")}</h3>
          <ul className="divide-y divide-line">
            {days.map((d, i) => {
              const stops = t.days.find((x) => x.date === d)?.stops ?? [];
              // Activities given a day by hand that the day-by-day text does not name yet.
              const extra = pois.filter((p) => p.day === i && !stops.some((s) => sameActivity(p.name, s, ignore))).map((p) => p.name);
              return (
                <li key={d} className="px-4 py-2 text-[13px]">
                  <b>{dayName(i)}</b>
                  <ul className="mt-1 space-y-1">
                    {[...stops, ...extra].map((s, n) => {
                      const p = pois.find((x) => sameActivity(x.name, s, ignore));
                      return (
                        <li key={`${s}-${n}`} ref={p ? (el) => { refs.current[`poi-${p.id}`] = el; } : undefined} onMouseEnter={() => p && c.select(`poi-${p.id}`)}
                          className={clsx("flex flex-wrap items-center gap-x-2 rounded px-1 sm:flex-nowrap", p && c.selected === `poi-${p.id}` && "bg-[#e3f0f7]")}>
                          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: p ? POI_CAT[p.category].color : "#c7d0d6" }} />
                          <span className="min-w-[70%] flex-1 sm:min-w-0">{p?.url ? <a className="underline decoration-line" href={p.url} target="_blank" rel="noreferrer">{s}</a> : s}</span>
                          {!isJourney(s) && (
                            <select aria-label={tr("Move “{name}”", { name: s })} className={`${inputCls} ml-4 w-32! shrink-0 py-0.5 text-xs sm:ml-0`} value={i} onChange={(e) => c.update(moveActivity(t, s, e.target.value === "" ? null : Number(e.target.value)))}>
                              {days.map((x, k) => <option key={k} value={k}>{f.weekdayDay(x)}</option>)}
                              <option value="">{tr("Take off the days")}</option>
                            </select>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {pois.some((p) => p.day == null) && <h3 className="text-sm font-bold">{tr("More ideas")}</h3>}
      {(Object.keys(POI_CAT) as PoiCategory[]).map((k) => {
        const list = pois.filter((p) => p.category === k && p.day == null);
        if (!list.length) return null;
        return (
          <Card key={k} className="overflow-hidden">
            <h4 className="flex items-center gap-2 border-b border-line px-4 py-2 text-[13px] font-bold">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: POI_CAT[k].color }} />{tr(POI_CAT[k].label)} <span className="font-normal text-muted">({list.length})</span>
            </h4>
            <ul className="divide-y divide-line">
              {list.map((p) => (
                <li key={p.id} ref={(el) => { refs.current[`poi-${p.id}`] = el; }} onMouseEnter={() => c.select(`poi-${p.id}`)}
                  className={clsx("grid gap-2 px-4 py-2 text-[13px] sm:grid-cols-[1fr_220px_auto]", c.selected === `poi-${p.id}` && "bg-[#e3f0f7]")}>
                  <div>
                    <div className="font-semibold">{p.url ? <a className="underline decoration-line" href={p.url} target="_blank" rel="noreferrer">{p.name}</a> : p.name}</div>
                    <TextIn className="mt-1 border-transparent px-0 text-xs text-muted hover:border-line" value={p.note} placeholder={tr("Note (opening hours, ages, book ahead?)")} onCommit={(v) => setPoi(p.id, { note: v || undefined })} />
                  </div>
                  <select className={inputCls} value="" onChange={(e) => e.target.value !== "" && c.update(moveActivity(t, p.name, Number(e.target.value)))}>
                    <option value="">{tr("Add to a day")}</option>
                    {days.map((d, i) => <option key={d} value={i}>{dayName(i)}</option>)}
                  </select>
                  <Button variant="ghost" onClick={() => c.update({ pois: t.pois.filter((x) => x.id !== p.id) })}>{tr("Remove")}</Button>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
