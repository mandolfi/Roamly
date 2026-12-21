import Link from "next/link";
import { PhotoHero } from "@/components/photo-hero";
import { Shell } from "@/components/shell";
import { Card, euro, LinkButton, Pill } from "@/components/ui";
import { tripTotals } from "@/domain/trips/totals";
import { fmtRange, STATUS_LABEL, TYPE_LABEL } from "@/lib/format";
import { PHOTOS, photoForType } from "@/lib/photos";
import { requireHousehold } from "@/server/session";

export default async function TripsPage() {
  const { household, store } = await requireHousehold("/viaggi");
  const trips = (await store.listTrips(household.id)).sort((a, b) => a.from.localeCompare(b.from));
  const years = [...new Set(trips.map((t) => t.year))].sort();
  return (
    <Shell>
      <PhotoHero photo={PHOTOS.road.url}>
        <div><h1 className="text-2xl font-extrabold">I nostri viaggi</h1><p className="text-[13px] text-white/90">{trips.length} viaggi</p></div>
      </PhotoHero>
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-4">
        {trips.length === 0 && (
          <Card className="p-6 text-sm">
            Ancora nessun viaggio. Parti dal <Link className="underline" href="/anno">planner dell&apos;anno</Link>: scegli un periodo e crea il viaggio.
          </Card>
        )}
        {years.map((y) => (
          <section key={y}>
            <h2 className="mb-2 text-lg font-extrabold">{y}</h2>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {trips.filter((t) => t.year === y).map((t) => {
                const tot = tripTotals(t, household.budgetRules);
                return (
                  <Link key={t.id} href={`/viaggi/${t.id}`}>
                    <Card className="overflow-hidden hover:border-blue2">
                      <div className="h-20 bg-cover bg-center" style={{ backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0), rgba(11,79,108,.6)), url("${t.photoUrl ?? photoForType(t.type).url}")` }} />
                      <div className="p-3 text-[13px]">
                        <div className="flex items-center justify-between gap-2"><b className="text-sm">{t.title}</b><Pill tone={t.status === "prenotato" || t.status === "fatto" ? "green" : "blue"}>{STATUS_LABEL[t.status]}</Pill></div>
                        <div className="text-muted">{fmtRange(t.from, t.to)} · {TYPE_LABEL[t.type]}</div>
                        <div className="mt-1">Budget ~{euro(tot.detailed ?? tot.planned)} · prenotato {euro(tot.booked)}</div>
                      </div>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
        <LinkButton href="/anno" variant="primary">Pianifica dal calendario</LinkButton>
      </div>
    </Shell>
  );
}
