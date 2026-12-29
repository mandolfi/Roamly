import Link from "next/link";
import { notFound } from "next/navigation";
import { regionByCode } from "@/domain/calendar/regions";
import { PhotoHero } from "@/components/photo-hero";
import { Planner } from "@/components/planner/planner";
import { SummaryBar } from "@/components/planner/summary-bar";
import { Shell } from "@/components/shell";
import { Card, Notice } from "@/components/ui";
import { getT } from "@/i18n";
import { rich } from "@/i18n/rich";
import { PHOTOS } from "@/lib/photos";
import { plannerData } from "@/server/planner";
import { loadTrips, requireHousehold } from "@/server/session";
import { FREE_SEARCHES } from "@/domain/billing";
import { agentOn } from "@/server/agent/on";
import { check } from "@/server/billing";

// The agent's destination search runs as a server action of this page.
export const maxDuration = 300;

export default async function YearPage({ params, searchParams }: { params: Promise<{ year: string }>; searchParams: Promise<{ p?: string }> }) {
  const year = Number((await params).year);
  const { p: openPeriod } = await searchParams;
  if (!Number.isInteger(year) || year < 2025 || year > 2035) notFound();
  const { household, store } = await requireHousehold(`/year/${year}`);
  const [trips, searches, access] = await Promise.all([
    loadTrips(household.id), store.listSearches(household.id, year), check(store, household.id, "destinationSearch", year),
  ]);
  const { t, f } = await getT();
  const data = plannerData(household, year, trips, searches, {
    searchesLeft: access.pass ? null : Math.max(0, FREE_SEARCHES - access.searchesUsed), agent: (await agentOn(store, household.id)),
  }, t);
  const region = regionByCode(household.regionCode);
  return (
    <Shell>
      <PhotoHero photo={PHOTOS.lake.url}>
        <div>
          <h1 className="text-2xl font-extrabold">{t("Our {year}", { year })}</h1>
          <p className="text-[13px] text-white/90">{household.name} · {region?.name} · {t("{n} people", { n: household.adults.length + household.children.length })}</p>
        </div>
        <div className="flex gap-1.5">
          {[year - 1, year, year + 1].map((y) => (
            <Link key={y} href={`/year/${y}`} className={`rounded-md border px-2.5 py-1 text-[13px] font-semibold ${y === year ? "border-white bg-white !text-blue" : "border-white/50"}`}>{y}</Link>
          ))}
        </div>
      </PhotoHero>
      <div className="mx-auto max-w-7xl px-0 sm:px-4 sm:py-4">
        <Card className="overflow-hidden rounded-none sm:rounded-lg">
          <SummaryBar s={data.summary} annualBudget={household.annualBudget} />
          <div className="flex flex-wrap gap-2 border-b border-line p-3">
            <Link className="inline-block rounded-md bg-blue px-3 py-1.5 text-[13px] font-semibold !text-white" href={`/year/${year}/plan`}>✨ {t("Propose my year")}</Link>
            <Link className="inline-block rounded-md border border-blue bg-white px-3 py-1.5 text-[13px] font-semibold !text-blue" href="/trips">🧳 {t("Our trips")} ({data.trips.length}) →</Link>
          </div>
          {(data.school?.missing || data.school?.unverified || data.deadlines.length > 0) && (
            <div className="space-y-2 border-b border-line p-3">
              {data.deadlines.map((d) => (
                <Notice key={d.tripId + d.title}>
                  {t("Free cancellation until")} <b>{f.date(d.cancelBy)}</b>: {d.title} (<Link className="underline" href={`/trips/${d.tripId}`}>{d.tripTitle}</Link>)
                </Notice>
              ))}
              {data.school?.missing && (
                <Notice>
                  {data.school.coveredUntil
                    ? t("School holidays after {date} are not published yet for your region.", { date: f.date(data.school.coveredUntil) })
                    : t("The {year} school holidays for your region are not available yet.", { year })}{" "}
                  {rich(t("You can add your holidays by clicking the days in the calendar, or correct the dates in the {link}."), {
                    link: <Link className="underline" href="/family">{t("family settings")}</Link>,
                  })}
                </Notice>
              )}
              {data.school?.unverified && !data.school.missing && (
                <Notice tone="info">
                  {t("School dates to check against the official calendar ({sources}).", { sources: data.school.sources.join(", ") })}{" "}
                  {rich(t("If a date is wrong, correct it in the {link}."), { link: <Link className="underline" href="/family">{t("settings")}</Link> })}
                </Notice>
              )}
            </div>
          )}
          <Planner data={data} initialPeriod={openPeriod} />
        </Card>
      </div>
    </Shell>
  );
}
