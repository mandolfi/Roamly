"use client";
import clsx from "clsx";
import { Card, Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import { diffDays, rangeDays } from "@/domain/calendar/dates";
import { roadKmEstimate } from "@/domain/geo";
import { tripTotals } from "@/domain/trips/totals";
import { STATUS_ORDER } from "@/domain/trips/types";
import { STATUS_LABEL } from "@/lib/format";
import { TripDates } from "./dates";
import { HowWeGetThere } from "./transport";
import { NumIn } from "./fields";
import type { TripCtx } from "./trip-view";

export function Overview({ c }: { c: TripCtx }) {
  const { t: tr, f } = useT();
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
        <h3 className="mb-2 text-sm font-bold">{tr("Trip status")}</h3>
        <div className="flex flex-wrap gap-1">
          {STATUS_ORDER.map((s, i) => {
            const cur = STATUS_ORDER.indexOf(t.status);
            return (
              <button key={s} onClick={() => c.update({ status: s })}
                className={clsx("rounded-md border px-2.5 py-1 text-[13px] font-semibold", i === cur ? "border-blue bg-blue text-white" : i < cur ? "border-green bg-green-soft text-[#1d5e4a]" : "border-line bg-white text-muted")}>
                {tr(STATUS_LABEL[s])}
              </button>
            );
          })}
        </div>
        {t.status !== "idea" && nothingBooked && <p className="mt-2 text-xs text-muted">{tr("Chosen, but nothing is booked yet.")}</p>}
      </Card>

      {deadlines.map((b) => (
        <Notice key={b.id}>{tr("Free cancellation until")} <b>{f.date(b.cancelBy!)}</b>: {b.title}</Notice>
      ))}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Num label={tr("People")} v={String(c.people)} />
        <Num label={tr("Days / nights")} v={`${days} / ${Math.max(0, days - 1)}`} />
        <Num label={tr("Rough budget")} v={f.euro(totals.planned)} />
        <Num label={totals.detailed != null ? tr("Detailed budget") : tr("Booked")} v={f.euro(totals.detailed ?? totals.booked)} />
      </div>

      <TripDates key={`${t.from}:${t.to}`} c={c} />

      <HowWeGetThere c={c} />

      <Card className="p-4">
        <h3 className="mb-1 text-sm font-bold">{tr("Rough budget")}</h3>
        <p className="mb-3 text-xs text-muted">{tr("Same rule as your spreadsheet: transport + car per day + fuel + lodging per night + spending per day. Change the rules in the family settings.")}</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-[13px]"><span className="mb-1 block font-semibold">{tr("Train / flight (total)")}</span>
            <NumIn value={t.budget.transport} onCommit={(v) => c.update({ budget: { ...t.budget, transport: v ?? 0 } })} /></label>
          <label className="text-[13px]"><span className="mb-1 block font-semibold">{tr("Km by car (return)")}</span>
            <NumIn value={t.budget.km} onCommit={(v) => c.update({ budget: { ...t.budget, km: v ?? 0 } })} />
            {oneWay != null && <span className="mt-1 block text-xs text-muted">{tr("Estimate from home: ~{km} km each way", { km: oneWay })}</span>}</label>
          <div className="space-y-1 text-[13px]">
            <label className="flex items-center gap-2"><input type="checkbox" checked={t.budget.useCar} onChange={(e) => c.update({ budget: { ...t.budget, useCar: e.target.checked } })} /> {tr("We take the car")}</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={t.budget.lodging} onChange={(e) => c.update({ budget: { ...t.budget, lodging: e.target.checked } })} /> {tr("We pay for lodging")}</label>
          </div>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 border-t border-line pt-3 text-[13px] sm:grid-cols-4">
          <dt className="text-muted">{tr("Booked")}</dt><dd className="font-semibold">{f.euro(totals.booked)}</dd>
          <dt className="text-muted">{tr("Still to book")}</dt><dd className="font-semibold">{f.euro(totals.toBook)}</dd>
        </dl>
      </Card>

      <Card className="p-4 text-[13px]">
        <h3 className="mb-2 text-sm font-bold">{tr("Next steps")}</h3>
        <ol className="list-decimal space-y-1 pl-5">
          {!t.destination && <li>{tr("Choose the destination (from the planner, with the agent or with your own idea).")}</li>}
          {(t.type === "roadtrip" || t.stops.length > 0) && t.stops.length === 0 && <li>{tr("Add the stops in Route.")}</li>}
          {t.bases.length === 0 && <li>{tr("Create the bases and choose the lodging.")}</li>}
          {t.pois.length === 0 && <li>{tr("Add what to see.")}</li>}
          {t.bookings.length === 0 && <li>{tr("Prepare the booking checklist.")}</li>}
          {STATUS_ORDER.indexOf(t.status) >= STATUS_ORDER.indexOf("pianificato") && t.bookings.some((b) => b.status === "da_prenotare") && <li>{tr("Complete the open bookings.")}</li>}
          {STATUS_ORDER.indexOf(t.status) >= STATUS_ORDER.indexOf("pianificato") && t.bookings.length > 0 && t.bookings.every((b) => b.status === "prenotato") && <li>{tr("Everything booked: download the trip PDF and have a good trip!")}</li>}
          {STATUS_ORDER.indexOf(t.status) < STATUS_ORDER.indexOf("pianificato") && <li>{tr("When the plan is ready, mark the trip as “Planned”: this unlocks the PDF and the kids’ Mission.")}</li>}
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
