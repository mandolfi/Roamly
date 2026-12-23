"use client";
import clsx from "clsx";
import { Button, Card, euro, inputCls } from "@/components/ui";
import { addDays } from "@/domain/calendar/dates";
import type { Booking, BookingKind } from "@/domain/trips/types";
import { fmtDate } from "@/lib/format";
import { DateIn, NumIn, TextIn, uid } from "./fields";
import { BOOKING_KIND } from "./meta";
import type { TripCtx } from "./trip-view";

export function BookingsTab({ c }: { c: TripCtx }) {
  const t = c.trip;
  const set = (id: string, patch: Partial<Booking>) => c.update({ bookings: t.bookings.map((b) => (b.id === id ? { ...b, ...patch } : b)) });
  const today = new Date().toISOString().slice(0, 10);
  const in14 = addDays(today, 14);

  const standard = () => {
    const rows: Booking[] = [];
    const has = (k: BookingKind) => t.bookings.some((b) => b.kind === k);
    if (!t.budget.useCar && !has("volo") && !has("treno")) rows.push({ id: uid(), kind: "treno", title: "Treno o volo", status: "da_prenotare", seenPrice: t.budget.transport || undefined });
    for (const b of t.bases) if (!t.bookings.some((x) => x.kind === "alloggio" && x.title.includes(b.place.name))) rows.push({ id: uid(), kind: "alloggio", title: `Alloggio ${b.place.name}`, status: "da_prenotare" });
    if (!has("biglietti")) rows.push({ id: uid(), kind: "biglietti", title: "Biglietti musei / attività", status: "da_prenotare" });
    if (!has("assicurazione")) rows.push({ id: uid(), kind: "assicurazione", title: "Assicurazione viaggio", status: "da_prenotare" });
    c.update({ bookings: [...t.bookings, ...rows] });
  };

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <h3 className="text-sm font-bold">Checklist delle prenotazioni</h3>
        <span className="text-xs text-muted">{t.bookings.filter((b) => b.status === "prenotato").length} di {t.bookings.length} prenotate</span>
        <div className="ml-auto flex gap-2">
          <Button onClick={standard}>Aggiungi le voci standard</Button>
          <Button onClick={() => c.update({ bookings: [...t.bookings, { id: uid(), kind: "altro", title: "Nuova voce", status: "da_prenotare" }] })}>+ Voce</Button>
        </div>
      </div>
      {t.bookings.length === 0 && <p className="p-4 text-[13px] text-muted">Volo o treno, auto, ogni alloggio, biglietti, assicurazione: per ciascuno costo visto, costo reale, conferma e data limite per cancellare.</p>}
      <ul className="divide-y divide-line">
        {t.bookings.map((b) => {
          const soon = b.cancelBy && b.cancelBy >= today && b.cancelBy <= in14;
          return (
            <li key={b.id} className={clsx("grid gap-2 px-4 py-3 text-[13px] md:grid-cols-[auto_1fr]", b.status === "prenotato" && "bg-green-soft/30")}>
              <input type="checkbox" className="mt-2 h-4 w-4" checked={b.status === "prenotato"} onChange={(e) => set(b.id, { status: e.target.checked ? "prenotato" : "da_prenotare" })} aria-label="Prenotato" />
              <div className="grid gap-2 sm:grid-cols-4">
                <select className={inputCls} value={b.kind} onChange={(e) => set(b.id, { kind: e.target.value as BookingKind })}>
                  {Object.entries(BOOKING_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <TextIn className="sm:col-span-2 font-semibold" value={b.title} onCommit={(v) => v.trim() && set(b.id, { title: v.trim() })} />
                <TextIn value={b.dates} placeholder="Date" onCommit={(v) => set(b.id, { dates: v || undefined })} />
                <label className="text-xs text-muted">Costo visto<NumIn value={b.seenPrice} onCommit={(v) => set(b.id, { seenPrice: v })} /></label>
                <label className="text-xs text-muted">Costo reale<NumIn value={b.realPrice} onCommit={(v) => set(b.id, { realPrice: v })} /></label>
                <label className="text-xs text-muted">Conferma n.<TextIn value={b.confirmation} onCommit={(v) => set(b.id, { confirmation: v || undefined })} /></label>
                <label className={clsx("text-xs", soon ? "font-bold text-hol" : "text-muted")}>Cancellare entro<DateIn value={b.cancelBy} onCommit={(v) => set(b.id, { cancelBy: v })} /></label>
                <label className="text-xs text-muted sm:col-span-2">Link<TextIn value={b.url} placeholder="https://…" onCommit={(v) => (v === "" || /^https?:\/\//.test(v)) && set(b.id, { url: v || undefined })} /></label>
                <label className="text-xs text-muted sm:col-span-2">Note<TextIn value={b.note} placeholder="es. da chiedere all'host…" onCommit={(v) => set(b.id, { note: v || undefined })} /></label>
              </div>
              {b.bookFrom && b.status !== "prenotato" && (
                <p className={clsx("md:col-start-2 rounded px-2 py-1 text-xs", b.bookFrom <= today ? "bg-green-soft font-semibold text-[#1d5e4a]" : "bg-[#fff4d6] text-[#8a6500]")}>
                  {b.bookFrom <= today ? "Tickets are on sale: book now, the cheapest fares go first." : `Tickets go on sale around ${fmtDate(b.bookFrom)}: book then for the best fares.`}
                </p>
              )}
              <div className="md:col-start-2 flex justify-between text-xs">
                {b.url ? <a href={b.url} target="_blank" rel="noreferrer" className="text-blue2 underline">Apri il link</a> : <span />}
                <button className="text-muted hover:text-hol" onClick={() => c.update({ bookings: t.bookings.filter((x) => x.id !== b.id) })}>Elimina</button>
              </div>
            </li>
          );
        })}
      </ul>
      {t.bookings.length > 0 && (
        <div className="flex justify-end gap-6 border-t border-line px-4 py-2 text-[13px]">
          <span>Prenotato: <b>{euro(t.bookings.filter((b) => b.status === "prenotato").reduce((s, b) => s + (b.realPrice ?? b.seenPrice ?? 0), 0))}</b></span>
          <span>Da prenotare: <b>{euro(t.bookings.filter((b) => b.status === "da_prenotare").reduce((s, b) => s + (b.seenPrice ?? 0), 0))}</b></span>
        </div>
      )}
    </Card>
  );
}
