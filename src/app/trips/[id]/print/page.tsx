import { scheduled } from "@/domain/trips/day-plan";
import { hasRoadRoute, returnStopsOf } from "@/domain/trips/route";
import { notFound, redirect } from "next/navigation";
import { PrintBar } from "@/components/print/print-bar";
import { eachDay, rangeDays } from "@/domain/calendar/dates";
import { tripTotals } from "@/domain/trips/totals";
import { getT } from "@/i18n";
import { STATUS_LABEL, TYPE_LABEL } from "@/lib/format";
import { tripPhoto } from "@/lib/photos";
import { POI_CAT } from "@/components/trip/meta";
import { check } from "@/server/billing";
import { requireHousehold } from "@/server/session";

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 mt-5 border-b-2 border-blue pb-1 text-base font-extrabold text-blue">{children}</h2>;
}

export default async function TripPrint({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { household, store } = await requireHousehold(`/trips/${id}/print`);
  const t = await store.getTrip(household.id, id);
  if (!t) notFound();
  if (!(await check(store, household.id, "pdf", t.year, t.id)).ok) redirect(`/pricing`);
  const { t: tr, f } = await getT();
  const tot = tripTotals(t, household.budgetRules);
  const days = rangeDays({ from: t.from, to: t.to });
  const people = household.adults.length + household.children.length;
  const booked = t.bookings.filter((b) => b.status === "prenotato").length;
  const statusLine = booked === 0
    ? tr("{status}, but nothing is booked yet", { status: tr(STATUS_LABEL[t.status]) })
    : `${tr(STATUS_LABEL[t.status])} · ${tr("{done} of {n} booked", { done: booked, n: t.bookings.length })}`;
  const photo = tripPhoto(t).url;
  const dates = eachDay(t.from, t.to);

  return (
    <div className="bg-bg text-[12px] leading-snug text-ink">
      <PrintBar back={`/trips/${t.id}`} />
      <section className="sheet">
        <div className="relative h-[110mm] overflow-hidden rounded-md bg-cover bg-center text-white" style={{ backgroundImage: `linear-gradient(180deg, rgba(11,79,108,.2), rgba(11,79,108,.85)), url("${photo}")` }}>
          <div className="absolute bottom-6 left-6 right-6">
            <div className="text-sm font-semibold uppercase tracking-wider">{household.name} · {tr(TYPE_LABEL[t.type])}</div>
            <h1 className="text-4xl font-extrabold">{t.title}</h1>
            <div className="mt-1 text-base">{f.range(t.from, t.to)} {t.year}{t.destination ? ` · ${t.destination.name}` : ""}</div>
            <div className="mt-3 inline-block rounded-sm bg-white/90 px-2 py-1 text-xs font-bold text-blue">{statusLine}</div>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-4 gap-3">
          {[[tr("People"), String(people)], [tr("Nights"), String(Math.max(0, days - 1))], [tr("Budget"), f.euro(tot.detailed ?? tot.planned)], [tr("Booked"), f.euro(tot.booked)]].map(([k, v]) => (
            <div key={k} className="rounded-md border border-line p-3"><div className="text-[10px] font-bold uppercase text-muted">{k}</div><div className="text-xl font-extrabold">{v}</div></div>
          ))}
        </div>
        <H>{tr("The trip on one page")}</H>
        {hasRoadRoute(t) && t.stops.length > 0 && <p><b>{tr("Route")}:</b> {[household.homeCity, ...t.stops.map((s) => s.name), t.destination?.name, ...returnStopsOf(t).map((s) => s.name), household.homeCity].filter(Boolean).join(" → ")}</p>}
        {t.bases.map((b) => {
          const l = b.lodgings.find((x) => x.chosen);
          return <p key={b.id}><b>{b.place.name}</b> · {f.range(b.from, b.to)}{l ? ` · ${l.name}${l.priceTotal ? ` (${f.euro(l.priceTotal)})` : ""}` : ` · ${tr("lodging to choose")}`}</p>;
        })}
        <div className="mt-4 grid grid-cols-2 gap-6">
          <div><H>{tr("Decisions taken")}</H><ul className="list-disc pl-4">{t.decisions.map((d, i) => <li key={i}>{d}</li>)}{!t.decisions.length && <li className="text-muted">—</li>}</ul></div>
          <div><H>{tr("Still to decide")}</H><ul className="list-disc pl-4">{t.openQuestions.map((d, i) => <li key={i}>{d}</li>)}{!t.openQuestions.length && <li className="text-muted">—</li>}</ul></div>
        </div>
      </section>

      <section className="sheet">
        <H>{tr("Bookings")}</H>
        <table className="w-full border-collapse">
          <thead><tr className="text-left text-[10px] uppercase text-muted"><th className="w-6" /><th>{tr("Item")}</th><th>{tr("Dates")}</th><th>{tr("Cost")}</th><th>{tr("Cancel by")}</th><th>{tr("Confirmation")}</th></tr></thead>
          <tbody>
            {t.bookings.map((b) => (
              <tr key={b.id} className="border-t border-line align-top">
                <td className="py-1.5"><span className="inline-block h-3.5 w-3.5 border border-ink text-center text-[10px] leading-3">{b.status === "prenotato" ? "✓" : ""}</span></td>
                <td className="py-1.5"><b>{b.title}</b>{b.url && <div className="break-all text-[10px] text-blue2">{b.url}</div>}{b.note && <div className="text-[10px] text-muted">{b.note}</div>}</td>
                <td>{b.dates}</td>
                <td>{b.realPrice != null ? f.euro(b.realPrice) : b.seenPrice != null ? `~${f.euro(b.seenPrice)}` : ""}</td>
                <td>{b.cancelBy ? f.date(b.cancelBy) : ""}</td>
                <td>{b.confirmation}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {t.bases.some((b) => b.lodgings.length) && <>
          <H>{tr("Lodging considered")}</H>
          {t.bases.map((b) => b.lodgings.map((l) => (
            <p key={l.id} className="mb-1"><b>{l.chosen ? "✓ " : ""}{l.name}</b> ({b.place.name}) · {l.priceTotal ? f.euro(l.priceTotal) : l.priceFrom ? tr("from ~{price}/night", { price: f.euro(l.priceFrom) }) : tr("price to check")}{l.seenAt ? `, ${tr("seen {date}", { date: f.date(l.seenAt) })}` : ""} · <span className="break-all text-blue2">{l.url}</span></p>
          )))}
        </>}
      </section>

      <section className="sheet">
        <H>{tr("Day by day")}</H>
        {dates.map((d, i) => {
          const day = t.days.find((x) => x.date === d);
          const pois = scheduled(t).filter((p) => p.day === i);
          const cost = day ? Object.values(day.costs).reduce<number>((s, x) => s + (x ?? 0), 0) : 0;
          return (
            <div key={d} className="mb-2 break-inside-avoid border-l-4 border-green pl-3">
              <div className="font-bold">{tr("Day {n}", { n: i + 1 })} · {f.day(d)}{day && [day.start, ...day.stops, day.end].some(Boolean) ? ` · ${[day.start, ...day.stops, day.end].filter(Boolean).join(" → ")}` : ""}</div>
              {day?.km ? <div className="text-muted">{day.km} km · {tr("{h} h driving", { h: day.driveHours ?? "?" })}</div> : null}
              {pois.length > 0 && <div>{pois.map((p) => `${p.name} (${tr(POI_CAT[p.category].label).toLowerCase()})`).join(" · ")}</div>}
              {day?.note && <div className="text-muted">{day.note}</div>}
              {cost > 0 && <div className="text-muted">{tr("Expected costs: {amount}", { amount: f.euro(cost) })}</div>}
            </div>
          );
        })}
        {scheduled(t).some((p) => p.day == null) && <>
          <H>{tr("Other ideas")}</H>
          <p>{scheduled(t).filter((p) => p.day == null).map((p) => p.name).join(" · ")}</p>
        </>}
        <p className="mt-6 text-[10px] text-muted">{tr("Prices and availability are those seen on the date shown: confirm them again. Photo: {credit}. Made with Roamly.", { credit: t.photoCredit ?? "Unsplash" })}</p>
      </section>
    </div>
  );
}
