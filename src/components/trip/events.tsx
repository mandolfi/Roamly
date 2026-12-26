"use client";
import { Card } from "@/components/ui";
import { useT } from "@/i18n/client";
import { travelTimes } from "@/domain/trips/travel";
import { cityName } from "@/domain/trips/lodging";
import { elsewhere } from "@/domain/trips/plan";
import type { TripCtx } from "./trip-view";

export function Events({ c }: { c: TripCtx }) {
  const { t: tr, f } = useT();
  const t = c.trip;
  if (!t.events?.length) return null;
  return (
    <Card className="p-4 text-[13px]">
      <h3 className="mb-1 text-sm font-bold">{tr("Events on your dates")}</h3>
      <ul className="space-y-1">
        {t.events.map((e) => (
          <li key={e.id} className="flex flex-wrap items-baseline gap-2">
            <b>{f.date(e.date)}</b>
            {(e.date === t.from || e.date === t.to) && <span className="rounded bg-[#fff4d6] px-1.5 text-[11px] font-semibold text-[#8a6500]">{e.date === t.from ? tr("arrival day, from about {time}", { time: travelTimes(t).arrive }) : tr("departure day, until about {time}", { time: travelTimes(t).leave })}</span>}<a className="text-blue2 underline" href={e.url} target="_blank" rel="noreferrer">{e.name}</a>
            {(() => { const b = elsewhere(t, e); return b && <span className="rounded bg-[#fde7e3] px-1.5 text-[11px] font-semibold text-hol">{tr("You are in {city} {range}: check the date", { city: cityName(b.place.name), range: f.range(b.from, b.to) })}</span>; })()}
            <span className="text-muted">{e.note}</span>
            <button className="ml-auto text-xs text-muted hover:text-hol" onClick={() => c.update({ events: t.events!.filter((x) => x.id !== e.id) })}>{tr("Remove")}</button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
