"use client";
import clsx from "clsx";
import { Card } from "@/components/ui";
import { useT } from "@/i18n/client";
import { msg } from "@/i18n/core";
import { missingChoices } from "@/domain/trips/status";
import { STATUS_ORDER } from "@/domain/trips/types";
import { STATUS_LABEL } from "@/lib/format";
import type { TripCtx } from "./trip-view";

/** Where the trip stands: above the tabs, because it concerns the whole trip. */
export function TripStatusBar({ c }: { c: TripCtx }) {
  const { t: tr } = useT();
  const t = c.trip;
  const cur = STATUS_ORDER.indexOf(t.status);
  const missing = missingChoices(t).map((m) => tr(m === "transport" ? msg("how to get there") : msg("where to sleep")));
  const open = t.bookings.filter((b) => b.status !== "prenotato").length;
  const why = {
    idea: tr("Still an idea: the destination is not decided."),
    scelto: tr("Destination chosen, nothing planned yet."),
    in_pianificazione: missing.length ? tr("Still to choose: {list}.", { list: missing.join(", ") }) : tr("You are still planning."),
    pianificato: !t.bookings.length ? tr("Everything is chosen. Prepare the booking checklist.") : open ? tr("Everything is chosen. Still to book: {n}.", { n: open }) : tr("Everything is chosen."),
    prenotato: tr("Everything on the checklist is booked."),
    fatto: tr("The trip is over."),
  }[t.status];
  return (
    <Card className="flex flex-wrap items-center gap-2 p-3">
      <h3 className="mr-1 text-sm font-bold">{tr("Trip status")}</h3>
      <div className="flex flex-wrap gap-1">
        {STATUS_ORDER.map((s, i) => (
          <button key={s} onClick={() => c.update({ status: s, statusManual: true })}
            className={clsx("rounded-md border px-2.5 py-1 text-[13px] font-semibold", i === cur ? "border-blue bg-blue text-white" : i < cur ? "border-green bg-green-soft text-[#1d5e4a]" : "border-line bg-white text-muted")}>
            {tr(STATUS_LABEL[s])}
          </button>
        ))}
      </div>
      <p className="w-full text-xs text-muted">
        {why}
        {t.statusManual && <> {tr("Set by hand.")} <button className="font-semibold text-blue2 underline" onClick={() => c.update({ statusManual: false })}>{tr("Back to automatic")}</button></>}
      </p>
    </Card>
  );
}
