"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { changeTripDatesAction, previewTripDatesAction, type DatesImpact } from "@/app/trips/actions";
import { Button, Card, inputCls, Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import type { TripCtx } from "./trip-view";

/** Change the trip's dates: preview leave, school days and what breaks, then apply. */
export function TripDates({ c }: { c: TripCtx }) {
  const { t: tr, f: fm } = useT();
  const t = c.trip;
  const [from, setFrom] = useState(t.from);
  const [to, setTo] = useState(t.to);
  const [impact, setImpact] = useState<DatesImpact | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const changed = from !== t.from || to !== t.to;

  const preview = (f: string, tt: string) => {
    setFrom(f); setTo(tt); setImpact(null); setError(null);
    if (f === t.from && tt === t.to) return;
    start(async () => {
      const r = await previewTripDatesAction(t.id, f, tt);
      if ("error" in r) setError(r.error); else setImpact(r);
    });
  };
  const apply = () => start(async () => {
    const r = await changeTripDatesAction(t.id, from, to);
    if (!r.ok) { setError(r.error); return; }
    c.replace(r.trip);
    router.refresh(); // the header shows the dates too
    setImpact(null);
  });

  return (
    <Card className="p-4">
      <h3 className="mb-1 text-sm font-bold">{tr("Dates")}</h3>
      <p className="mb-3 text-xs text-muted">{fm.range(t.from, t.to)} · {tr("change them here: you will see leave days and school days before saving.")}</p>
      <div className="flex flex-wrap items-end gap-2 text-[13px]">
        <label><span className="mb-1 block font-semibold">{tr("Departure")}</span>
          <input type="date" className={`${inputCls} w-40`} value={from} onChange={(e) => e.target.value && preview(e.target.value, to)} /></label>
        <label><span className="mb-1 block font-semibold">{tr("Return")}</span>
          <input type="date" className={`${inputCls} w-40`} value={to} min={from} onChange={(e) => e.target.value && preview(from, e.target.value)} /></label>
        {changed && <Button variant="ghost" onClick={() => preview(t.from, t.to)}>{tr("Undo")}</Button>}
      </div>
      {error && <div className="mt-2"><Notice>{error}</Notice></div>}
      {impact && changed && (
        <div className="mt-3 space-y-2 text-[13px]">
          <p>
            <b>{impact.nights === 1 ? tr("1 night") : tr("{n} nights", { n: impact.nights })}</b>
            {impact.leave.map((l) => ` · ${l.name}: ${l.days === 1 ? tr("1 leave day") : tr("{n} leave days", { n: l.days })}`).join("")}
            {impact.schoolDaysMissed > 0
              ? <span className="font-semibold text-[#8a6500]"> · ⚠ {impact.schoolDaysMissed === 1 ? tr("1 school day lost") : tr("{n} school days lost", { n: impact.schoolDaysMissed })}</span>
              : ` · ${tr("no school days lost")}`}
          </p>
          {impact.warnings.map((w) => <Notice key={w}>{w}</Notice>)}
          <Button variant="primary" disabled={pending} onClick={apply}>{pending ? tr("Saving…") : tr("Save new dates")}</Button>
        </div>
      )}
    </Card>
  );
}
