"use client";
import clsx from "clsx";
import { useEffect, useState } from "react";
import { Button, Card, euro, inputCls, Pill } from "@/components/ui";
import { diffDays } from "@/domain/calendar/dates";
import { haversineKm } from "@/domain/geo";
import { budgetFit, lodgingTotal, nightsOf, platformLinks, type Perk } from "@/domain/trips/lodging";
import type { Base, Lodging } from "@/domain/trips/types";
import { fmtDate, fmtRange } from "@/lib/format";
import type { AgentResult } from "@/app/viaggi/actions";
import { AddPlace } from "./add-place";
import { DateIn, NumIn, TextIn, uid } from "./fields";
import { LODGING_KIND } from "./meta";
import { AgentError, type TripCtx } from "./trip-view";

export function LodgingTab({ c }: { c: TripCtx }) {
  const t = c.trip;
  const [ar, setAr] = useState<AgentResult | null>(null);
  const [sort, setSort] = useState<"price" | "distance" | "added">("price");

  // A click on a map marker brings its card into view.
  useEffect(() => {
    if (c.selected?.startsWith("lodg-")) document.getElementById(c.selected)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [c.selected]);
  const setBase = (id: string, patch: Partial<Base>) => c.update({ bases: t.bases.map((b) => (b.id === id ? { ...b, ...patch } : b)) });
  const setLodg = (b: Base, id: string, patch: Partial<Lodging>) => {
    const lodgings = b.lodgings.map((l) => (l.id === id ? { ...l, ...patch } : l));
    const l = lodgings.find((x) => x.id === id)!;
    // For the chosen lodging, the exact price and the cancellation date also go to its booking (and the budget).
    if (l.chosen && ("priceTotal" in patch || "freeCancellationUntil" in patch)) {
      const title = `Alloggio ${b.place.name}: ${l.name}`;
      const bookings = t.bookings.map((k) => (k.kind === "alloggio" && k.title === title
        ? { ...k, ...("priceTotal" in patch ? { seenPrice: patch.priceTotal ?? k.seenPrice } : {}), ...("freeCancellationUntil" in patch ? { cancelBy: patch.freeCancellationUntil } : {}) }
        : k));
      c.update({ bases: t.bases.map((x) => (x.id === b.id ? { ...x, lodgings } : x)), bookings });
      return;
    }
    setBase(b.id, { lodgings });
  };

  const choose = (b: Base, l: Lodging) => {
    const bases = t.bases.map((x) => (x.id === b.id ? { ...x, lodgings: x.lodgings.map((y) => ({ ...y, chosen: y.id === l.id })) } : x));
    const title = `Alloggio ${b.place.name}: ${l.name}`;
    const others = t.bookings.filter((k) => !(k.kind === "alloggio" && k.status === "da_prenotare" && (k.title === `Alloggio ${b.place.name}` || k.title.startsWith(`Alloggio ${b.place.name}:`))));
    const bookings = others.some((k) => k.title === title) ? others : [...others, {
      id: uid(), kind: "alloggio" as const, title, dates: fmtRange(b.from, b.to), url: l.url || undefined,
      seenPrice: l.priceTotal ?? (l.priceFrom ? l.priceFrom * Math.max(1, diffDays(b.from, b.to)) : undefined),
      status: "da_prenotare" as const, cancelBy: l.freeCancellationUntil,
    }];
    c.update({ bases, bookings });
  };

  return (
    <div className="space-y-4">
      {t.bases.length === 0 && (
        <Card className="p-4 text-[13px]">
          <p className="mb-2">Una <b>base</b> è il posto dove dormite per più notti di fila. Per una meta singola ne basta una.</p>
          {t.destination && <Button variant="primary" onClick={() => c.update({ bases: [{ id: uid(), place: t.destination!, from: t.from, to: t.to, lodgings: [] }] })}>Crea la base a {t.destination.name}</Button>}
        </Card>
      )}
      {t.bases.map((b) => {
        const nights = nightsOf(b.from, b.to);
        return (
          <Card key={b.id} className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
              <h3 className="text-sm font-bold">{b.place.name}</h3>
              <span className="text-xs text-muted">{fmtRange(b.from, b.to)} · {nights} notti</span>
              <div className="ml-auto flex items-center gap-1">
                <DateIn className="w-36" value={b.from} min={t.from} max={t.to} onCommit={(v) => v && setBase(b.id, { from: v })} />
                <DateIn className="w-36" value={b.to} min={t.from} max={t.to} onCommit={(v) => v && setBase(b.id, { to: v })} />
                <Button variant="ghost" onClick={() => c.update({ bases: t.bases.filter((x) => x.id !== b.id) })}>Togli</Button>
              </div>
            </div>
            <div className="space-y-3 p-4">
              {c.agentOn && (
                <Button disabled={!!c.agentBusy} onClick={async () => setAr(await c.runAgent("lodging", b.id))}>
                  {c.agentBusy === `lodging${b.id}` ? "Cerco alloggi… (fino a un minuto)" : "Proponi alloggi"}
                </Button>
              )}
              {b.lodgings.length > 1 && (
                <div className="flex items-center gap-1 text-xs">
                  <span className="mr-1 text-muted">Sort by</span>
                  {(["price", "distance", "added"] as const).map((k) => (
                    <button key={k} onClick={() => setSort(k)} className={clsx("rounded-md border px-2 py-0.5 font-semibold", sort === k ? "border-blue bg-blue text-white" : "border-line text-muted")}>
                      {{ price: "total price", distance: "distance from centre", added: "as found" }[k]}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid gap-3 md:grid-cols-2">
                {sortLodgings(b, sort, nights).map((l) => (
                  <LodgingCard key={l.id} l={l} nights={nights} c={c} base={b}
                    onChoose={() => choose(b, l)} onPatch={(patch) => setLodg(b, l.id, patch)}
                    onRemove={() => setBase(b.id, { lodgings: b.lodgings.filter((x) => x.id !== l.id) })} />
                ))}
              </div>
              <PlatformButtons c={c} base={b} />
              <ManualLodging onAdd={(l) => setBase(b.id, { lodgings: [...b.lodgings, l] })} />
            </div>
          </Card>
        );
      })}
      <AgentError r={ar} />
      {t.bases.length > 0 && (
        <Card className="p-4">
          <h3 className="mb-2 text-sm font-bold">Aggiungi un&apos;altra base</h3>
          <AddPlace placeholder="es. Colonia" onAdd={(p) => c.update({ bases: [...t.bases, { id: uid(), place: p, from: t.bases.at(-1)!.to, to: t.to, lodgings: [] }] })} />
        </Card>
      )}
    </div>
  );
}

function distanceKm(b: Base, l: Lodging): number | null {
  return l.lat != null && l.lng != null ? haversineKm(b.place, { lat: l.lat, lng: l.lng }) : null;
}

function sortLodgings(b: Base, sort: "price" | "distance" | "added", nights: number): Lodging[] {
  if (sort === "added") return b.lodgings;
  const key = (l: Lodging) => (sort === "price" ? lodgingTotal(l, nights)?.total : distanceKm(b, l)) ?? Infinity;
  return [...b.lodgings].sort((x, y) => key(x) - key(y));
}

const PERK_LABEL: Record<Perk, string> = { breakfast: "Breakfast", parking: "Parking", pool: "Pool", freeCancellation: "Free cancellation" };

function PerkChip({ label, v }: { label: string; v: boolean | null | undefined }) {
  const known = v === true || v === false;
  return (
    <span title={known ? undefined : "Not stated: check on the site"}
      className={clsx("rounded px-1.5 py-0.5 text-[11px] font-semibold", v === true ? "bg-green-soft text-[#1d5e4a]" : v === false ? "bg-[#f3f4f6] text-muted line-through" : "bg-[#fff4d6] text-[#8a6500]")}>
      {v === true ? "✓" : v === false ? "✗" : "?"} {label}
    </span>
  );
}

function LodgingCard({ l, nights, c, base, onChoose, onPatch, onRemove }: {
  l: Lodging; nights: number; c: TripCtx; base: Base; onChoose: () => void; onPatch: (p: Partial<Lodging>) => void; onRemove: () => void;
}) {
  const total = lodgingTotal(l, nights);
  const fit = total ? budgetFit(total.total, nights, c.rules.lodgingPerNight) : null;
  const km = distanceKm(base, l);
  const id = `lodg-${l.id}`;
  // Free cancellation is known for sure when the family entered a date.
  const freeCancel = l.freeCancellationUntil ? true : l.freeCancellation;
  return (
    <div id={id} onMouseEnter={() => c.select(id)}
      className={clsx("rounded-md border p-3 text-[13px] transition-shadow", l.chosen ? "border-green bg-green-soft/40" : "border-line", c.selected === id && "ring-2 ring-blue2")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-bold">{l.name}</div>
          <div className="text-xs text-muted">
            {LODGING_KIND[l.kind]}{l.rating ? ` · ${l.rating}/10` : ""}{l.central ? " · in centro" : ""}{km != null ? ` · ${km < 10 ? km.toFixed(1) : Math.round(km)} km from ${base.place.name}` : " · not on the map"}
          </div>
        </div>
        {l.chosen ? <Pill>Scelto</Pill> : <Button onClick={onChoose}>Scegli</Button>}
      </div>

      <div className="mt-2 flex items-end justify-between gap-2 border-y border-line py-2">
        {total ? (
          <div>
            <div className="text-lg font-extrabold leading-tight">{total.exact ? "" : "~"}{euro(total.total)}</div>
            <div className="text-xs text-muted">
              {nights} night{nights === 1 ? "" : "s"}{total.exact ? " · exact price" : ` · ~${euro(l.priceFrom!)}/night${l.seenAt ? `, seen ${fmtDate(l.seenAt)}` : ""}`}
            </div>
          </div>
        ) : <div className="text-xs text-muted">No price yet: enter it below.</div>}
        {fit && (
          <span className={clsx("rounded px-2 py-0.5 text-xs font-bold", fit.kind === "within" ? "bg-green-soft text-[#1d5e4a]" : fit.kind === "above" ? "bg-[#fff4d6] text-[#8a6500]" : "bg-[#fde7e3] text-hol")}>
            {fit.kind === "within" ? "Within budget" : fit.kind === "above" ? `+${fit.pct} % over budget` : `Over budget (+${fit.pct} %)`}
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-1">
        <PerkChip label={PERK_LABEL.breakfast} v={l.breakfast} />
        <PerkChip label={PERK_LABEL.parking} v={l.parking} />
        <PerkChip label={PERK_LABEL.pool} v={l.pool} />
        <PerkChip label={l.freeCancellationUntil ? `Free cancellation until ${fmtDate(l.freeCancellationUntil)}` : PERK_LABEL.freeCancellation} v={freeCancel} />
      </div>
      {l.sleeping && <p className="mt-2 rounded bg-[#f3f6f8] px-2 py-1 text-xs">{l.sleeping}</p>}
      {l.note && <p className="mt-2 text-xs text-muted">{l.note}</p>}
      {l.url && <a href={l.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-semibold text-blue2 underline">Open site ↗</a>}

      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="text-xs">Prezzo esatto (totale)<NumIn value={l.priceTotal} onCommit={(v) => onPatch({ priceTotal: v })} /></label>
        <label className="text-xs">Cancellazione gratis fino al<DateIn value={l.freeCancellationUntil} onCommit={(v) => onPatch({ freeCancellationUntil: v })} /></label>
      </div>
      <button className="mt-2 text-xs text-muted hover:text-hol" onClick={onRemove}>Elimina</button>
    </div>
  );
}

/** Prefilled searches on the platforms: real availability and prices for these dates and this family. */
function PlatformButtons({ c, base }: { c: TripCtx; base: Base }) {
  const links = platformLinks({ place: base.place.country ? `${base.place.name}, ${base.place.country}` : base.place.name, from: base.from, to: base.to, party: c.party });
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="text-muted">Real prices for your dates:</span>
      {links.map((x) => (
        <a key={x.id} href={x.url} target="_blank" rel="noreferrer" className="rounded-md border border-line bg-white px-2 py-1 font-semibold hover:border-blue2">Search on {x.label} ↗</a>
      ))}
    </div>
  );
}

function ManualLodging({ onAdd }: { onAdd: (l: Lodging) => void }) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  return (
    <form className="flex flex-wrap gap-2" onSubmit={(e) => {
      e.preventDefault();
      if (!name.trim() || (url && !/^https?:\/\//.test(url))) return;
      onAdd({ id: uid(), name: name.trim(), url: url.trim(), kind: "hotel", seenAt: new Date().toISOString().slice(0, 10) });
      setName("");
      setUrl("");
    }}>
      <input className={`${inputCls} max-w-56`} placeholder="Alloggio trovato da te" value={name} onChange={(e) => setName(e.target.value)} />
      <input className={`${inputCls} max-w-72`} placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
      <Button disabled={!name.trim()}>Aggiungi</Button>
    </form>
  );
}
