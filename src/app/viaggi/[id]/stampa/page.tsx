import { notFound, redirect } from "next/navigation";
import { PrintBar } from "@/components/print/print-bar";
import { euro } from "@/components/ui";
import { eachDay, rangeDays } from "@/domain/calendar/dates";
import { tripTotals } from "@/domain/trips/totals";
import { fmtDate, fmtDay, fmtRange, STATUS_LABEL, TYPE_LABEL } from "@/lib/format";
import { photoForType } from "@/lib/photos";
import { POI_CAT } from "@/components/trip/meta";
import { check } from "@/server/billing";
import { requireHousehold } from "@/server/session";

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-2 mt-5 border-b-2 border-blue pb-1 text-base font-extrabold text-blue">{children}</h2>;
}

export default async function TripPrint({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { household, store } = await requireHousehold(`/viaggi/${id}/stampa`);
  const t = await store.getTrip(household.id, id);
  if (!t) notFound();
  if (!(await check(store, household.id, "pdf", t.year, t.id)).ok) redirect(`/prezzi`);
  const tot = tripTotals(t, household.budgetRules);
  const days = rangeDays({ from: t.from, to: t.to });
  const people = household.adults.length + household.children.length;
  const booked = t.bookings.filter((b) => b.status === "prenotato").length;
  const statusLine = booked === 0 ? `${STATUS_LABEL[t.status]}, ma nulla è ancora prenotato` : `${STATUS_LABEL[t.status]} · ${booked} di ${t.bookings.length} prenotazioni fatte`;
  const photo = t.photoUrl ?? photoForType(t.type).url;
  const dates = eachDay(t.from, t.to);

  return (
    <div className="bg-bg text-[12px] leading-snug text-ink">
      <PrintBar back={`/viaggi/${t.id}`} />
      <section className="sheet">
        <div className="relative h-[110mm] overflow-hidden rounded-md bg-cover bg-center text-white" style={{ backgroundImage: `linear-gradient(180deg, rgba(11,79,108,.2), rgba(11,79,108,.85)), url("${photo}")` }}>
          <div className="absolute bottom-6 left-6 right-6">
            <div className="text-sm font-semibold uppercase tracking-wider">{household.name} · {TYPE_LABEL[t.type]}</div>
            <h1 className="text-4xl font-extrabold">{t.title}</h1>
            <div className="mt-1 text-base">{fmtRange(t.from, t.to)} {t.year}{t.destination ? ` · ${t.destination.name}` : ""}</div>
            <div className="mt-3 inline-block rounded-sm bg-white/90 px-2 py-1 text-xs font-bold text-blue">{statusLine}</div>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-4 gap-3">
          {[["Persone", String(people)], ["Notti", String(Math.max(0, days - 1))], ["Budget", euro(tot.detailed ?? tot.planned)], ["Prenotato", euro(tot.booked)]].map(([k, v]) => (
            <div key={k} className="rounded-md border border-line p-3"><div className="text-[10px] font-bold uppercase text-muted">{k}</div><div className="text-xl font-extrabold">{v}</div></div>
          ))}
        </div>
        <H>Il viaggio in una pagina</H>
        {t.stops.length > 0 && <p><b>Percorso:</b> {[household.homeCity, ...t.stops.map((s) => s.name), t.destination?.name].filter(Boolean).join(" → ")}</p>}
        {t.bases.map((b) => {
          const l = b.lodgings.find((x) => x.chosen);
          return <p key={b.id}><b>{b.place.name}</b> · {fmtRange(b.from, b.to)}{l ? ` · ${l.name}${l.priceTotal ? ` (${euro(l.priceTotal)})` : ""}` : " · alloggio da scegliere"}</p>;
        })}
        <div className="mt-4 grid grid-cols-2 gap-6">
          <div><H>Decisioni prese</H><ul className="list-disc pl-4">{t.decisions.map((d, i) => <li key={i}>{d}</li>)}{!t.decisions.length && <li className="text-muted">—</li>}</ul></div>
          <div><H>Ancora da decidere</H><ul className="list-disc pl-4">{t.openQuestions.map((d, i) => <li key={i}>{d}</li>)}{!t.openQuestions.length && <li className="text-muted">—</li>}</ul></div>
        </div>
      </section>

      <section className="sheet">
        <H>Prenotazioni</H>
        <table className="w-full border-collapse">
          <thead><tr className="text-left text-[10px] uppercase text-muted"><th className="w-6" /><th>Voce</th><th>Date</th><th>Costo</th><th>Cancellare entro</th><th>Conferma</th></tr></thead>
          <tbody>
            {t.bookings.map((b) => (
              <tr key={b.id} className="border-t border-line align-top">
                <td className="py-1.5"><span className="inline-block h-3.5 w-3.5 border border-ink text-center text-[10px] leading-3">{b.status === "prenotato" ? "✓" : ""}</span></td>
                <td className="py-1.5"><b>{b.title}</b>{b.url && <div className="break-all text-[10px] text-blue2">{b.url}</div>}{b.note && <div className="text-[10px] text-muted">{b.note}</div>}</td>
                <td>{b.dates}</td>
                <td>{b.realPrice != null ? euro(b.realPrice) : b.seenPrice != null ? `~${euro(b.seenPrice)}` : ""}</td>
                <td>{b.cancelBy ? fmtDate(b.cancelBy) : ""}</td>
                <td>{b.confirmation}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {t.bases.some((b) => b.lodgings.length) && <>
          <H>Alloggi considerati</H>
          {t.bases.map((b) => b.lodgings.map((l) => (
            <p key={l.id} className="mb-1"><b>{l.chosen ? "✓ " : ""}{l.name}</b> ({b.place.name}) · {l.priceTotal ? euro(l.priceTotal) : l.priceFrom ? `da ~${euro(l.priceFrom)}/notte` : "prezzo da vedere"}{l.seenAt ? `, visto il ${fmtDate(l.seenAt)}` : ""} · <span className="break-all text-blue2">{l.url}</span></p>
          )))}
        </>}
      </section>

      <section className="sheet">
        <H>Giorno per giorno</H>
        {dates.map((d, i) => {
          const day = t.days.find((x) => x.date === d);
          const pois = t.pois.filter((p) => p.day === i);
          const cost = day ? Object.values(day.costs).reduce<number>((s, x) => s + (x ?? 0), 0) : 0;
          return (
            <div key={d} className="mb-2 break-inside-avoid border-l-4 border-green pl-3">
              <div className="font-bold">Giorno {i + 1} · {fmtDay(d)}{day && [day.start, ...day.stops, day.end].some(Boolean) ? ` · ${[day.start, ...day.stops, day.end].filter(Boolean).join(" → ")}` : ""}</div>
              {day?.km ? <div className="text-muted">{day.km} km · {day.driveHours ?? "?"} h di guida</div> : null}
              {pois.length > 0 && <div>{pois.map((p) => `${p.name} (${POI_CAT[p.category].label.toLowerCase()})`).join(" · ")}</div>}
              {day?.note && <div className="text-muted">{day.note}</div>}
              {cost > 0 && <div className="text-muted">Costi previsti: {euro(cost)}</div>}
            </div>
          );
        })}
        {t.pois.some((p) => p.day == null) && <>
          <H>Altre idee</H>
          <p>{t.pois.filter((p) => p.day == null).map((p) => p.name).join(" · ")}</p>
        </>}
        <p className="mt-6 text-[10px] text-muted">Prezzi e disponibilità sono quelli visti alla data indicata: da riconfermare. Foto: {t.photoCredit ?? "Unsplash"}. Creato con Roamly.</p>
      </section>
    </div>
  );
}
