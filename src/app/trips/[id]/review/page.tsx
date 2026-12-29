import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/components/shell";
import { scenariosFor } from "@/domain/trips/plan";
import { getT } from "@/i18n";
import { agentOn } from "@/server/agent/on";
import { scenarioContext } from "@/server/scenario";
import { requireHousehold } from "@/server/session";
import { Review } from "./review";

export const maxDuration = 300;

export default async function ReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { household, store } = await requireHousehold(`/trips/${id}/review`);
  const trip = await store.getTrip(household.id, id);
  if (!trip) notFound();
  const { t, f } = await getT();
  const ctx = scenarioContext(household, trip.year);
  const scenario = ctx ? scenariosFor(trip, ctx).find((s) => s.mode === trip.transportMode) : undefined;
  return (
    <Shell>
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <p className="text-[13px]"><Link className="text-blue2 underline" href={`/trips/${trip.id}`}>{trip.title}</Link></p>
        <h1 className="text-2xl font-extrabold">{t("Review the plan")}</h1>
        <p className="text-[13px] text-muted">{f.range(trip.from, trip.to)} {trip.year}</p>
        <Review trip={trip} scenario={scenario} rules={household.budgetRules} agentOn={(await agentOn(store, household.id))} />
      </div>
    </Shell>
  );
}
