"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Compass, Search } from "lucide-react";
import { Badge, Card, DestinationPhoto, inputCls, labelCls, useApp } from "@/components/app-shell";
import { DESTINATION_CATALOG, findAlternatives, recommendDestinations } from "@/domain/discovery/catalog";
import { buildResearchLinks } from "@/domain/research/links";
import { newId } from "@/lib/local-state";
import { profileSignals } from "@/lib/profile-signals";

export default function DiscoveryPage() {
  const { t, state, update } = useApp();
  const [query, setQuery] = useState("Paris");
  const [style, setStyle] = useState("");
  const signals = useMemo(() => profileSignals(state), [state]);
  const dummyOpportunity = useMemo(() => ({
    id: "discovery", title: "Discovery", startDate: `${state.year}-07-18`, endDate: `${state.year}-07-25`, calendarDays: 8,
    leaveByAdult: {}, schoolDaysClosed: 0, estimatedCostEur: 0, costConfidence: "rough" as const,
    includedAdultIds: [], includedChildIds: [], eventIds: [], explanation: [],
  }), [state.year]);
  const recommended = useMemo(() => recommendDestinations(dummyOpportunity, signals, 9), [dummyOpportunity, signals]);
  const alternatives = useMemo(() => (query.trim().length >= 2 ? findAlternatives(query.trim(), signals, 6) : []), [query, signals]);
  const catalog = DESTINATION_CATALOG.filter((d) => !style || d.styles.includes(style));
  const styles = [...new Set(DESTINATION_CATALOG.flatMap((d) => d.styles))].sort();
  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6">
      <h1 className="flex items-center gap-2 text-3xl font-extrabold tracking-tight"><Compass className="text-ocean" />{t("discoveryTitle")}</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-ink/60">{t("discoverySub")} Crowd/cost ratings are editorial planning signals, not live data.</p>

      <Card className="mt-6">
        <h2 className="font-extrabold">{t("alternatives")}</h2>
        <label className={`${labelCls} mt-3 max-w-md`}>Instead of…
          <span className="relative block"><Search className="absolute left-3 top-3 text-ink/35" size={16} />
            <input className={`${inputCls} pl-9`} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Paris, Venice, Amsterdam…" /></span>
        </label>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {alternatives.map((place) => (
            <article key={place.name} className="overflow-hidden rounded-3xl border border-ink/10">
              <DestinationPhoto name={place.name} className="h-32" />
              <div className="p-5">
                <h3 className="font-extrabold">{place.name} <span className="font-semibold text-ink/45">· {place.country}</span></h3>
                <p className="mt-1 text-sm leading-5 text-ink/60">{place.summary}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge kind="estimate">Crowd {place.crowdLevel}/5</Badge>
                  <Badge kind="estimate">Cost {place.costLevel}/5</Badge>
                  <Badge kind="neutral">Family {place.familyScore}/10</Badge>
                </div>
                <ul className="mt-3 list-disc space-y-1 pl-4 text-xs leading-5 text-ocean">
                  {(place.reasons ?? []).slice(0, 3).map((r) => <li key={r}>{r}</li>)}
                </ul>
              </div>
            </article>
          ))}
          {alternatives.length === 0 && <p className="text-sm text-ink/50">{t("empty")}</p>}
        </div>
      </Card>

      <section className="mt-10">
        <h2 className="text-2xl font-extrabold tracking-tight">For your profile</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recommended.map((place) => {
            const links = buildResearchLinks({ destination: place.name, originCity: state.household.city, adults: state.household.adults.length, children: state.household.children.length, categories: ["flights", "trains", "hotels", "experiences"] });
            return (
              <article key={place.name} className="overflow-hidden rounded-3xl bg-white shadow-soft">
                <DestinationPhoto name={place.name} className="h-40" />
                <div className="p-5">
                  <h3 className="font-extrabold">{place.name} <span className="font-semibold text-ink/45">· {place.country}</span></h3>
                  <p className="mt-1 text-sm leading-5 text-ink/60">{place.summary}</p>
                  <p className="mt-2 text-xs font-semibold text-ocean">{(place.reasons ?? []).slice(0, 2).join(" · ")}</p>
                  <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold">
                    {links.map((link) => <a key={link.category} href={link.url} target="_blank" rel="noreferrer" className="text-ocean underline-offset-2 hover:underline">{link.label}</a>)}
                  </div>
                  <button className="mt-4 rounded-full bg-sand px-4 py-2 text-xs font-bold"
                    onClick={() => update((s) => ({ ...s, shortlist: [...s.shortlist, { id: newId("short"), category: "destination", label: place.name, url: links[0]?.url ?? "#", status: "shortlisted" }] }))}>
                    + {t("shortlist")}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-2xl font-extrabold tracking-tight">Catalogue ({catalog.length})</h2>
          <label className={labelCls}>Style
            <select className={inputCls} value={style} onChange={(e) => setStyle(e.target.value)}>
              <option value="">All</option>{styles.map((s) => <option key={s}>{s}</option>)}
            </select></label>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {catalog.map((place) => (
            <article key={place.name} className="rounded-3xl bg-white p-5 shadow-soft">
              <h3 className="font-bold">{place.name}</h3>
              <p className="text-xs text-ink/50">{place.country} · {place.styles.join(", ")}</p>
              <p className="mt-2 text-xs leading-5 text-ink/60">{place.summary}</p>
              <div className="mt-3 flex flex-wrap gap-1.5"><Badge kind="estimate">Crowd {place.crowdLevel}/5</Badge><Badge kind="estimate">Cost {place.costLevel}/5</Badge></div>
            </article>
          ))}
        </div>
        <p className="mt-6 text-xs text-ink/45">Scores are transparent and profile-based. <Link href="/travel-profile" className="font-bold text-ocean">{t("travelProfileTitle")} →</Link></p>
      </section>
    </div>
  );
}
