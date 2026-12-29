"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Card, Notice } from "@/components/ui";
import { useT } from "@/i18n/client";
import type { BudgetRules } from "@/domain/household/types";
import { bookingList, extras, listCost } from "@/domain/trips/booking-list";
import { TOP_LODGINGS } from "@/domain/trips/plan";
import { lodgingTotal, nightsOf } from "@/domain/trips/lodging";
import { tripTotals } from "@/domain/trips/totals";
import type { Scenario } from "@/domain/trips/transport";
import type { Trip } from "@/domain/trips/types";
import { acceptPlanAction, moreLodgingAction } from "../../plan-actions";

export function Review(p: { trip: Trip; scenario?: Scenario; rules: BudgetRules; agentOn: boolean }) {
  const { t: tr, f } = useT();
  const router = useRouter();
  const [trip, setTrip] = useState(p.trip);
  const [lodging, setLodging] = useState<Record<string, string>>({});
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const picked = Object.fromEntries(trip.bases.map((b) => [b.id, lodging[b.id] ?? (b.lodgings.find((l) => l.chosen) ?? b.lodgings[0])?.id ?? ""]));
  const pick = { lodging: picked, extras: [...ticked] };
  const today = new Date().toISOString().slice(0, 10);
  let n = 0;
  const rows = bookingList(trip, p.scenario, pick, { t: tr, range: f.range, today, rules: p.rules }, () => `preview-${n++}`);
  const budget = tripTotals(trip, p.rules).planned;
  const total = listCost(rows);
  const paywall = tr("This is part of the {link}.", { link: tr("Year Pass or Single trip") });

  const run = (key: string, fn: () => ReturnType<typeof moreLodgingAction>, done: (t: Trip) => void) => {
    setBusy(key);
    setError(null);
    start(async () => {
      const r = await fn();
      if (r.ok) done(r.trip);
      else setError(r.error === "paywall" ? paywall : r.message ?? tr("The agent buttons are off. See how you use the AI in Account."));
      setBusy(null);
    });
  };

  return (
    <>
      {!!trip.days.length && (
        <Card className="p-4 text-[13px]">
          <h2 className="mb-2 text-sm font-bold">{tr("Itinerary")}</h2>
          <ul className="space-y-1">
            {trip.days.map((d) => <li key={d.date}><b>{f.day(d.date)}</b> {d.stops.join(" · ")} <span className="text-muted">{d.note}</span></li>)}
          </ul>
        </Card>
      )}
      {!!trip.pois.length && (
        <Card className="p-4 text-[13px]">
          <h2 className="mb-1 text-sm font-bold">{tr("What to see")}</h2>
          <p>{trip.pois.map((x) => x.name).join(" · ")}</p>
        </Card>
      )}
      {p.scenario && (
        <Card className="p-4 text-[13px]">
          <h2 className="mb-1 text-sm font-bold">{tr("How we get there")}</h2>
          <p>{p.scenario.lines.map((l) => `${l.label}: ${f.euro(l.amount)}`).join(" · ")}</p>
        </Card>
      )}
      {trip.bases.map((b) => {
        const chosen = b.lodgings.find((l) => l.id === picked[b.id]);
        const latest = b.lodgings.slice(-TOP_LODGINGS);
        const shown = chosen && !latest.includes(chosen) ? [chosen, ...latest] : latest;
        return (
          <Card key={b.id} className="space-y-2 p-4 text-[13px]">
            <h2 className="text-sm font-bold">{tr("Lodging {place}", { place: b.place.name })} · {f.range(b.from, b.to)}</h2>
            {shown.map((l) => {
              const cost = lodgingTotal(l, nightsOf(b.from, b.to));
              return (
                <label key={l.id} className="flex items-start gap-2 rounded-md border border-line p-2">
                  <input type="radio" name={`lodging-${b.id}`} className="mt-1" checked={picked[b.id] === l.id} onChange={() => setLodging({ ...lodging, [b.id]: l.id })} />
                  <span className="min-w-0 flex-1">
                    <b>{l.name}</b> {l.url && <a className="text-blue2 underline" href={l.url} target="_blank" rel="noreferrer">{tr("Link")}</a>}
                    <span className="block text-muted">{l.sleeping}</span>
                  </span>
                  {cost && <span className="font-bold">{cost.exact ? "" : "~"}{f.euro(cost.total)}</span>}
                </label>
              );
            })}
            <Button disabled={pending || !p.agentOn} onClick={() => run(b.id, () => moreLodgingAction(trip.id, b.id), setTrip)}>{busy === b.id ? tr("Searching…") : tr("Show 3 others")}</Button>
          </Card>
        );
      })}
      {!!extras(trip).length && (
        <Card className="p-4 text-[13px]">
          <h2 className="mb-1 text-sm font-bold">{tr("Tickets to book in advance?")}</h2>
          {extras(trip).map((e) => (
            <label key={e.key} className="flex items-center gap-2 py-0.5">
              <input type="checkbox" checked={ticked.has(e.key)} onChange={() => setTicked((s) => { const x = new Set(s); if (x.has(e.key)) x.delete(e.key); else x.add(e.key); return x; })} />
              <span>{e.title}{e.on ? ` (${f.date(e.on)})` : ""}</span>
            </label>
          ))}
        </Card>
      )}
      {error && <Notice>{error}</Notice>}
      <Card className="p-4 text-[13px]">
        <h2 className="mb-1 text-sm font-bold">{tr("Everything to book")}</h2>
        <ul className="divide-y divide-line">
          {rows.map((r) => <li key={r.id} className="flex justify-between gap-2 py-1"><span>{r.status === "prenotato" ? "✅ " : ""}{r.title}</span><span>{r.realPrice ?? r.seenPrice ? f.euro((r.realPrice ?? r.seenPrice)!) : "–"}</span></li>)}
        </ul>
        <p className={total > budget ? "mt-2 font-bold text-hol" : "mt-2 font-bold"}>{tr("To book: {total} · rough trip budget: {budget}", { total: f.euro(total), budget: f.euro(budget) })}</p>
        <Button variant="primary" className="mt-2" disabled={pending} onClick={() => run("accept", () => acceptPlanAction(trip.id, pick), () => router.push(`/trips/${trip.id}?tab=bookings`))}>{tr("Accept the plan")}</Button>
      </Card>
    </>
  );
}
