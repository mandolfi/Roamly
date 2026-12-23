"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { ReadConfirmation } from "@/components/trip/confirmation";
import { CalendarButtons } from "@/components/trip/calendar-buttons";
import { NumIn, TextIn, DateIn } from "@/components/trip/fields";
import { Button, Card, Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { bookingQueue, later } from "@/domain/trips/queue";
import type { Party } from "@/domain/trips/lodging";
import type { Booking, Trip } from "@/domain/trips/types";
import { saveTripAction } from "../../actions";
import { bookingLinks } from "./links";

export function BookingQueue(p: { trip: Trip; home: string; party: Party; agentOn: boolean }) {
  const { t: tr, f } = useT();
  const [trip, setTrip] = useState(p.trip);
  const [booked, setBooked] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const today = new Date().toISOString().slice(0, 10);
  const q = bookingQueue(trip, today);
  const b = q.current;

  const set = (id: string, patch: Partial<Booking>) => {
    const bookings = trip.bookings.map((x) => (x.id === id ? { ...x, ...patch } : x));
    setTrip({ ...trip, bookings });
    start(async () => {
      const r = await saveTripAction(trip.id, { bookings });
      setError(r.ok ? null : r.error ?? tr("Could not save"));
    });
  };

  const just = trip.bookings.find((x) => x.id === booked && x.status === "prenotato");
  const people = p.party.adults + p.party.childAges.length;
  const where = b ? bookingLinks(b, trip, p.home, p.party) : null;
  return (
    <>
      {error && <Notice>{error}</Notice>}
      <p className="text-sm font-bold">{tr("{done} of {n} booked", { done: q.done, n: q.total })}</p>
      {just && (
        <Card className="space-y-2 p-4 text-[13px]">
          <p className="font-bold text-[#1d5e4a]">✅ {just.title}</p>
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="text-xs text-muted">{tr("Confirmation no.")}<TextIn value={just.confirmation} onCommit={(v) => set(just.id, { confirmation: v || undefined })} /></label>
            <label className="text-xs text-muted">{tr("Real price")}<NumIn value={just.realPrice} onCommit={(v) => set(just.id, { realPrice: v })} /></label>
            <label className="text-xs text-muted">{tr("Cancel by")}<DateIn value={just.cancelBy} onCommit={(v) => set(just.id, { cancelBy: v })} /></label>
          </div>
          <CalendarButtons trip={trip} booking={just} />
        </Card>
      )}
      {b && where ? (
        <Card className="space-y-3 p-5 text-[13px]">
          <h2 className="text-lg font-extrabold">{b.title}</h2>
          <p className="text-muted">
            {b.dates ?? (b.on ? f.range(b.on, b.until ?? b.on) : f.range(trip.from, trip.to))} · {tr("{n} people", { n: people })}
            {b.seenPrice ? ` · ~${f.euro(b.seenPrice)}` : ""}
          </p>
          {b.note && <p>{b.note}</p>}
          <div className="flex flex-wrap gap-2">
            {where.links.map((l) => <a key={l.url} className="rounded-md border border-blue bg-blue px-3 py-1.5 font-semibold !text-white" href={l.url} target="_blank" rel="noreferrer">{l.label} ↗</a>)}
            {where.mail && <a className="rounded-md border border-line px-3 py-1.5 font-semibold text-blue2" href={where.mail}>{tr("Write email")}</a>}
          </div>
          {p.agentOn && <details key={b.id} className="border-t border-line pt-3">
            <summary className="cursor-pointer font-semibold text-blue2">{tr("I have the confirmation: read it")}</summary>
            <div className="mt-2"><ReadConfirmation tripId={trip.id} bookingId={b.id} onSaved={(t) => { setTrip(t); setBooked(b.id); }} /></div>
          </details>}
          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            <Button variant="primary" onClick={() => { setBooked(b.id); set(b.id, { status: "prenotato", skipped: undefined, later: undefined }); }}>{tr("I booked it")}</Button>
            <Button onClick={() => { setBooked(null); set(b.id, { skipped: Date.now() }); }}>{tr("Skip")}</Button>
            <Button onClick={() => { setBooked(null); set(b.id, { later: later(today) }); }}>{tr("Later")}</Button>
          </div>
        </Card>
      ) : (
        <Card className="p-4 text-[13px]">
          {q.total === 0 ? tr("Nothing to book yet: accept a plan or add items in the bookings.") : q.waiting.length ? tr("Nothing to book today.") : tr("Everything is booked.")}
        </Card>
      )}
      {!!q.waiting.length && (
        <Card className="p-4 text-[13px]">
          <h3 className="mb-1 text-sm font-bold">{tr("Postponed")}</h3>
          <ul className="space-y-1">
            {q.waiting.map((w) => (
              <li key={w.booking.id} className="flex flex-wrap items-center gap-2">
                <span>{w.booking.title}</span>
                <span className="text-muted">{w.reason === "sale" ? tr("on sale around {date}", { date: f.date(w.until) }) : tr("until {date}", { date: f.date(w.until) })}</span>
                <button className="ml-auto text-xs text-blue2 underline" onClick={() => set(w.booking.id, { later: undefined, bookFrom: undefined })}>{tr("Book it now")}</button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Link className="inline-block text-[13px] text-blue2 underline" href={`/trips/${trip.id}?tab=bookings`}>{tr("Booking checklist")}</Link>
    </>
  );
}
