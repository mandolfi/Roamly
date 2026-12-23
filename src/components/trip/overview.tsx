"use client";
import clsx from "clsx";
import { Card, euro, Notice } from "@/components/ui";
import { diffDays, rangeDays } from "@/domain/calendar/dates";
import { roadKmEstimate } from "@/domain/geo";
import { tripTotals } from "@/domain/trips/totals";
import { STATUS_ORDER } from "@/domain/trips/types";
import { fmtDate, STATUS_LABEL } from "@/lib/format";
import { TripDates } from "./dates";
import { HowWeGetThere } from "./transport";
import { NumIn } from "./fields";
import type { TripCtx } from "./trip-view";

export function Overview({ c }: { c: TripCtx }) {
  const t = c.trip;
  const totals = tripTotals(t, c.rules);
  const days = rangeDays({ from: t.from, to: t.to });
  const today = new Date().toISOString().slice(0, 10);
  const deadlines = t.bookings.filter((b) => b.cancelBy && b.cancelBy >= today && diffDays(today, b.cancelBy) <= 21);
  const oneWay = c.home && t.destination ? roadKmEstimate(c.home, t.destination) : null;
  const nothingBooked = t.bookings.every((b) => b.status !== "prenotato");

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <h3 className="mb-2 text-sm font-bold">Stato del viaggio</h3>
        <div className="flex flex-wrap gap-1">
          {STATUS_ORDER.map((s, i) => {
            const cur = STATUS_ORDER.indexOf(t.status);
            return (
              <button key={s} onClick={() => c.update({ status: s })}
                className={clsx("rounded-md border px-2.5 py-1 text-[13px] font-semibold", i === cur ? "border-blue bg-blue text-white" : i < cur ? "border-green bg-green-soft text-[#1d5e4a]" : "border-line bg-white text-muted")}>
                {STATUS_LABEL[s]}
              </button>
            );
          })}
        </div>
        {t.status !== "idea" && nothingBooked && <p className="mt-2 text-xs text-muted">Scelto, ma nulla è ancora prenotato.</p>}
      </Card>

      {deadlines.map((b) => (
        <Notice key={b.id}>Cancellazione gratuita fino al <b>{fmtDate(b.cancelBy!)}</b>: {b.title}</Notice>
      ))}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Num label="Persone" v={String(c.people)} />
        <Num label="Giorni / notti" v={`${days} / ${Math.max(0, days - 1)}`} />
        <Num label="Budget di massima" v={euro(totals.planned)} />
        <Num label={totals.detailed != null ? "Budget dettagliato" : "Prenotato"} v={euro(totals.detailed ?? totals.booked)} />
      </div>

      <TripDates key={`${t.from}:${t.to}`} c={c} />

      <HowWeGetThere c={c} />

      <Card className="p-4">
        <h3 className="mb-1 text-sm font-bold">Budget di massima</h3>
        <p className="mb-3 text-xs text-muted">Stessa regola del tuo foglio: trasporto + auto al giorno + carburante + alloggio a notte + spese al giorno. Le regole si cambiano nelle impostazioni della famiglia.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-[13px]"><span className="mb-1 block font-semibold">Treno / volo (totale)</span>
            <NumIn value={t.budget.transport} onCommit={(v) => c.update({ budget: { ...t.budget, transport: v ?? 0 } })} /></label>
          <label className="text-[13px]"><span className="mb-1 block font-semibold">Km in auto (andata e ritorno)</span>
            <NumIn value={t.budget.km} onCommit={(v) => c.update({ budget: { ...t.budget, km: v ?? 0 } })} />
            {oneWay != null && <span className="mt-1 block text-xs text-muted">Stima da casa: ~{oneWay} km per tratta</span>}</label>
          <div className="space-y-1 text-[13px]">
            <label className="flex items-center gap-2"><input type="checkbox" checked={t.budget.useCar} onChange={(e) => c.update({ budget: { ...t.budget, useCar: e.target.checked } })} /> Usiamo l&apos;auto</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={t.budget.lodging} onChange={(e) => c.update({ budget: { ...t.budget, lodging: e.target.checked } })} /> Paghiamo l&apos;alloggio</label>
          </div>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 border-t border-line pt-3 text-[13px] sm:grid-cols-4">
          <dt className="text-muted">Prenotato</dt><dd className="font-semibold">{euro(totals.booked)}</dd>
          <dt className="text-muted">Ancora da prenotare</dt><dd className="font-semibold">{euro(totals.toBook)}</dd>
        </dl>
      </Card>

      <Card className="p-4 text-[13px]">
        <h3 className="mb-2 text-sm font-bold">Prossimi passi</h3>
        <ol className="list-decimal space-y-1 pl-5">
          {!t.destination && <li>Scegli la meta (dal planner, con l&apos;agente o con un&apos;idea tua).</li>}
          {(t.type === "roadtrip" || t.stops.length > 0) && t.stops.length === 0 && <li>Aggiungi le tappe nel percorso.</li>}
          {t.bases.length === 0 && <li>Crea le basi e scegli gli alloggi.</li>}
          {t.pois.length === 0 && <li>Aggiungi cosa vedere.</li>}
          {t.bookings.length === 0 && <li>Prepara la checklist delle prenotazioni.</li>}
          {STATUS_ORDER.indexOf(t.status) >= STATUS_ORDER.indexOf("pianificato") && t.bookings.some((b) => b.status === "da_prenotare") && <li>Completa le prenotazioni ancora aperte.</li>}
          {STATUS_ORDER.indexOf(t.status) >= STATUS_ORDER.indexOf("pianificato") && t.bookings.length > 0 && t.bookings.every((b) => b.status === "prenotato") && <li>Tutto prenotato: scarica il PDF del viaggio e buon viaggio!</li>}
          {STATUS_ORDER.indexOf(t.status) < STATUS_ORDER.indexOf("pianificato") && <li>Quando il piano è pronto, segna il viaggio come &quot;Pianificato&quot;: si sbloccano il PDF e la Missione per i bambini.</li>}
        </ol>
      </Card>
    </div>
  );
}

function Num({ label, v }: { label: string; v: string }) {
  return (
    <Card className="p-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className="text-lg font-extrabold tabular-nums">{v}</div>
    </Card>
  );
}
