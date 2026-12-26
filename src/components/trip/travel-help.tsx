"use client";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { cityName } from "@/domain/trips/lodging";
import { transportLinks } from "@/domain/trips/transport";
import type { Booking } from "@/domain/trips/types";
import type { TripCtx } from "./trip-view";

/** Where to book a flight or train, and what to type there. */
export function TravelHelp({ c, b }: { c: TripCtx; b: Booking }) {
  const { t: tr, f } = useT();
  const t = c.trip;
  const [copied, setCopied] = useState(false);
  if (!c.home || !t.destination) return null;
  const from = c.home.name;
  const to = cityName(t.destination.name);
  const mode = b.kind === "volo" ? "aereo" : t.transportMode === "notte" ? "notte" : "treno";
  const out = b.on ?? t.from;
  const back = b.until ?? t.to;
  const kids = c.party.childAges;
  const who = `${tr("Adults: {n}", { n: c.party.adults })}${kids.length ? ` · ${tr("Children: {n} (ages {ages})", { n: kids.length, ages: kids.join(", ") })}` : ""}`;
  const summary = `${from} → ${to}, ${f.date(out)}\n${to} → ${from}, ${f.date(back)}\n${who}`;
  return (
    <div className="rounded bg-[#f3f6f8] px-2 py-1.5 text-xs">
      <p className="whitespace-pre-line">{summary}</p>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        {transportLinks(mode, { from, to, out, back, party: c.party }).map((x) => (
          <a key={x.label} href={x.url} target="_blank" rel="noreferrer" className="rounded-md border border-line bg-white px-2 py-1 font-semibold hover:border-blue2">{x.label} ↗</a>
        ))}
        <button className="font-semibold text-blue2 underline" onClick={() => void navigator.clipboard.writeText(summary).then(() => setCopied(true))}>{copied ? tr("Copied") : tr("Copy the details")}</button>
      </div>
    </div>
  );
}
