import Link from "next/link";
import { PhotoHero } from "@/components/photo-hero";
import { RemoveTrip } from "@/components/remove-trip";
import { Shell } from "@/components/shell";
import { Card, LinkButton, Pill } from "@/components/ui";
import { getT } from "@/i18n";
import { rich } from "@/i18n/rich";
import { tripTotals } from "@/domain/trips/totals";
import { STATUS_LABEL, TYPE_LABEL } from "@/lib/format";
import { PHOTOS, tripPhoto } from "@/lib/photos";
import { loadTrips, requireHousehold } from "@/server/session";

export default async function TripsPage() {
  const { household } = await requireHousehold("/trips");
  const trips = [...await loadTrips(household.id)].sort((a, b) => a.from.localeCompare(b.from));
  const { t: tr, f } = await getT();
  const years = [...new Set(trips.map((t) => t.year))].sort();
  return (
    <Shell>
      <PhotoHero photo={PHOTOS.road.url}>
        <div><h1 className="text-2xl font-extrabold">{tr("Our trips")}</h1><p className="text-[13px] text-white/90">{trips.length === 1 ? tr("1 trip") : tr("{n} trips", { n: trips.length })}</p></div>
      </PhotoHero>
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-4">
        {trips.length === 0 && (
          <Card className="p-6 text-sm">
            {rich(tr("No trips yet. Start from the {link}: choose a period and create the trip."), { link: <Link className="underline" href="/year">{tr("year planner")}</Link> })}
          </Card>
        )}
        {years.map((y) => (
          <section key={y}>
            <h2 className="mb-2 text-lg font-extrabold">{y}</h2>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {trips.filter((t) => t.year === y).map((t) => {
                const tot = tripTotals(t, household.budgetRules);
                return (
                  <Card key={t.id} className="flex flex-col overflow-hidden hover:border-blue2">
                    <Link href={`/trips/${t.id}`} className="block">
                      <div className="h-20 bg-cover bg-center" style={{ backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0), rgba(11,79,108,.6)), url("${tripPhoto(t, 600).url}")` }} />
                      <div className="p-3 text-[13px]">
                        <div className="flex items-center justify-between gap-2"><b className="text-sm">{t.title}</b><Pill tone={t.status === "prenotato" || t.status === "fatto" ? "green" : "blue"}>{tr(STATUS_LABEL[t.status])}</Pill></div>
                        <div className="text-muted">{f.range(t.from, t.to)} · {tr(TYPE_LABEL[t.type])}</div>
                        <div className="mt-1">{tr("Budget ~{budget} · booked {booked}", { budget: f.euro(tot.detailed ?? tot.planned), booked: f.euro(tot.booked) })}</div>
                      </div>
                    </Link>
                    <div className="mt-auto flex gap-2 px-3 pb-3">
                      <LinkButton href={`/trips/${t.id}?plan=1`} variant="primary">{tr("Plan trip")}</LinkButton>
                      <RemoveTrip id={t.id} title={t.title} />
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>
        ))}
        <LinkButton href="/year" variant="primary">{tr("Plan from the calendar")}</LinkButton>
      </div>
    </Shell>
  );
}
