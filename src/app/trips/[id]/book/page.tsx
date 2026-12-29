import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/components/shell";
import { getT } from "@/i18n";
import { agentOn } from "@/server/agent/on";
import { requireHousehold } from "@/server/session";
import { BookingQueue } from "./queue";

export const maxDuration = 300;

export default async function BookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { household, store } = await requireHousehold(`/trips/${id}/book`);
  const trip = await store.getTrip(household.id, id);
  if (!trip) notFound();
  const { t } = await getT();
  return (
    <Shell>
      <div className="mx-auto max-w-2xl space-y-4 px-4 py-6">
        <p className="text-[13px]"><Link className="text-blue2 underline" href={`/trips/${trip.id}?tab=bookings`}>{trip.title}</Link></p>
        <h1 className="text-2xl font-extrabold">{t("Book one thing at a time")}</h1>
        <p className="text-[13px] text-muted">{t("You book and pay on the provider’s site. Roamly never books or pays for you.")}</p>
        <BookingQueue
          trip={trip}
          agentOn={(await agentOn(store, household.id))}
          home={household.homeCity}
          party={{ adults: household.adults.length, childAges: household.children.map((c) => Math.max(0, trip.year - c.birthYear)) }}
        />
      </div>
    </Shell>
  );
}
