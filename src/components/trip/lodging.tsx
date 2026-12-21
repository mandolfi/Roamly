"use client";
import clsx from "clsx";
import { useState } from "react";
import { Button, Card, euro, inputCls, Pill } from "@/components/ui";
import { diffDays } from "@/domain/calendar/dates";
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
  const setBase = (id: string, patch: Partial<Base>) => c.update({ bases: t.bases.map((b) => (b.id === id ? { ...b, ...patch } : b)) });
  const setLodg = (b: Base, id: string, patch: Partial<Lodging>) => setBase(b.id, { lodgings: b.lodgings.map((l) => (l.id === id ? { ...l, ...patch } : l)) });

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
        const nights = Math.max(1, diffDays(b.from, b.to));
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
              <div className="grid gap-3 md:grid-cols-2">
                {b.lodgings.map((l) => (
                  <div key={l.id} className={clsx("rounded-md border p-3 text-[13px]", l.chosen ? "border-green bg-green-soft/40" : "border-line")}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <a href={l.url} target="_blank" rel="noreferrer" className="font-bold underline decoration-line">{l.name}</a>
                        <div className="text-xs text-muted">{LODGING_KIND[l.kind]}{l.rating ? ` · ${l.rating}/10` : ""}{l.central ? " · in centro" : ""}</div>
                      </div>
                      {l.chosen ? <Pill>Scelto</Pill> : <Button onClick={() => choose(b, l)}>Scegli</Button>}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {l.breakfast && <Pill tone="blue">Colazione</Pill>}
                      {l.pool && <Pill tone="blue">Piscina</Pill>}
                      {l.parking && <Pill tone="blue">Parcheggio</Pill>}
                      {l.sleeping && <Pill tone="muted">{l.sleeping}</Pill>}
                    </div>
                    {l.note && <p className="mt-2 text-xs text-muted">{l.note}</p>}
                    {l.priceFrom != null && <p className="mt-2 text-xs">Indicativo: da ~{euro(l.priceFrom)}/notte{l.seenAt ? `, visto il ${fmtDate(l.seenAt)}` : ""} · da riconfermare</p>}
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <label className="text-xs">Prezzo esatto (totale)<NumIn value={l.priceTotal} onCommit={(v) => setLodg(b, l.id, { priceTotal: v })} /></label>
                      <label className="text-xs">Cancellazione gratis fino al<DateIn value={l.freeCancellationUntil} onCommit={(v) => setLodg(b, l.id, { freeCancellationUntil: v })} /></label>
                    </div>
                    <button className="mt-2 text-xs text-muted hover:text-hol" onClick={() => setBase(b.id, { lodgings: b.lodgings.filter((x) => x.id !== l.id) })}>Elimina</button>
                  </div>
                ))}
              </div>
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
