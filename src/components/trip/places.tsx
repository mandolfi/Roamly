"use client";
import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { Button, Card, inputCls } from "@/components/ui";
import { eachDay, isWeekend } from "@/domain/calendar/dates";
import type { PoiCategory } from "@/domain/trips/types";
import { useT } from "@/i18n/client";
import type { AgentResult } from "@/app/trips/actions";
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
                <select className={`${inputCls} w-auto`} value={target} onChange={(e) => setTarget(e.target.value)}>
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
            <select className={`${inputCls} w-auto`} value={cat} onChange={(e) => setCat(e.target.value as PoiCategory)}>
              {(Object.keys(POI_CAT) as PoiCategory[]).map((k) => <option key={k} value={k}>{tr(POI_CAT[k].label)}</option>)}
            </select>
          </AddPlace>
        </div>
      </Card>

      {(Object.keys(POI_CAT) as PoiCategory[]).map((k) => {
        const list = t.pois.filter((p) => p.category === k);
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
                  <select className={inputCls} value={p.day ?? ""} onChange={(e) => setPoi(p.id, { day: e.target.value === "" ? undefined : Number(e.target.value) })}>
                    <option value="">{tr("Day?")}</option>
                    {days.map((d, i) => <option key={d} value={i}>{tr("Day {n}", { n: i + 1 })} · {f.weekdayDay(d)}{isWeekend(d) ? ` · ${tr("weekend")}` : ""}{i === 0 ? ` · ${tr("arrival")}` : i === days.length - 1 ? ` · ${tr("departure")}` : ""}</option>)}
                  </select>
                  <Button variant="ghost" onClick={() => c.update({ pois: t.pois.filter((x) => x.id !== p.id) })}>{tr("Remove")}</Button>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}

      {t.pois.some((p) => p.day != null) && (
        <Card className="p-4 text-[13px]">
          <h3 className="mb-2 text-sm font-bold">{tr("By day")}</h3>
          {days.map((d, i) => {
            const list = t.pois.filter((p) => p.day === i);
            return list.length ? <p key={d}><b>{tr("Day {n}", { n: i + 1 })} · {f.weekdayDay(d)}:</b> {list.map((p) => p.name).join(", ")}</p> : null;
          })}
        </Card>
      )}
    </div>
  );
}
