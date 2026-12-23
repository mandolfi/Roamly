import { notFound, redirect } from "next/navigation";
import { requireHousehold } from "@/server/session";

/** Old search links: the search now lives in the planner's side panel. */
export default async function SearchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { household, store } = await requireHousehold(`/search/${id}`);
  const s = await store.getSearch(household.id, id);
  if (!s) notFound();
  redirect(`/year/${s.year}?p=${encodeURIComponent(s.periodId)}`);
}
