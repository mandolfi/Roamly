"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Compass, MapPin, Plus, Search, Sparkles } from "lucide-react";
import { Badge, DestinationPhoto, inputCls, labelCls, useApp } from "@/components/app-shell";
import { PageHero, PhotoEmptyState, SectionCard, SectionTitle, btnGhost } from "@/components/page-hero";
import { IMAGES } from "@/lib/images";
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
      <PageHero image={IMAGES.tuscany} size="md" eyebrow={<><Compass size={13} /> {t("navDiscovery")}</>}
        title={t("discoveryTitle")}
        subtitle={<>{t("discoverySub")} Crowd/cost ratings are editorial planning signals, not live data.</>}>
        <label className="block max-w-lg">
          <span className="sr-only">{t("alternatives")}</span>
          <span className="relative block">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-ink/65" size={18} />
            <input className="min-h-12 w-full rounded-full border-0 bg-white py-3 pl-11 pr-4 text-sm font-semibold text-ink shadow-lg outline-none placeholder:font-normal placeholder:text-ink/65 focus:ring-2 focus:ring-coral"
              value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Paris, Venice, Amsterdam…" />
          </span>
        </label>
      </PageHero>

      <SectionCard className="mt-6">
        <SectionTitle icon={<Sparkles size={17} />}>{t("alternatives")}</SectionTitle>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {alternatives.map((place) => (
            <article key={place.name} className="group overflow-hidden rounded-[1.75rem] border border-ink/5 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-soft">
              <DestinationPhoto name={place.name} className="h-44 w-full [&_img]:transition-transform [&_img]:duration-700 group-hover:[&_img]:scale-105" />
              <div className="p-5">
                <h3 className="flex items-center gap-1.5 text-lg font-extrabold tracking-tight"><MapPin size={16} className="shrink-0 text-coral" />{place.name} <span className="font-semibold text-ink/70">· {place.country}</span></h3>
                <p className="mt-1.5 text-sm leading-6 text-ink/80">{place.summary}</p>
                <div className="mt-3.5 flex flex-wrap gap-1.5">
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
          {alternatives.length === 0 && <div className="sm:col-span-2 lg:col-span-3"><PhotoEmptyState image={IMAGES.paris} title={t("empty")} /></div>}
        </div>
      </SectionCard>

      <section className="mt-10">
        <SectionTitle icon={<Compass size={17} />}>For your profile</SectionTitle>
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {recommended.map((place, idx) => {
            const links = buildResearchLinks({ destination: place.name, originCity: state.household.city, adults: state.household.adults.length, children: state.household.children.length, categories: ["flights", "trains", "hotels", "experiences"] });
            return (
              <article key={place.name} className={`group overflow-hidden rounded-[1.75rem] bg-white shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-xl ${idx === 0 ? "sm:col-span-2 lg:col-span-1" : ""}`}>
                <div className="relative"><DestinationPhoto name={place.name} className="h-56 w-full [&_img]:transition-transform [&_img]:duration-700 group-hover:[&_img]:scale-105" /><span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-extrabold text-ink backdrop-blur"><MapPin size={13} className="text-coral" />{place.country}</span></div>
                <div className="p-5">
                  <h3 className="text-xl font-extrabold tracking-tight">{place.name}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-ink/80">{place.summary}</p>
                  <p className="mt-2 text-xs font-semibold text-ocean">{(place.reasons ?? []).slice(0, 2).join(" · ")}</p>
                  <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold">
                    {links.map((link) => <a key={link.category} href={link.url} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center rounded-full bg-sand px-3 text-ocean transition hover:bg-sky">{link.label}</a>)}
                  </div>
                  <button className={`${btnGhost} mt-4`}
                    onClick={() => update((s) => ({ ...s, shortlist: [...s.shortlist, { id: newId("short"), category: "destination", label: place.name, url: links[0]?.url ?? "#", status: "shortlisted" }] }))}>
                    <Plus size={15} />{t("shortlist")}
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
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {catalog.map((place) => (
            <article key={place.name} className="group overflow-hidden rounded-[1.75rem] bg-white shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-xl">
              <DestinationPhoto name={place.name} className="h-32 w-full [&_img]:transition-transform [&_img]:duration-700 group-hover:[&_img]:scale-105" />
              <div className="p-5">
                <h3 className="flex items-center gap-1.5 font-extrabold tracking-tight"><MapPin size={15} className="shrink-0 text-coral" />{place.name}</h3>
                <p className="mt-0.5 text-xs font-semibold text-ink/70">{place.country} · {place.styles.join(", ")}</p>
                <p className="mt-2 text-xs leading-5 text-ink/80">{place.summary}</p>
                <div className="mt-3 flex flex-wrap gap-1.5"><Badge kind="estimate">Crowd {place.crowdLevel}/5</Badge><Badge kind="estimate">Cost {place.costLevel}/5</Badge></div>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-6 text-xs text-ink/70">Scores are transparent and profile-based. <Link href="/travel-profile" className="font-bold text-ocean">{t("travelProfileTitle")} →</Link></p>
      </section>
    </div>
  );
}
