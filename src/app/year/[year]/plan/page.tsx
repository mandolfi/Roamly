import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/components/shell";
import { Card } from "@/components/ui";
import { getT } from "@/i18n";
import { rich } from "@/i18n/rich";
import { agentOn } from "@/server/agent/on";
import { check } from "@/server/billing";
import { loadTrips, requireHousehold } from "@/server/session";
import { proposalKey, proposalView, type YearProposal } from "@/server/year-proposal";
import { YearPlan } from "./year-plan";

export const maxDuration = 300;

export default async function PlanPage({ params }: { params: Promise<{ year: string }> }) {
  const year = Number((await params).year);
  if (!Number.isInteger(year) || year < 2025 || year > 2035) notFound();
  const { household, store } = await requireHousehold(`/year/${year}/plan`);
  const { t } = await getT();
  const [trips, proposal, access] = await Promise.all([
    loadTrips(household.id), store.kvGet<YearProposal>(proposalKey(household.id, year)), check(store, household.id, "tripPlanning", year),
  ]);
  return (
    <Shell>
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <p className="text-[13px]"><Link className="text-blue2 underline" href={`/year/${year}`}>{t("Our {year}", { year })}</Link></p>
        <h1 className="text-2xl font-extrabold">{t("Propose my year")}</h1>
        <p className="text-[13px] text-muted">{t("One trip per free period, within your leave and without missing school days. Nothing is created until you accept.")}</p>
        {!access.pass
          ? <Card className="p-4 text-[13px]">{rich(t("This is part of the {link}."), { link: <Link className="underline" href="/pricing">{t("Year Pass")}</Link> })}</Card>
          : <YearPlan year={year} view={proposalView(household, year, trips, proposal ?? { items: [], seen: [] }, t)} agentOn={(await agentOn(store, household.id))} />}
      </div>
    </Shell>
  );
}
