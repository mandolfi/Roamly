"use client";
import { useState } from "react";
import { useT } from "@/i18n/client";
import { travelEnds } from "@/domain/trips/travel";
import { transportLinks } from "@/domain/trips/transport";
import type { Booking } from "@/domain/trips/types";
import type { TripCtx } from "./trip-view";

const oneWay = (from: string, to: string, date: string) => `https://www.google.com/travel/flights?${new URLSearchParams({ q: `One way flights from ${from} to ${to} on ${date}` })}`;

/** Where to book a flight or train, and what to type there. */
export function TravelHelp({ c, b }: { c: TripCtx; b: Booking }) {
  const { t: tr, f } = useT();
  const t = c.trip;
  const [copied, setCopied] = useState(false);
  if (!c.home || !t.destination) return null;
  const from = c.home.name;
  const { arrive, depart } = travelEnds(t);
  const mode = b.kind === "volo" ? "aereo" : t.transportMode === "notte" ? "notte" : "treno";
  const out = b.on ?? t.from;
  const back = b.until ?? t.to;
  const kids = c.party.childAges;
  const who = `${tr("Adults: {n}", { n: c.party.adults })}${kids.length ? ` · ${tr("Children: {n} (ages {ages})", { n: kids.length, ages: kids.join(", ") })}` : ""}`;
  const summary = `${from} → ${arrive}, ${f.date(out)}\n${depart} → ${from}, ${f.date(back)}\n${who}`;
  const search = (to: string) => transportLinks(mode, { from, to, out, back, party: c.party });
  // Different cities at the two ends: one search each way.
  const links = arrive === depart || mode !== "aereo" ? search(arrive) : [
    { label: `Google Flights: ${from} → ${arrive}`, url: oneWay(from, arrive, out) },
    { label: `Google Flights: ${depart} → ${from}`, url: oneWay(depart, from, back) },
  ];
  return (
    <div className="rounded bg-[#f3f6f8] px-2 py-1.5 text-xs">
      <p className="whitespace-pre-line">{summary}</p>
      <div className="mt-1 flex flex-wrap items-center gap-1.5">
        {links.map((x) => (
          <a key={x.label} href={x.url} target="_blank" rel="noreferrer" className="rounded-md border border-line bg-white px-2 py-1 font-semibold hover:border-blue2">{x.label} ↗</a>
        ))}
        <button className="font-semibold text-blue2 underline" onClick={() => void navigator.clipboard.writeText(summary).then(() => setCopied(true))}>{copied ? tr("Copied") : tr("Copy the details")}</button>
      </div>
    </div>
  );
}
