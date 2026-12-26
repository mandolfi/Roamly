"use client";
import clsx from "clsx";
import Link from "next/link";
import { Button, Card, inputCls } from "@/components/ui";
import { useT } from "@/i18n/client";
import { addDays } from "@/domain/calendar/dates";
import type { Booking, BookingKind } from "@/domain/trips/types";
import { DateIn, NumIn, TextIn, uid } from "./fields";
import { ReadConfirmation } from "./confirmation";
import { CalendarButtons } from "./calendar-buttons";
import { BOOKING_KIND } from "./meta";
import { LOCAL_ID } from "@/domain/trips/travel";
import { TravelHelp } from "./travel-help";
import type { TripCtx } from "./trip-view";

export function BookingsTab({ c }: { c: TripCtx }) {
  const { t: tr, f } = useT();
  const t = c.trip;
  const set = (id: string, patch: Partial<Booking>) => c.update({ bookings: t.bookings.map((b) => (b.id === id ? { ...b, ...patch } : b)) });
  const today = new Date().toISOString().slice(0, 10);
  const in14 = addDays(today, 14);

  const standard = () => {
    const rows: Booking[] = [];
    const has = (k: BookingKind) => t.bookings.some((b) => b.kind === k);
    if (!t.budget.useCar && !has("volo") && !has("treno")) rows.push({ id: uid(), kind: "treno", title: tr("Train or flight"), status: "da_prenotare", seenPrice: t.budget.transport || undefined });
    for (const b of t.bases) if (!t.bookings.some((x) => x.kind === "alloggio" && x.title.includes(b.place.name))) rows.push({ id: uid(), kind: "alloggio", title: tr("Lodging {place}", { place: b.place.name }), status: "da_prenotare" });
    if (!has("biglietti")) rows.push({ id: uid(), kind: "biglietti", title: tr("Tickets for museums / activities"), status: "da_prenotare" });
    if (!has("assicurazione")) rows.push({ id: uid(), kind: "assicurazione", title: tr("Travel insurance"), status: "da_prenotare" });
    c.update({ bookings: [...t.bookings, ...rows] });
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <h3 className="text-sm font-bold">{tr("Booking checklist")}</h3>
        <span className="text-xs text-muted">{tr("{done} of {n} booked", { done: t.bookings.filter((b) => b.status === "prenotato").length, n: t.bookings.length })}</span>
        <div className="ml-auto flex gap-2">
          {t.bookings.some((b) => b.status !== "prenotato") && <Link className="rounded-md border border-blue bg-blue px-3 py-1.5 text-[13px] font-semibold !text-white" href={`/trips/${t.id}/book`}>{tr("Book one at a time")}</Link>}
          {t.bookings.some((b) => b.status === "prenotato") && <a className="rounded-md border border-line px-3 py-1.5 text-[13px] font-semibold text-blue2" href={`/trips/${t.id}/confirmations`}>{tr("Download confirmations")}</a>}
          <Button onClick={standard}>{tr("Add the standard items")}</Button>
          <Button onClick={() => c.update({ bookings: [...t.bookings, { id: uid(), kind: "altro", title: tr("New item"), status: "da_prenotare" }] })}>+ {tr("Item")}</Button>
        </div>
      </div>
      {t.bookings.length === 0 && <p className="p-4 text-[13px] text-muted">{tr("Flight or train, car, each lodging, tickets, insurance: for each, the price seen, the real price, the confirmation and the free-cancellation deadline.")}</p>}
      <ul className="divide-y divide-line">
        {t.bookings.map((b) => {
          const soon = b.cancelBy && b.cancelBy >= today && b.cancelBy <= in14;
          return (
            <li key={b.id} className={clsx("grid gap-2 px-4 py-3 text-[13px] md:grid-cols-[auto_1fr]", b.status === "prenotato" && "bg-green-soft/30")}>
              <input type="checkbox" className="mt-2 h-4 w-4" checked={b.status === "prenotato"} onChange={(e) => set(b.id, { status: e.target.checked ? "prenotato" : "da_prenotare" })} aria-label={tr("Booked")} />
              <div className="grid gap-2 sm:grid-cols-4">
                <select className={inputCls} value={b.kind} onChange={(e) => set(b.id, { kind: e.target.value as BookingKind })}>
                  {Object.entries(BOOKING_KIND).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}
                </select>
                <TextIn className="sm:col-span-2 font-semibold" value={b.title} onCommit={(v) => v.trim() && set(b.id, { title: v.trim() })} />
                <TextIn value={b.dates} placeholder={tr("Dates")} onCommit={(v) => set(b.id, { dates: v || undefined })} />
                <label className="text-xs text-muted">{tr("Price seen")}<NumIn value={b.seenPrice} onCommit={(v) => set(b.id, { seenPrice: v })} /></label>
                <label className="text-xs text-muted">{tr("Real price")}<NumIn value={b.realPrice} onCommit={(v) => set(b.id, { realPrice: v })} /></label>
                <label className="text-xs text-muted">{tr("Confirmation no.")}<TextIn value={b.confirmation} onCommit={(v) => set(b.id, { confirmation: v || undefined })} /></label>
                <label className={clsx("text-xs", soon ? "font-bold text-hol" : "text-muted")}>{tr("Cancel by")}<DateIn value={b.cancelBy} onCommit={(v) => set(b.id, { cancelBy: v })} /></label>
                <label className="text-xs text-muted">{tr("From")}<DateIn value={b.on ?? (b.kind === "volo" || b.kind === "treno" ? t.from : undefined)} onCommit={(v) => set(b.id, { on: v })} /></label>
                <label className="text-xs text-muted">{tr("To")}<DateIn value={b.until ?? (b.kind === "volo" || b.kind === "treno" ? t.to : undefined)} onCommit={(v) => set(b.id, { until: v })} /></label>
                <label className="text-xs text-muted sm:col-span-2">{tr("Link")}<TextIn value={b.url} placeholder="https://…" onCommit={(v) => (v === "" || /^https?:\/\//.test(v)) && set(b.id, { url: v || undefined })} /></label>
                <label className="text-xs text-muted sm:col-span-2">{tr("Notes")}<TextIn value={b.note} placeholder={tr("e.g. ask the host…")} onCommit={(v) => set(b.id, { note: v || undefined })} /></label>
              </div>
              {b.bookFrom && b.status !== "prenotato" && (
                <p className={clsx("md:col-start-2 rounded px-2 py-1 text-xs", b.bookFrom <= today ? "bg-green-soft font-semibold text-[#1d5e4a]" : "bg-[#fff4d6] text-[#8a6500]")}>
                  {b.bookFrom <= today ? tr("Tickets are on sale: book now, the cheapest fares go first.") : tr("Tickets go on sale around {date}: book then for the best fares.", { date: f.date(b.bookFrom) })}
                </p>
              )}
              {(b.kind === "volo" || b.kind === "treno") && b.status !== "prenotato" && !b.id.startsWith(LOCAL_ID) && <div className="md:col-start-2"><TravelHelp c={c} b={b} /></div>}
              {b.status === "prenotato" && <div className="md:col-start-2"><CalendarButtons trip={t} booking={b} /></div>}
              {!b.confirmation && c.agentOn && (
                <details className="md:col-start-2">
                  <summary className="cursor-pointer text-xs font-semibold text-blue2">{tr("I have the confirmation: read it")}</summary>
                  <div className="mt-2"><ReadConfirmation tripId={t.id} bookingId={b.id} onSaved={c.replace} /></div>
                </details>
              )}
              <div className="md:col-start-2 flex justify-between text-xs">
                {b.url ? <a href={b.url} target="_blank" rel="noreferrer" className="text-blue2 underline">{tr("Open the link")}</a> : <span />}
                <button className="text-muted hover:text-hol" onClick={() => c.update({ bookings: t.bookings.filter((x) => x.id !== b.id) })}>{tr("Delete")}</button>
              </div>
            </li>
          );
        })}
      </ul>
      {t.bookings.length > 0 && (
        <div className="flex justify-end gap-6 border-t border-line px-4 py-2 text-[13px]">
          <span>{tr("Booked")}: <b>{f.euro(t.bookings.filter((b) => b.status === "prenotato").reduce((s, b) => s + (b.realPrice ?? b.seenPrice ?? 0), 0))}</b></span>
          <span>{tr("To book")}: <b>{f.euro(t.bookings.filter((b) => b.status === "da_prenotare").reduce((s, b) => s + (b.seenPrice ?? 0), 0))}</b></span>
        </div>
      )}
    </Card>
  );
}
