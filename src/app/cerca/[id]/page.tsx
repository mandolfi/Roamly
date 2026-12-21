import Link from "next/link";
import { notFound } from "next/navigation";
import { FREE_SEARCHES, TWEAKS_PER_SEARCH } from "@/domain/billing";
import { PhotoHero } from "@/components/photo-hero";
import { Shell } from "@/components/shell";
import { fmtRange, TYPE_LABEL } from "@/lib/format";
import { photoForType } from "@/lib/photos";
import { agentEnabled } from "@/server/agent/core";
import { check } from "@/server/billing";
import { requireHousehold } from "@/server/session";
import { SearchView } from "./search-view";

export const maxDuration = 300;

export default async function SearchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { household, store } = await requireHousehold(`/cerca/${id}`);
  const s = await store.getSearch(household.id, id);
  if (!s) notFound();
  const access = await check(store, household.id, "destinationSearch", s.year);
  const first = s.cards.length === 0 && s.discarded.length === 0;
  return (
    <Shell>
      <PhotoHero photo={photoForType(s.tripType).url}>
        <div>
          <p className="text-[13px] text-white/90"><Link href={`/anno/${s.year}`} className="underline">Il nostro {s.year}</Link> › Trova la meta</p>
          <h1 className="text-2xl font-extrabold">{s.variant.label}</h1>
          <p className="text-[13px] text-white/90">{fmtRange(s.variant.from, s.variant.to)} {s.year} · {TYPE_LABEL[s.tripType]} · partenza da {household.homeCity}</p>
        </div>
      </PhotoHero>
      <SearchView
        search={s}
        home={household.homeLat != null && household.homeLng != null ? { lat: household.homeLat, lng: household.homeLng, name: household.homeCity } : null}
        enabled={agentEnabled()}
        blocked={first && !access.ok}
        pass={access.pass}
        searchesLeft={Math.max(0, FREE_SEARCHES - access.searchesUsed)}
        turnsLeft={Math.max(0, (access.pass ? 30 : TWEAKS_PER_SEARCH) - s.turns)}
      />
    </Shell>
  );
}
