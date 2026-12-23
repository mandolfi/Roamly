import Link from "next/link";
import { notFound } from "next/navigation";
import { PhotoHero } from "@/components/photo-hero";
import { Shell } from "@/components/shell";
import { TripView } from "@/components/trip/trip-view";
import { STATUS_ORDER } from "@/domain/trips/types";
import { fmtRange, STATUS_LABEL, TYPE_LABEL } from "@/lib/format";
import { tripPhoto } from "@/lib/photos";
import { agentEnabled } from "@/server/agent/core";
import { check } from "@/server/billing";
import { requireHousehold } from "@/server/session";
import { deleteTripAction } from "../actions";

export const maxDuration = 300;

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { household, store } = await requireHousehold(`/viaggi/${id}`);
  const trip = await store.getTrip(household.id, id);
  if (!trip) notFound();
  const access = await check(store, household.id, "pdf", trip.year, trip.id);
  const planned = STATUS_ORDER.indexOf(trip.status) >= STATUS_ORDER.indexOf("pianificato");
  const home = household.homeLat != null && household.homeLng != null ? { lat: household.homeLat, lng: household.homeLng, name: household.homeCity } : null;
  const btn = "rounded-md border border-white/60 px-2.5 py-1 text-[13px] font-semibold hover:bg-white/10";
  return (
    <Shell>
      <PhotoHero photo={tripPhoto(trip).url} credit={tripPhoto(trip).credit} height="h-40">
        <div>
          <p className="text-[13px] text-white/90"><Link href={`/anno/${trip.year}`} className="underline">Il nostro {trip.year}</Link> › <Link href="/viaggi" className="underline">Viaggi</Link></p>
          <h1 className="text-2xl font-extrabold">{trip.title}</h1>
          <p className="text-[13px] text-white/90">{fmtRange(trip.from, trip.to)} {trip.year} · {TYPE_LABEL[trip.type]} · {STATUS_LABEL[trip.status]}{trip.destination ? ` · ${trip.destination.name}` : ""}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          {access.ok
            ? <Link className={btn} href={`/viaggi/${trip.id}/stampa`}>PDF del viaggio</Link>
            : <Link className={btn} href="/prezzi" title="Con il Pass Anno o il Viaggio singolo">PDF del viaggio 🔒</Link>}
          {household.children.length > 0 && (
            planned && access.ok
              ? <Link className={btn} href={`/viaggi/${trip.id}/missione`}>Missione bambini</Link>
              : <span className={`${btn} cursor-not-allowed opacity-60`} title={planned ? "Con il Pass Anno o il Viaggio singolo" : "Disponibile quando il viaggio è pianificato"}>Missione bambini 🔒</span>
          )}
        </div>
      </PhotoHero>
      <TripView
        trip={trip}
        rules={household.budgetRules}
        home={home}
        pass={access.pass}
        agentOn={agentEnabled()}
        people={trip.travellers.length || household.adults.length + household.children.length}
        homeCountry={household.regionCode.slice(0, 2)}
        party={{ adults: household.adults.length, childAges: household.children.map((c) => Math.max(0, trip.year - c.birthYear)) }}
      />
      <form action={deleteTripAction.bind(null, trip.id)} className="mx-auto max-w-7xl px-4 pb-8 text-right">
        <button className="text-xs text-muted hover:text-hol">Elimina questo viaggio</button>
      </form>
    </Shell>
  );
}
