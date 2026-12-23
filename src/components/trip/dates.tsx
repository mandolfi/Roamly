"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { changeTripDatesAction, previewTripDatesAction, type DatesImpact } from "@/app/viaggi/actions";
import { Button, Card, inputCls, Notice } from "@/components/ui";
import { fmtRange } from "@/lib/format";
import type { TripCtx } from "./trip-view";

/** Change the trip's dates: preview leave, school days and what breaks, then apply. */
export function TripDates({ c }: { c: TripCtx }) {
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
      <h3 className="mb-1 text-sm font-bold">Dates</h3>
      <p className="mb-3 text-xs text-muted">{fmtRange(t.from, t.to)} · change them here: you will see leave days and school days before saving.</p>
      <div className="flex flex-wrap items-end gap-2 text-[13px]">
        <label><span className="mb-1 block font-semibold">Departure</span>
          <input type="date" className={`${inputCls} w-40`} value={from} onChange={(e) => e.target.value && preview(e.target.value, to)} /></label>
        <label><span className="mb-1 block font-semibold">Return</span>
          <input type="date" className={`${inputCls} w-40`} value={to} min={from} onChange={(e) => e.target.value && preview(from, e.target.value)} /></label>
        {changed && <Button variant="ghost" onClick={() => preview(t.from, t.to)}>Undo</Button>}
      </div>
      {error && <div className="mt-2"><Notice>{error}</Notice></div>}
      {impact && changed && (
        <div className="mt-3 space-y-2 text-[13px]">
          <p>
            <b>{impact.nights} night{impact.nights === 1 ? "" : "s"}</b>
            {impact.leave.map((l) => ` · ${l.name}: ${l.days} leave day${l.days === 1 ? "" : "s"}`).join("")}
            {impact.schoolDaysMissed > 0 ? <span className="font-semibold text-[#8a6500]"> · ⚠ {impact.schoolDaysMissed} school day{impact.schoolDaysMissed > 1 ? "s" : ""} lost</span> : " · no school days lost"}
          </p>
          {impact.warnings.map((w) => <Notice key={w}>{w}</Notice>)}
          <Button variant="primary" disabled={pending} onClick={apply}>{pending ? "Saving…" : "Save new dates"}</Button>
        </div>
      )}
    </Card>
  );
}
