import Link from "next/link";
import { notFound } from "next/navigation";
import { PhotoHero } from "@/components/photo-hero";
import { RemoveTrip } from "@/components/remove-trip";
import { Shell } from "@/components/shell";
import { TripView } from "@/components/trip/trip-view";
import { STATUS_ORDER } from "@/domain/trips/types";
import { getT } from "@/i18n";
import { STATUS_LABEL, TYPE_LABEL } from "@/lib/format";
import { tripPhoto } from "@/lib/photos";
import { aiSettings } from "@/server/agent/settings";
import { agentOn } from "@/server/agent/on";
import { check } from "@/server/billing";
import { requireHousehold } from "@/server/session";

export const maxDuration = 300;

export default async function TripPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; plan?: string }> }) {
  const { id } = await params;
  const { tab, plan } = await searchParams;
  const { household, store } = await requireHousehold(`/trips/${id}`);
  const trip = await store.getTrip(household.id, id);
  if (!trip) notFound();
  const access = await check(store, household.id, "pdf", trip.year, trip.id);
  const planned = STATUS_ORDER.indexOf(trip.status) >= STATUS_ORDER.indexOf("pianificato");
  const home = household.homeLat != null && household.homeLng != null ? { lat: household.homeLat, lng: household.homeLng, name: household.homeCity } : null;
  const { t, f } = await getT();
  const btn = "rounded-md border border-white/60 px-2.5 py-1 text-[13px] font-semibold hover:bg-white/10";
  return (
    <Shell>
      <PhotoHero photo={tripPhoto(trip).url} credit={tripPhoto(trip).credit} height="h-40">
        <div>
          <p className="text-[13px] text-white/90"><Link href={`/year/${trip.year}`} className="underline">{t("Our {year}", { year: trip.year })}</Link> › <Link href="/trips" className="underline">{t("nav.trips")}</Link></p>
          <h1 className="text-2xl font-extrabold">{trip.title}</h1>
          <p className="text-[13px] text-white/90">{f.range(trip.from, trip.to)} {trip.year} · {t(TYPE_LABEL[trip.type])} · {t(STATUS_LABEL[trip.status])}{trip.destination ? ` · ${trip.destination.name}` : ""}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          {access.ok
            ? <Link className={btn} href={`/trips/${trip.id}/print`}>{t("Trip PDF")}</Link>
            : <Link className={btn} href="/pricing" title={t("With the Year Pass or the Single trip")}>{t("Trip PDF")} 🔒</Link>}
          {household.children.length > 0 && (
            planned && access.ok
              ? <Link className={btn} href={`/trips/${trip.id}/mission`}>{t("Kids’ Mission")}</Link>
              : <span className={`${btn} cursor-not-allowed opacity-60`} title={planned ? t("With the Year Pass or the Single trip") : t("Available once the trip is planned.")}>{t("Kids’ Mission")} 🔒</span>
          )}
        </div>
      </PhotoHero>
      {(await aiSettings(store, household.id)).mode === "claude" && (
        <div className="mx-auto max-w-7xl px-4 pt-3 text-[13px]">
          <p>{t("Ask your Claude, then reload this page:")}</p>
          <code className="block rounded-md border border-line bg-white px-2.5 py-1.5 text-xs select-all">{t("Plan the trip “{name}” in Roamly (trip id {id}).", { name: trip.title, id: trip.id })}</code>
        </div>
      )}
      <TripView
        trip={trip}
        initialTab={tab}
        openPlan={plan === "1"}
        rules={household.budgetRules}
        home={home}
        pass={access.pass}
        agentOn={(await agentOn(store, household.id))}
        people={trip.travellers.length || household.adults.length + household.children.length}
        homeCountry={household.regionCode.slice(0, 2)}
        party={{ adults: household.adults.length, childAges: household.children.map((c) => Math.max(0, trip.year - c.birthYear)) }}
      />
      <div className="mx-auto max-w-7xl px-4 pb-8 text-right">
        <RemoveTrip id={trip.id} title={trip.title} then="/trips" className="text-xs text-muted hover:text-hol" />
      </div>
    </Shell>
  );
}
