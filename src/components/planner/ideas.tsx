"use client";
import clsx from "clsx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  addOwnIdeaAction, chooseIdeaAction, dismissIdeaAction, findIdeasAction, saveIdeaAction, type IdeasResult, type IdeaTarget,
} from "@/app/year/ideas";
import { MapView, type MapMarker } from "@/components/map";
import { Button, euro, inputCls, LinkButton, Notice, Pill } from "@/components/ui";
import { FREE_SEARCHES, TWEAKS_PER_SEARCH } from "@/domain/billing";
import type { TripType } from "@/domain/household/types";
import { MAX_HOURS, TRAVEL_PREFS, TWEAKS, type DestinationCard, type DestinationSearch, type SearchPrefs, type TravelPref, type TweakId } from "@/domain/search";
import { TYPE_LABEL } from "@/lib/format";

const TYPES: TripType[] = ["citta", "mare", "montagna", "roadtrip", "campeggio", "altro"];
const MODE = { auto: "car", treno: "train", aereo: "plane" } as const;

type Props = {
  target: Omit<IdeaTarget, "type">;
  board?: DestinationSearch;
  agent: boolean;
  /** null when the family has the pass. */
  searchesLeft: number | null;
  /** A trip already fixed for this period (chosen here or created earlier). */
  trip?: { id: string; title: string };
  /** The family's last preferences, offered again. */
  defaultPrefs?: SearchPrefs;
  /** Rough budget for these dates, suggested as the cap. */
  roughBudget?: number;
};

const PREF_LABEL: Record<TravelPref, string> = { aereo: "✈️ Plane", treno: "🚆 Train", auto: "🚗 Car", auto_soste: "🚗 Car with stops" };

/** The period's idea board: agent proposals, saved ideas, the family's own ideas, and the choice. */
export function IdeasBoard({ target, board: initial, agent, searchesLeft, trip, defaultPrefs, roughBudget }: Props) {
  const [board, setBoard] = useState(initial);
  const [type, setType] = useState<TripType>(initial?.tripType ?? "citta");
  const [text, setText] = useState("");
  const [prefs, setPrefs] = useState<SearchPrefs>(initial?.prefs ?? defaultPrefs ?? { modes: [] });
  const [editPrefs, setEditPrefs] = useState(false);
  const [own, setOwn] = useState("");
  const [error, setError] = useState<IdeasResult | null>(null);
  const [busy, setBusy] = useState<"search" | "other" | null>(null);
  const [, start] = useTransition();
  const router = useRouter();
  const t: IdeaTarget = { ...target, type };

  const run = (kind: "search" | "other", fn: () => Promise<IdeasResult>, after?: () => void) => {
    setBusy(kind);
    setError(null);
    start(async () => {
      const r = await fn();
      setBusy(null);
      if (!r.ok) { setError(r); return; }
      setBoard(r.board);
      after?.();
      router.refresh();
    });
  };

  const saved = board?.saved ?? [];
  const cards = board?.cards ?? [];
  const isSaved = (id: string) => saved.some((s) => s.id === id);
  const fresh = !board || (cards.length === 0 && board.discarded.length === 0);
  const turnsLeft = Math.max(0, (searchesLeft === null ? 30 : TWEAKS_PER_SEARCH) - (board?.turns ?? 0));
  const outOfSearches = fresh && searchesLeft !== null && searchesLeft <= 0;
  const chosenTrip = trip ?? (board?.tripId ? { id: board.tripId, title: saved.find((s) => s.id === board.chosenId)?.name ?? "" } : undefined);
  const pending = busy !== null;

  const markers: MapMarker[] = [
    ...saved.filter(hasCoords).map((c) => ({ id: c.id, lat: c.lat!, lng: c.lng!, label: c.name, color: "#e0a400", text: "★" })),
    ...cards.filter((c) => hasCoords(c) && !isSaved(c.id)).map((c, i) => ({ id: c.id, lat: c.lat!, lng: c.lng!, label: c.name, color: "#0e6ba8", text: String(i + 1) })),
  ];

  return (
    <div className="mt-4 border-t border-dashed border-line pt-3">
      {chosenTrip ? (
        <div className="rounded-md border border-green bg-[#f2faf6] p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-[#1d5e4a]">Destination chosen</div>
          <div className="mt-0.5 text-base font-bold">{chosenTrip.title}</div>
          <LinkButton variant="primary" className="mt-2 w-full" href={`/trips/${chosenTrip.id}`}>Plan the trip →</LinkButton>
          <p className="mt-1.5 text-xs text-muted">Stops, things to do and lodging come when you plan the trip. Want to change? Delete the trip from its page.</p>
        </div>
      ) : (
        <h4 className="text-[13px] font-bold">Ideas for this period</h4>
      )}

      {saved.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {saved.map((c) => (
            <li key={c.id} className={clsx("rounded-md border bg-white p-2.5 text-[13px]", board?.chosenId === c.id ? "border-green" : "border-line")}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <b>★ {c.name}</b>{c.country && <span className="text-muted"> · {c.country}</span>}
                  <div className="text-xs text-muted">
                    ~{euro(c.budget)}{c.travel[0] ? ` · ${MODE[c.travel[0].mode]} ~${c.travel[0].hours} h` : ""}{c.own ? " · your idea" : ""}
                  </div>
                  {c.why && <p className="mt-1 line-clamp-2 text-xs">{c.why}</p>}
                </div>
                {!chosenTrip && (
                  <button aria-label={`Remove ${c.name}`} title="Remove" disabled={pending} className="text-muted hover:text-hol" onClick={() => run("other", () => dismissIdeaAction(t, c.id))}>✕</button>
                )}
              </div>
              {!chosenTrip && (
                <Button className="mt-2 w-full" disabled={pending} onClick={() => run("other", () => chooseIdeaAction(t, c.id))}>
                  Choose this destination
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {!chosenTrip && (
        <>
          <form className="mt-2 flex gap-1.5" onSubmit={(e) => { e.preventDefault(); if (own.trim()) run("other", () => addOwnIdeaAction(t, own, ""), () => setOwn("")); }}>
            <input className={inputCls} placeholder="Your own idea, e.g. Lake Garda" value={own} onChange={(e) => setOwn(e.target.value)} maxLength={80} disabled={pending} />
            <Button disabled={pending || !own.trim()}>Add</Button>
          </form>

          <div className="mt-4 rounded-md border border-line bg-white p-3">
            <div className="text-[13px] font-bold">Ask the agent</div>
            {!agent ? (
              <p className="mt-1 text-xs text-muted">The agent is not active on this installation yet.</p>
            ) : (
              <>
                {fresh || editPrefs ? (
                  <Preferences type={type} setType={setType} prefs={prefs} setPrefs={setPrefs} roughBudget={roughBudget} disabled={pending} />
                ) : (
                  <button className="mt-1 text-left text-xs text-muted hover:text-ink" onClick={() => setEditPrefs(true)}>
                    {TYPE_LABEL[type]} · {prefs.modes.length ? prefs.modes.map((m) => PREF_LABEL[m]).join(", ") : "any transport"}
                    {prefs.maxHours ? ` · max ${prefs.maxHours} h` : ""}{prefs.maxBudget ? ` · max ${euro(prefs.maxBudget)}` : ""} · <span className="font-semibold text-blue2">Edit</span>
                  </button>
                )}

                {fresh ? (
                  outOfSearches ? (
                    <div className="mt-2"><Notice>You used the {FREE_SEARCHES} free searches for this year. The <Link className="underline" href="/pricing">Year Pass</Link> makes them unlimited.</Notice></div>
                  ) : (
                    <>
                      <textarea className={clsx(inputCls, "mt-2 h-16")} placeholder="Optional: what would you like? e.g. a town by the water, max 5 hours by car" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} disabled={pending} />
                      <Button variant="primary" className="mt-2 w-full" disabled={pending} onClick={() => run("search", () => findIdeasAction(t, { text, prefs }), () => setText(""))}>
                        {busy === "search" ? "Searching… (up to a minute)" : "Find 3 ideas"}
                      </Button>
                      {searchesLeft !== null && <p className="mt-1 text-xs text-muted">Free searches left this year: {searchesLeft} of {FREE_SEARCHES}. Saving ideas is free.</p>}
                    </>
                  )
                ) : (
                  <>
                    {board!.messages.at(-1)?.role === "agent" && <p className="mt-2 rounded-md bg-[#e3f0f7] px-2.5 py-1.5 text-xs">{board!.messages.at(-1)!.text}</p>}
                    {(board!.lastDropped ?? 0) > 0 && (
                      <p className="mt-1 text-xs text-muted">{board!.lastDropped} proposal{board!.lastDropped! > 1 ? "s" : ""} left out: over your travel time or budget.</p>
                    )}
                    <div className={clsx("mt-2 space-y-2", busy === "search" && "opacity-50")}>
                      {cards.map((c, i) => (
                        <Proposal key={c.id} c={c} n={i + 1} saved={isSaved(c.id)} disabled={pending}
                          onSave={() => run("other", () => saveIdeaAction(t, c.id))}
                          onDismiss={() => run("other", () => dismissIdeaAction(t, c.id))} />
                      ))}
                      {cards.length === 0 && (
                        <p className="text-xs text-muted">
                          No proposals on the table.{(board!.lastDropped ?? 0) > 0 ? " Try a longer journey or a higher budget (Edit above): this run was not counted." : " Ask for new ones below."}
                        </p>
                      )}
                    </div>
                    <div className="mt-3 text-xs font-semibold">Not convinced? Change direction <span className="font-normal text-muted">· {turnsLeft} requests left</span></div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {TWEAKS.map((x) => (
                        <Button key={x.id} className="!px-2 !py-1 text-xs" disabled={pending || turnsLeft <= 0} onClick={() => run("search", () => findIdeasAction(t, { tweak: x.id as TweakId, prefs }))}>{x.label}</Button>
                      ))}
                    </div>
                    <form className="mt-2 flex gap-1.5" onSubmit={(e) => { e.preventDefault(); if (text.trim()) run("search", () => findIdeasAction(t, { text, prefs }), () => setText("")); }}>
                      <input className={inputCls} placeholder="e.g. more sea, fewer hours driving" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} disabled={pending || turnsLeft <= 0} />
                      <Button variant="primary" disabled={pending || turnsLeft <= 0 || !text.trim()}>{busy === "search" ? "…" : "Send"}</Button>
                    </form>
                    {busy === "search" && <p className="mt-1 text-xs text-muted">The agent is searching the web: this can take up to a minute.</p>}
                    {board!.discarded.length > 0 && (
                      <details className="mt-2 text-xs">
                        <summary className="cursor-pointer font-semibold text-blue2">Earlier proposals ({board!.discarded.length})</summary>
                        <ul className="mt-1 divide-y divide-line">
                          {board!.discarded.map((c) => (
                            <li key={c.id} className="flex items-center justify-between gap-2 py-1.5">
                              <span><b>{c.name}</b> <span className="text-muted">· ~{euro(c.budget)}</span></span>
                              {isSaved(c.id) ? <span className="text-muted">saved</span> : (
                                <button className="font-semibold text-blue2" disabled={pending} onClick={() => run("other", () => saveIdeaAction(t, c.id))}>☆ Save</button>
                              )}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </>
                )}
              </>
            )}
            <ErrorBox e={error} />
          </div>
        </>
      )}

      {markers.length > 0 && (
        <div className="mt-3 overflow-hidden rounded-md border border-line">
          <MapView markers={markers} className="h-48 w-full" />
        </div>
      )}
    </div>
  );
}

function Preferences({ type, setType, prefs, setPrefs, roughBudget, disabled }: {
  type: TripType; setType: (t: TripType) => void; prefs: SearchPrefs; setPrefs: (p: SearchPrefs) => void; roughBudget?: number; disabled: boolean;
}) {
  const chip = (on: boolean) => clsx("rounded-md border px-2 py-1 text-xs font-semibold", on ? "border-green bg-green-soft text-[#1d5e4a]" : "border-line text-muted");
  const toggle = (m: TravelPref) => setPrefs({ ...prefs, modes: prefs.modes.includes(m) ? prefs.modes.filter((x) => x !== m) : [...prefs.modes, m] });
  return (
    <div className="mt-2 space-y-2.5">
      <div>
        <div className="mb-1 text-xs font-semibold">How do you want to travel? <span className="font-normal text-muted">(none = any)</span></div>
        <div className="flex flex-wrap gap-1">
          {TRAVEL_PREFS.map((m) => <button key={m} disabled={disabled} onClick={() => toggle(m)} className={chip(prefs.modes.includes(m))} aria-pressed={prefs.modes.includes(m)}>{PREF_LABEL[m]}</button>)}
        </div>
      </div>
      <div>
        <div className="mb-1 text-xs font-semibold">Longest journey, door to door</div>
        <div className="flex flex-wrap gap-1">
          {[...MAX_HOURS, undefined].map((h) => (
            <button key={h ?? "any"} disabled={disabled} onClick={() => setPrefs({ ...prefs, maxHours: h })} className={chip(prefs.maxHours === h)} aria-pressed={prefs.maxHours === h}>
              {h ? `up to ${h} h` : "any"}
            </button>
          ))}
        </div>
      </div>
      <label className="block">
        <span className="mb-1 block text-xs font-semibold">Budget cap for the whole trip <span className="font-normal text-muted">(optional)</span></span>
        <input type="number" min={0} step={100} inputMode="numeric" className={clsx(inputCls, "w-40")} disabled={disabled}
          placeholder={roughBudget ? `e.g. ${Math.round(roughBudget / 100) * 100}` : "e.g. 2000"} value={prefs.maxBudget ?? ""}
          onChange={(e) => setPrefs({ ...prefs, maxBudget: e.target.value ? Number(e.target.value) : undefined })} /> €
      </label>
      <div>
        <div className="mb-1 text-xs font-semibold">Kind of holiday</div>
        <div className="flex flex-wrap gap-1">
          {TYPES.map((x) => <button key={x} onClick={() => setType(x)} disabled={disabled} className={chip(type === x)}>{TYPE_LABEL[x]}</button>)}
        </div>
      </div>
    </div>
  );
}

function hasCoords(c: DestinationCard) {
  return c.lat != null && c.lng != null;
}

function Proposal({ c, n, saved, disabled, onSave, onDismiss }: { c: DestinationCard; n: number; saved: boolean; disabled: boolean; onSave: () => void; onDismiss: () => void }) {
  return (
    <div className={clsx("overflow-hidden rounded-md border text-[13px]", saved ? "border-[#e0a400] bg-[#fffaf0]" : "border-line")}>
      {c.photoUrl && (
        <div className="relative h-20 bg-cover bg-center" style={{ backgroundImage: `url("${c.photoUrl}")` }}>
          {c.photoCredit && <span className="absolute bottom-0.5 right-1 text-[10px] text-white/90 [text-shadow:0_0_3px_#000]">Photo: {c.photoCredit}</span>}
        </div>
      )}
      <div className="p-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <b><span className="mr-1 text-blue2">{n}</span>{c.name}</b>
        <span className="whitespace-nowrap font-semibold">~{euro(c.budget)}</span>
      </div>
      <div className="text-xs text-muted">
        {c.country}{c.travel.map((x, i) => <span key={x.mode} className={clsx(i === 0 && "font-semibold text-ink")}> · {MODE[x.mode]} ~{x.hours} h</span>)}
      </div>
      {c.visited && <div className="mt-1"><Pill tone="warn">Been there already?</Pill></div>}
      <p className="mt-1 text-xs">{c.why}</p>
      {c.sources.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-x-2 text-xs">
          {c.sources.map((u, i) => <a key={u} href={u} target="_blank" rel="noreferrer" className="text-blue2 underline">source {i + 1}</a>)}
        </div>
      )}
      <div className="mt-2 flex gap-1.5">
        {saved ? <span className="flex-1 py-1 text-xs font-semibold text-[#8a6500]">★ Saved as an idea</span> : (
          <Button variant="primary" className="flex-1 !py-1 text-xs" disabled={disabled} onClick={onSave}>☆ Save idea</Button>
        )}
        <Button variant="ghost" className="!py-1 text-xs" disabled={disabled} onClick={onDismiss}>Not for us</Button>
      </div>
      </div>
    </div>
  );
}

function ErrorBox({ e }: { e: IdeasResult | null }) {
  if (!e || e.ok) return null;
  const msg = {
    quota: <>You used the free searches for this year. <Link className="underline" href="/pricing">See the Year Pass</Link>.</>,
    turns: <>No requests left for this period. Save one of the ideas or add your own.</>,
    disabled: <>The agent is not active.</>,
    chosen: <>The destination for this period is already chosen.</>,
    agent: <>{e.message}</>,
    invalid: <>Something does not add up with these dates. Reload the page and try again.</>,
  }[e.error];
  return <div className="mt-2"><Notice>{msg}</Notice></div>;
}
