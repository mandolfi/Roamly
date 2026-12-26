"use client";
import clsx from "clsx";
import { useEffect, useState, useTransition } from "react";
import { Button, Card, inputCls, Pill } from "@/components/ui";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/core";
import { lodgingTitle, withLodging } from "@/domain/trips/booking-list";
import { diffDays } from "@/domain/calendar/dates";
import { haversineKm } from "@/domain/geo";
import { directOfferMail, directSaving, hotelLang, mailtoUrl } from "@/domain/trips/direct";
import { budgetFit, lodgingTotal, nightsOf, platformLinks, siteName, cityName, spotDistances, type Perk } from "@/domain/trips/lodging";
import type { Base, Lodging, Spot } from "@/domain/trips/types";
import { geocodeAction, type AgentResult } from "@/app/trips/actions";
import { AddPlace } from "./add-place";
import { DateIn, NumIn, TextIn, uid } from "./fields";
import { LODGING_KIND } from "./meta";
import { AgentError, type TripCtx } from "./trip-view";

export function LodgingTab({ c }: { c: TripCtx }) {
  const { t: tr, f } = useT();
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
      const title = lodgingTitle(tr, b, l);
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
    const bookings = withLodging(t.bookings, b, l, { t: tr, range: f.range }, uid);
    c.update({ bases, bookings });
  };

  return (
    <div className="space-y-4">
      {t.bases.length === 0 && (
        <Card className="p-4 text-[13px]">
          <p className="mb-2">{tr("A base is where you sleep for several nights in a row. One is enough for a single destination.")}</p>
          {t.destination && <Button variant="primary" onClick={() => c.update({ bases: [{ id: uid(), place: t.destination!, from: t.from, to: t.to, lodgings: [] }] })}>{tr("Create the base in {place}", { place: t.destination.name })}</Button>}
        </Card>
      )}
      {t.bases.map((b) => {
        const nights = nightsOf(b.from, b.to);
        return (
          <Card key={b.id} className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
              <h3 className="text-sm font-bold">{b.place.name}</h3>
              <span className="text-xs text-muted">{f.range(b.from, b.to)} · {nights === 1 ? tr("1 night") : tr("{n} nights", { n: nights })}</span>
              <div className="ml-auto flex items-center gap-1">
                <DateIn className="w-36" value={b.from} min={t.from} max={t.to} onCommit={(v) => v && setBase(b.id, { from: v })} />
                <DateIn className="w-36" value={b.to} min={t.from} max={t.to} onCommit={(v) => v && setBase(b.id, { to: v })} />
                <Button variant="ghost" onClick={() => c.update({ bases: t.bases.filter((x) => x.id !== b.id) })}>{tr("Remove")}</Button>
              </div>
            </div>
            <div className="space-y-3 p-4">
              <Spots base={b} onChange={(spots) => setBase(b.id, { spots })} />
              {c.agentOn && (
                <Button disabled={!!c.agentBusy} onClick={async () => setAr(await c.runAgent("lodging", b.id))}>
                  {c.agentBusy === `lodging${b.id}` ? tr("Looking for lodging… (up to a minute)") : tr("Suggest lodging")}
                </Button>
              )}
              {b.lodgings.length > 1 && (
                <div className="flex items-center gap-1 text-xs">
                  <span className="mr-1 text-muted">{tr("Sort by")}</span>
                  {(["price", "distance", "added"] as const).map((k) => (
                    <button key={k} onClick={() => setSort(k)} className={clsx("rounded-md border px-2 py-0.5 font-semibold", sort === k ? "border-blue bg-blue text-white" : "border-line text-muted")}>
                      {tr({ price: msg("total price"), distance: b.spots?.length ? msg("distance from your places") : msg("distance from centre"), added: msg("as found") }[k])}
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
              <ManualLodging near={b.place.name} onAdd={(l) => setBase(b.id, { lodgings: [...b.lodgings, l] })} />
            </div>
          </Card>
        );
      })}
      <AgentError r={ar} />
      {t.bases.length > 0 && (
        <Card className="p-4">
          <h3 className="mb-2 text-sm font-bold">{tr("Add another base")}</h3>
          <AddPlace placeholder={tr("e.g. Cologne")} onAdd={(p) => c.update({ bases: [...t.bases, { id: uid(), place: p, from: t.bases.at(-1)!.to, to: t.to, lodgings: [] }] })} />
        </Card>
      )}
    </div>
  );
}

function distanceKm(b: Base, l: Lodging): number | null {
  return l.lat != null && l.lng != null ? haversineKm(b.place, { lat: l.lat, lng: l.lng }) : null;
}

/** Average distance from the family's addresses when there are any, else from the centre. */
function sortKm(b: Base, l: Lodging): number | null {
  if (!b.spots?.length) return distanceKm(b, l);
  const d = spotDistances(l, b.spots);
  return d.length ? d.reduce((n, x) => n + x.km, 0) / d.length : null;
}

const km1 = (km: number) => (km < 10 ? km.toFixed(1) : Math.round(km));

function sortLodgings(b: Base, sort: "price" | "distance" | "added", nights: number): Lodging[] {
  if (sort === "added") return b.lodgings;
  const key = (l: Lodging) => (sort === "price" ? lodgingTotal(l, nights)?.total : sortKm(b, l)) ?? Infinity;
  return [...b.lodgings].sort((x, y) => key(x) - key(y));
}

const PERK_LABEL: Record<Perk, string> = { breakfast: msg("Breakfast"), parking: msg("Parking"), pool: msg("Pool"), freeCancellation: msg("Free cancellation") };

function PerkChip({ label, v }: { label: string; v: boolean | null | undefined }) {
  const { t } = useT();
  const known = v === true || v === false;
  return (
    <span title={known ? undefined : t("Not stated: check on the site")}
      className={clsx("rounded px-1.5 py-0.5 text-[11px] font-semibold", v === true ? "bg-green-soft text-[#1d5e4a]" : v === false ? "bg-[#f3f4f6] text-muted line-through" : "bg-[#fff4d6] text-[#8a6500]")}>
      {v === true ? "✓" : v === false ? "✗" : "?"} {label}
    </span>
  );
}

function LodgingCard({ l, nights, c, base, onChoose, onPatch, onRemove }: {
  l: Lodging; nights: number; c: TripCtx; base: Base; onChoose: () => void; onPatch: (p: Partial<Lodging>) => void; onRemove: () => void;
}) {
  const { t, f } = useT();
  const total = lodgingTotal(l, nights);
  const fit = total ? budgetFit(total.total, nights, c.rules.lodgingPerNight) : null;
  const km = distanceKm(base, l);
  const id = `lodg-${l.id}`;
  // Free cancellation is known for sure when the family entered a date.
  const freeCancel = l.freeCancellationUntil ? true : l.freeCancellation;
  const cancel = freeCancel === true ? "yes" : freeCancel === false ? "no" : "unknown";
  return (
    <div id={id} onMouseEnter={() => c.select(id)}
      className={clsx("rounded-md border p-3 text-[13px] transition-shadow", l.chosen ? "border-green bg-green-soft/40" : "border-line", c.selected === id && "ring-2 ring-blue2")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-bold">{l.name}</div>
          <div className="text-xs text-muted">
            {t(LODGING_KIND[l.kind])}{l.rating ? ` · ${l.rating}/10` : ""}{l.central ? ` · ${t("central")}` : ""}{km != null ? ` · ${t("{km} km from {place}", { km: km1(km), place: base.place.name })}` : ` · ${t("not on the map")}`}
          </div>
        </div>
        {l.chosen ? <Pill>{t("Chosen")}</Pill> : <Button onClick={onChoose}>{t("Choose")}</Button>}
      </div>
      {!!base.spots?.length && l.lat != null && (
        <ul className="mt-1 text-xs">
          {spotDistances(l, base.spots).map((d) => <li key={d.spot.id}>📍 {t("{km} km from {place}", { km: km1(d.km), place: d.spot.name })}</li>)}
        </ul>
      )}
      <Address l={l} near={base.place.name} onPatch={onPatch} />

      <div className="mt-2 flex items-end justify-between gap-2 border-y border-line py-2">
        {total ? (
          <div>
            <div className="text-lg font-extrabold leading-tight">{total.exact ? "" : "~"}{f.euro(total.total)}</div>
            <div className="text-xs text-muted">
              {nights === 1 ? t("1 night") : t("{n} nights", { n: nights })}
              {total.exact
                ? ` · ${l.directOffer ? t("exact price, direct offer") : t("exact price")}`
                : ` · ${t("~{price}/night", { price: f.euro(l.priceFrom!) })}${l.seenOn ? ` ${t("on {site}", { site: siteName(l.seenOn) })}` : ""}${l.seenAt ? `, ${t("seen {date}", { date: f.date(l.seenAt) })}` : ""}`}
            </div>
          </div>
        ) : <div className="text-xs text-muted">{t("Price not found: enter it below.")}</div>}
        {fit && (
          <span className={clsx("rounded px-2 py-0.5 text-xs font-bold", fit.kind === "within" ? "bg-green-soft text-[#1d5e4a]" : fit.kind === "above" ? "bg-[#fff4d6] text-[#8a6500]" : "bg-[#fde7e3] text-hol")}>
            {fit.kind === "within" ? t("Within budget") : fit.kind === "above" ? t("+{pct} % over budget", { pct: fit.pct }) : t("Over budget (+{pct} %)", { pct: fit.pct })}
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-1">
        <PerkChip label={t(PERK_LABEL.breakfast)} v={l.breakfast} />
        <PerkChip label={t(PERK_LABEL.parking)} v={l.parking} />
        <PerkChip label={t(PERK_LABEL.pool)} v={l.pool} />
        {freeCancel === false ? <span className="rounded bg-[#fde7e3] px-1.5 py-0.5 text-[11px] font-semibold text-hol">{t("Cannot be cancelled")}</span> : <PerkChip label={l.freeCancellationUntil ? t("Free cancellation until {date}", { date: f.date(l.freeCancellationUntil) }) : t(PERK_LABEL.freeCancellation)} v={freeCancel} />}
      </div>
      {l.sleeping && <p className="mt-2 rounded bg-[#f3f6f8] px-2 py-1 text-xs">{l.sleeping}</p>}
      {l.note && <p className="mt-2 text-xs text-muted">{l.note}</p>}
      <div className="mt-2 flex flex-wrap gap-x-3 text-xs font-semibold">
        {l.url && <a href={l.url} target="_blank" rel="noreferrer" className="text-blue2 underline">{l.seenOn && l.url !== l.officialUrl ? t("Open on {site}", { site: siteName(l.seenOn) }) : t("Open site")} ↗</a>}
        <a href={platformLinks({ place: `${l.name}, ${cityName(base.place.name)}`, from: base.from, to: base.to, party: c.party })[0].url} target="_blank" rel="noreferrer" className="text-blue2 underline">{t("Search on {site}", { site: "Booking" })} ↗</a>
        {l.officialUrl && l.officialUrl !== l.url && <a href={l.officialUrl} target="_blank" rel="noreferrer" className="text-blue2 underline">{t("Official site")} ↗</a>}
      </div>
      <BookDirect l={l} nights={nights} c={c} base={base} onPatch={onPatch} />

      <div className="mt-2 grid grid-cols-2 gap-2">
        <label className="text-xs">{t("Exact price (total)")}<NumIn value={l.priceTotal} onCommit={(v) => onPatch({ priceTotal: v })} />
          {l.priceTotal != null && (
            <span className="mt-0.5 flex items-center gap-1 text-muted">
              <input type="checkbox" checked={!!l.directOffer} onChange={(e) => onPatch({ directOffer: e.target.checked })} /> {t("offer from the hotel itself")}
            </span>
          )}
        </label>
        <label className="text-xs">{t("Cancellation")}
          <select className={inputCls} aria-label={t("Cancellation")} value={cancel} onChange={(e) => {
            const v = e.target.value;
            onPatch({ freeCancellation: v === "yes" ? true : v === "no" ? false : null, ...(v === "yes" ? {} : { freeCancellationUntil: undefined }) });
          }}>
            <option value="unknown">{t("Not known")}</option>
            <option value="yes">{t("Free cancellation")}</option>
            <option value="no">{t("Cannot be cancelled")}</option>
          </select>
        </label>
        {cancel !== "no" && <label className="col-start-2 text-xs">{t("Free cancellation until")}<DateIn value={l.freeCancellationUntil} onCommit={(v) => onPatch({ freeCancellationUntil: v })} /></label>}
      </div>
      <button className="mt-2 text-xs text-muted hover:text-hol" onClick={onRemove}>{t("Delete")}</button>
    </div>
  );
}

/**
 * Booking direct is often cheaper: compare with the official site when both prices were seen,
 * and prepare a request for a direct offer in the hotel's language. Prices are never invented.
 */
function BookDirect({ l, nights, c, base, onPatch }: { l: Lodging; nights: number; c: TripCtx; base: Base; onPatch: (p: Partial<Lodging>) => void }) {
  const { t, f } = useT();
  const [email, setEmail] = useState(l.email ?? "");
  const [open, setOpen] = useState(false);
  if (l.kind !== "hotel" && !l.officialUrl && !l.email) return null;
  const saving = directSaving(l.priceFrom, l.directPrice, nights);
  const portal = l.priceFrom && l.seenOn && !/ufficiale|official/i.test(l.seenOn) ? { name: siteName(l.seenOn), perNight: l.priceFrom } : undefined;
  const lang = hotelLang(base.place.country);
  const mail = directOfferMail({ lang, hotel: l.name, from: base.from, to: base.to, nights, party: c.party, room: l.sleeping, portal });
  return (
    <div className="mt-2 rounded bg-[#f3f6f8] px-2 py-1.5 text-xs">
      {l.directPrice ? (
        <p>
          <b>{t("Direct: {price}/night", { price: f.euro(l.directPrice) })}</b>
          {saving
            ? <span className="text-[#1d5e4a]"> · {t("saves ~{amount} for the stay", { amount: f.euro(saving) })}</span>
            : l.priceFrom ? <span className="text-muted"> · {t("no cheaper than {site}", { site: l.seenOn ? siteName(l.seenOn) : t("the portal") })}</span> : null}
        </p>
      ) : <p className="text-muted">{t("Booking direct is often cheaper or adds breakfast or free cancellation.")}</p>}
      {!open ? (
        <button className="mt-1 font-semibold text-blue2 underline" onClick={() => setOpen(true)}>{t("Ask the hotel for a direct offer")}</button>
      ) : (
        <div className="mt-1 space-y-1">
          <p className="text-muted">
            {portal
              ? t("A ready email in {language} with your dates, family and the {site} price. You send it from your own mail.", { language: t({ it: msg("Italian"), de: msg("German"), en: msg("English") }[lang]), site: portal.name })
              : t("A ready email in {language} with your dates and family. You send it from your own mail.", { language: t({ it: msg("Italian"), de: msg("German"), en: msg("English") }[lang]) })}
          </p>
          <div className="flex gap-1">
            <input className={`${inputCls} flex-1 py-1 text-xs`} placeholder={t("Hotel email")} value={email} onChange={(e) => setEmail(e.target.value)} />
            <a className={clsx("rounded-md border px-2 py-1 font-semibold", email.includes("@") ? "border-blue bg-blue text-white" : "pointer-events-none border-line text-muted")}
              href={email.includes("@") ? mailtoUrl(email, mail) : undefined}
              onClick={() => { if (email !== l.email) onPatch({ email }); }}>{t("Write email")}</a>
          </div>
          <details><summary className="cursor-pointer text-muted">{t("Preview")}</summary><pre className="mt-1 whitespace-pre-wrap font-sans">{mail.subject}{"\n\n"}{mail.body}</pre></details>
        </div>
      )}
    </div>
  );
}

/** Prefilled searches on the platforms: real availability and prices for these dates and this family. */
function PlatformButtons({ c, base }: { c: TripCtx; base: Base }) {
  const { t } = useT();
  const links = platformLinks({ place: base.place.country ? `${cityName(base.place.name)}, ${base.place.country}` : cityName(base.place.name), from: base.from, to: base.to, party: c.party });
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="text-muted">{t("Real prices for your dates:")}</span>
      {links.map((x) => (
        <a key={x.id} href={x.url} target="_blank" rel="noreferrer" className="rounded-md border border-line bg-white px-2 py-1 font-semibold hover:border-blue2">{t("Search on {site}", { site: x.label })} ↗</a>
      ))}
    </div>
  );
}

function Address({ l, near, onPatch }: { l: Lodging; near: string; onPatch: (p: Partial<Lodging>) => void }) {
  const { t } = useT();
  const [pending, start] = useTransition();
  const [missing, setMissing] = useState(false);
  return (
    <label className="mt-2 block text-xs">{t("Address")}
      <TextIn value={l.address} placeholder={t("Street and number")} onCommit={(v) => start(async () => {
        const address = v.trim();
        const p = address ? await geocodeAction(address, near) : null;
        setMissing(!!address && !p);
        onPatch(p ? { address, lat: p.lat, lng: p.lng } : { address });
      })} />
      {pending && <span className="text-muted">{t("Searching…")}</span>}
      {missing && <span className="text-hol">{t("Address saved, but not found: the map position is unchanged.")}</span>}
    </label>
  );
}

/** Addresses the family wants to be near: friends, a congress, a theme park, the station. */
function Spots({ base, onChange }: { base: Base; onChange: (s: Spot[]) => void }) {
  const { t } = useT();
  const spots = base.spots ?? [];
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [missing, setMissing] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="rounded-md bg-[#f3f6f8] p-2 text-xs">
      <b>{t("Places you want to be near")}</b>
      {spots.length > 0 && (
        <ul className="mt-1">
          {spots.map((s) => (
            <li key={s.id} className="flex items-center gap-2">📍 {s.name}
              <button className="text-muted hover:text-hol" onClick={() => onChange(spots.filter((x) => x.id !== s.id))}>{t("Remove")}</button>
            </li>
          ))}
        </ul>
      )}
      {spots.length < 10 && (
        <form className="mt-1 flex flex-wrap gap-2" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const p = await geocodeAction(address, base.place.name);
            if (!p) return setMissing(true);
            setMissing(false);
            onChange([...spots, { id: uid(), name: name.trim() || address.trim(), lat: p.lat, lng: p.lng }]);
            setName("");
            setAddress("");
          });
        }}>
          <input className={`${inputCls} max-w-40`} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder={t("Name (optional)")} />
          <input className={`${inputCls} max-w-64`} value={address} maxLength={120} onChange={(e) => setAddress(e.target.value)} placeholder={t("Address or place")} />
          <Button disabled={pending || !address.trim()}>{pending ? t("Searching…") : t("Add place")}</Button>
          {missing && <span className="text-hol">{t("Place not found: try adding the city or the country.")}</span>}
        </form>
      )}
      {spots.length > 0 && <p className="mt-1 text-muted">{t("Distances are in a straight line.")}</p>}
    </div>
  );
}

function ManualLodging({ near, onAdd }: { near: string; onAdd: (l: Lodging) => void }) {
  const { t } = useT();
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [url, setUrl] = useState("");
  const [pending, start] = useTransition();
  return (
    <form className="flex flex-wrap gap-2" onSubmit={(e) => {
      e.preventDefault();
      if (!name.trim() || (url && !/^https?:\/\//.test(url))) return;
      start(async () => {
        // With no address the name itself often finds the hotel.
        const p = await geocodeAction(address.trim() || name.trim(), near);
        onAdd({ id: uid(), name: name.trim(), url: url.trim(), kind: "hotel", address: address.trim() || undefined, lat: p?.lat, lng: p?.lng, seenAt: new Date().toISOString().slice(0, 10) });
        setName("");
        setAddress("");
        setUrl("");
      });
    }}>
      <input className={`${inputCls} max-w-56`} placeholder={t("Lodging you found yourself")} value={name} onChange={(e) => setName(e.target.value)} />
      <input className={`${inputCls} max-w-64`} placeholder={t("Address")} maxLength={120} value={address} onChange={(e) => setAddress(e.target.value)} />
      <input className={`${inputCls} max-w-56`} placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
      <Button disabled={pending || !name.trim()}>{pending ? t("Searching…") : t("Add")}</Button>
    </form>
  );
}
