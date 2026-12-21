"use client";
import clsx from "clsx";
import Link from "next/link";
import { useState, useTransition } from "react";
import { MapView, type MapMarker } from "@/components/map";
import { Button, Card, euro, inputCls, LinkButton, Notice, Pill } from "@/components/ui";
import { FREE_SEARCHES } from "@/domain/billing";
import { TWEAKS, type DestinationCard, type DestinationSearch, type TweakId } from "@/domain/search";
import { chooseCardAction, runSearchAction, type SearchResult } from "../actions";

const MODE = { auto: "Auto", treno: "Treno", aereo: "Aereo" } as const;
const COLORS = ["#0b4f6c", "#2e8b6e", "#e0563b"];

type Props = {
  search: DestinationSearch;
  home: { lat: number; lng: number; name: string } | null;
  enabled: boolean;
  blocked: boolean;
  pass: boolean;
  searchesLeft: number;
  turnsLeft: number;
};

export function SearchView({ search: s, home, enabled, blocked, pass, searchesLeft, turnsLeft }: Props) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<SearchResult | null>(null);
  const [text, setText] = useState("");
  const [sel, setSel] = useState<string | null>(s.cards[0]?.id ?? null);
  const first = s.cards.length === 0 && s.discarded.length === 0;

  const run = (input: { tweak?: TweakId; text?: string }) =>
    start(async () => {
      setError(null);
      const r = await runSearchAction(s.id, input);
      if (!r.ok) setError(r);
      else setText("");
    });

  const markers: MapMarker[] = [
    ...(home ? [{ id: "home", lat: home.lat, lng: home.lng, label: `Casa · ${home.name}`, color: "#14313f", text: "⌂" }] : []),
    ...s.cards.map((c, i) => ({ id: c.id, lat: c.lat, lng: c.lng, label: c.name, color: COLORS[i % 3], text: String(i + 1) })),
  ];

  if (!enabled) {
    return (
      <Main>
        <Notice>L&apos;agente non è ancora attivo su questa installazione (manca la chiave API). Puoi comunque creare il viaggio con una meta tua dal <Link className="underline" href={`/anno/${s.year}`}>planner</Link>.</Notice>
      </Main>
    );
  }

  if (first) {
    return (
      <Main>
        <Card className="max-w-2xl p-5">
          <h2 className="text-lg font-bold">Tre mete per queste date</h2>
          <p className="mt-1 text-sm text-muted">L&apos;agente cerca sul web tre mete adatte alla tua famiglia, con tempi di viaggio e un budget di massima. Poi puoi chiedere modifiche o scrivere cosa cerchi: ogni volta arrivano tre nuove proposte.</p>
          {blocked ? (
            <div className="mt-4"><Notice>Hai usato le {FREE_SEARCHES} ricerche gratuite di quest&apos;anno. Con il <Link className="underline" href="/prezzi">Pass Anno</Link> sono illimitate.</Notice></div>
          ) : (
            <>
              <textarea className={clsx(inputCls, "mt-4 h-20")} placeholder="Facoltativo: cosa vi piacerebbe? es. una città sull'acqua, non più di 5 ore di auto" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} />
              <div className="mt-3 flex items-center gap-3">
                <Button variant="primary" disabled={pending} onClick={() => run({ text })}>{pending ? "Sto cercando… (fino a un minuto)" : "Cerca tre mete"}</Button>
                {!pass && <span className="text-xs text-muted">Ricerche gratuite rimaste quest&apos;anno: {searchesLeft} di {FREE_SEARCHES}</span>}
              </div>
            </>
          )}
          <ErrorBox e={error} />
        </Card>
      </Main>
    );
  }

  const chosen = s.chosenId != null;
  return (
    <Main>
      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <div className={clsx("grid gap-3 md:grid-cols-3", pending && "opacity-50")}>
            {s.cards.map((c, i) => (
              <DestCard key={c.id} c={c} n={i + 1} selected={sel === c.id} onSelect={() => setSel(c.id)} searchId={s.id} disabled={chosen || pending} isChosen={s.chosenId === c.id} tripId={s.tripId} />
            ))}
          </div>
          {!chosen && (
            <Card className="p-4">
              <div className="mb-2 flex items-baseline justify-between">
                <h3 className="text-sm font-bold">Non vi convince? Cambia direzione</h3>
                <span className="text-xs text-muted">Richieste rimaste: {turnsLeft}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TWEAKS.map((t) => (
                  <Button key={t.id} disabled={pending || turnsLeft <= 0} onClick={() => run({ tweak: t.id })}>{t.label}</Button>
                ))}
              </div>
              <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) run({ text }); }}>
                <input className={inputCls} placeholder="Scrivi cosa cercate, es. più mare e meno ore di macchina" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} disabled={pending || turnsLeft <= 0} />
                <Button variant="primary" disabled={pending || turnsLeft <= 0 || !text.trim()}>{pending ? "Cerco…" : "Invia"}</Button>
              </form>
              {pending && <p className="mt-2 text-xs text-muted">L&apos;agente sta cercando sul web: può volerci fino a un minuto.</p>}
              <ErrorBox e={error} />
            </Card>
          )}
          {s.messages.length > 0 && (
            <div className="space-y-1.5">
              {s.messages.map((m, i) => (
                <p key={i} className={clsx("max-w-xl rounded-md px-3 py-1.5 text-[13px]", m.role === "user" ? "ml-auto bg-[#e3f0f7]" : "bg-white border border-line")}>{m.text}</p>
              ))}
            </div>
          )}
          {s.discarded.length > 0 && (
            <details className="text-[13px]">
              <summary className="cursor-pointer font-semibold text-blue2">Proposte precedenti ({s.discarded.length})</summary>
              <ul className="mt-2 divide-y divide-line rounded-md border border-line bg-white">
                {s.discarded.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <span><b>{c.name}</b> <span className="text-muted">· {c.country} · ~{euro(c.budget)}</span></span>
                    {!chosen && <form action={chooseCardAction.bind(null, s.id, c.id)}><Button variant="ghost">Scegli comunque</Button></form>}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
        <Card className="h-fit overflow-hidden lg:sticky lg:top-20">
          <MapView markers={markers} selectedId={sel} onSelect={(id) => id !== "home" && setSel(id)} className="h-[420px] w-full" />
        </Card>
      </div>
    </Main>
  );
}

function Main({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-7xl px-4 py-4">{children}</div>;
}

function ErrorBox({ e }: { e: SearchResult | null }) {
  if (!e || e.ok) return null;
  const msg = {
    quota: <>Hai usato le ricerche gratuite di quest&apos;anno. <Link className="underline" href="/prezzi">Vedi il Pass Anno</Link>.</>,
    turns: <>Hai usato tutte le richieste per questa ricerca. Scegli una delle mete o avviane una nuova dal planner.</>,
    disabled: <>L&apos;agente non è attivo.</>,
    chosen: <>Avete già scelto la meta.</>,
    agent: <>{e.message}</>,
  }[e.error];
  return <div className="mt-3"><Notice>{msg}</Notice></div>;
}

function DestCard(p: { c: DestinationCard; n: number; selected: boolean; onSelect: () => void; searchId: string; disabled: boolean; isChosen: boolean; tripId?: string }) {
  const { c } = p;
  return (
    <Card className={clsx("flex flex-col overflow-hidden", p.selected && "ring-2 ring-blue2")} onMouseEnter={p.onSelect}>
      <div className="relative h-24 bg-cover bg-center" style={{ backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0), rgba(11,79,108,.75)), url("${c.photoUrl}")` }}>
        <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs font-bold text-blue">{p.n}</span>
        <div className="absolute bottom-2 left-3 text-white">
          <div className="text-base font-extrabold leading-tight">{c.name}</div>
          <div className="text-xs text-white/90">{c.country}</div>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3 text-[13px]">
        {c.visited && <Pill tone="warn">Già visitata?</Pill>}
        <p className="text-ink">{c.why}</p>
        <ul className="text-muted">
          {c.travel.map((t, i) => (
            <li key={i}>{MODE[t.mode]}: ~{t.hours} h{t.km ? ` · ${t.km} km` : ""}</li>
          ))}
        </ul>
        <div className="flex items-baseline justify-between border-t border-line pt-2">
          <span className="text-muted">Budget di massima</span>
          <b>~{euro(c.budget)}</b>
        </div>
        {c.sources.length > 0 && (
          <div className="flex flex-wrap gap-x-2 text-xs">
            {c.sources.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer" className="text-blue2 underline">fonte {i + 1}</a>)}
          </div>
        )}
        <div className="mt-auto pt-1">
          {p.isChosen && p.tripId ? (
            <LinkButton variant="primary" className="w-full" href={`/viaggi/${p.tripId}`}>Apri il viaggio →</LinkButton>
          ) : (
            <form action={chooseCardAction.bind(null, p.searchId, c.id)}>
              <Button variant="primary" className="w-full" disabled={p.disabled}>Scegli questa meta</Button>
            </form>
          )}
        </div>
      </div>
    </Card>
  );
}
