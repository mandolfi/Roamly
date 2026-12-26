"use client";
import clsx from "clsx";
import { Card } from "@/components/ui";
import { useT } from "@/i18n/client";
import { STATUS_ORDER } from "@/domain/trips/types";
import { STATUS_LABEL } from "@/lib/format";
import type { TripCtx } from "./trip-view";

/** Where the trip stands: above the tabs, because it concerns the whole trip. */
export function TripStatusBar({ c }: { c: TripCtx }) {
  const { t: tr } = useT();
  const t = c.trip;
  const cur = STATUS_ORDER.indexOf(t.status);
  return (
    <Card className="flex flex-wrap items-center gap-2 p-3">
      <h3 className="mr-1 text-sm font-bold">{tr("Trip status")}</h3>
      <div className="flex flex-wrap gap-1">
        {STATUS_ORDER.map((s, i) => (
          <button key={s} onClick={() => c.update({ status: s })}
            className={clsx("rounded-md border px-2.5 py-1 text-[13px] font-semibold", i === cur ? "border-blue bg-blue text-white" : i < cur ? "border-green bg-green-soft text-[#1d5e4a]" : "border-line bg-white text-muted")}>
            {tr(STATUS_LABEL[s])}
          </button>
        ))}
      </div>
      {t.status !== "idea" && t.bookings.every((b) => b.status !== "prenotato") && <p className="text-xs text-muted">{tr("Chosen, but nothing is booked yet.")}</p>}
    </Card>
  );
}
