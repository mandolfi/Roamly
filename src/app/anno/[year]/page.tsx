import Link from "next/link";
import { notFound } from "next/navigation";
import { regionByCode } from "@/domain/calendar/regions";
import { PhotoHero } from "@/components/photo-hero";
import { Planner } from "@/components/planner/planner";
import { SummaryBar } from "@/components/planner/summary-bar";
import { Shell } from "@/components/shell";
import { Card, Notice } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { PHOTOS } from "@/lib/photos";
import { plannerData } from "@/server/planner";
import { requireHousehold } from "@/server/session";
import { FREE_SEARCHES } from "@/domain/billing";
import { agentEnabled } from "@/server/agent/core";
import { check } from "@/server/billing";

// The agent's destination search runs as a server action of this page.
export const maxDuration = 300;

export default async function YearPage({ params, searchParams }: { params: Promise<{ year: string }>; searchParams: Promise<{ p?: string }> }) {
  const year = Number((await params).year);
  const { p: openPeriod } = await searchParams;
  if (!Number.isInteger(year) || year < 2025 || year > 2035) notFound();
  const { household, store } = await requireHousehold(`/anno/${year}`);
  const [trips, searches, access] = await Promise.all([
    store.listTrips(household.id), store.listSearches(household.id, year), check(store, household.id, "destinationSearch", year),
  ]);
  const data = plannerData(household, year, trips, searches, {
    searchesLeft: access.pass ? null : Math.max(0, FREE_SEARCHES - access.searchesUsed), agent: agentEnabled(),
  });
  const region = regionByCode(household.regionCode);
  return (
    <Shell>
      <PhotoHero photo={PHOTOS.lake.url}>
        <div>
          <h1 className="text-2xl font-extrabold">Il nostro {year}</h1>
          <p className="text-[13px] text-white/90">{household.name} · {region?.name} · {household.adults.length + household.children.length} persone</p>
        </div>
        <div className="flex gap-1.5">
          {[year - 1, year, year + 1].map((y) => (
            <Link key={y} href={`/anno/${y}`} className={`rounded-md border px-2.5 py-1 text-[13px] font-semibold ${y === year ? "border-white bg-white !text-blue" : "border-white/50"}`}>{y}</Link>
          ))}
        </div>
      </PhotoHero>
      <div className="mx-auto max-w-7xl px-0 sm:px-4 sm:py-4">
        <Card className="overflow-hidden rounded-none sm:rounded-lg">
          <SummaryBar s={data.summary} annualBudget={household.annualBudget} />
          {(data.school?.missing || data.school?.unverified || data.deadlines.length > 0) && (
            <div className="space-y-2 border-b border-line p-3">
              {data.deadlines.map((d) => (
                <Notice key={d.tripId + d.title}>
                  Cancellazione gratuita fino al <b>{fmtDate(d.cancelBy)}</b>: {d.title} (<Link className="underline" href={`/viaggi/${d.tripId}`}>{d.tripTitle}</Link>)
                </Notice>
              ))}
              {data.school?.missing && (
                <Notice>
                  {data.school.coveredUntil
                    ? <>Le vacanze scolastiche dopo il <b>{fmtDate(data.school.coveredUntil)}</b> non sono ancora pubblicate per la tua regione.</>
                    : <>Le vacanze scolastiche {year} della tua regione non sono ancora disponibili.</>}{" "}
                  Puoi aggiungere le vostre vacanze cliccando i giorni nel calendario, o correggere le date nelle <Link className="underline" href="/famiglia">impostazioni della famiglia</Link>.
                </Notice>
              )}
              {data.school?.unverified && !data.school.missing && (
                <Notice tone="info">Date scolastiche da verificare con la delibera ufficiale ({data.school.sources.join(", ")}). Se una data non torna, correggila nelle <Link className="underline" href="/famiglia">impostazioni</Link>.</Notice>
              )}
            </div>
          )}
          <Planner data={data} initialPeriod={openPeriod} />
        </Card>
      </div>
    </Shell>
  );
}
