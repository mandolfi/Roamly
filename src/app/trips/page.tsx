"use client";
import Link from "next/link";
import { CalendarDays, Download, Globe2, Luggage, MapPin, Sparkles, Trash2 } from "lucide-react";
import { downloadTripPdf, type PdfChild } from "@/domain/trips/pdf";
import { downloadKidsMissionPdf } from "@/domain/trips/pdf-kids";
import { Badge, DestinationPhoto, inputCls, labelCls, useApp } from "@/components/app-shell";
import { PageHero, PhotoEmptyState, SectionCard, SectionTitle, StatPill, btnOcean, btnPrimary } from "@/components/page-hero";
import { IMAGES } from "@/lib/images";
import { formatDate, formatEur } from "@/i18n/messages";
import { childAge, type TripMeta } from "@/lib/local-state";

const STATUSES: TripMeta["status"][] = ["planned", "booked", "completed", "cancelled"];
export default function TripsPage() {
  const { t, state, update, language } = useApp();
  const metaOf = (id: string): TripMeta => state.tripMeta[id] ?? { status: "planned", actualBudgetEur: 0, bookings: [], sharedWith: [] };
  const setMeta = (id: string, patch: Partial<TripMeta>) => update((s) => ({
    ...s, tripMeta: { ...s.tripMeta, [id]: { ...(s.tripMeta[id] ?? { status: "planned", actualBudgetEur: 0, bookings: [], sharedWith: [] }), ...patch } },
  }));
  const days = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1);
  const travelDays = state.trips.reduce((sum, trip) => sum + days(trip.startDate, trip.endDate), 0);
  const countries = [...new Set(state.trips.flatMap((trip) => trip.stops.map((s) => s.countryCode).filter(Boolean)))];
  const plannedCountries = [...new Set(state.trips.filter((trip) => metaOf(trip.id).status !== "completed").flatMap((trip) => trip.stops.map((s) => s.countryCode).filter(Boolean)))];
  const plannedCount = state.trips.filter((trip) => metaOf(trip.id).status === "planned" || metaOf(trip.id).status === "booked").length;
  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6">
      <PageHero image={IMAGES.family} size="md" eyebrow={<><Luggage size={13} /> {t("navTrips")}</>} title={t("myTrips")} subtitle={t("myTripsSub")}>
        <Link href="/year" className={btnPrimary}><Sparkles size={16} />{t("heroCta")}</Link>
      </PageHero>

      {state.trips.length > 0 && (
        <section className="mt-6 grid gap-4 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <div className="grid gap-3.5 sm:grid-cols-3">
              <StatPill tone="white" icon={<CalendarDays size={18} />} value={travelDays} label={t("travelDays")} />
              <StatPill tone="white" icon={<Globe2 size={18} />} value={countries.length} label={t("countriesVisited")} />
              <StatPill tone="white" icon={<Luggage size={18} />} value={plannedCount} label={t("plannedTrips")} />
            </div>
            <SectionCard>
              <SectionTitle icon={<Globe2 size={17} />}>Countries map</SectionTitle>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Badge kind="verified">Visited / in trips</Badge>
                {countries.length
                  ? countries.map((c) => <span key={c} className="rounded-full bg-moss px-3 py-1.5 text-xs font-extrabold text-leaf">{c}</span>)
                  : <span className="text-sm text-ink/75">{t("empty")}</span>}
              </div>
              {plannedCountries.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Badge kind="estimate">Planned</Badge>
                  {plannedCountries.map((c) => <span key={c} className="rounded-full bg-[#FFEFC4] px-3 py-1.5 text-xs font-extrabold text-[#8A5A00]">{c}</span>)}
                </div>
              )}
              <p className="mt-4 text-xs leading-5 text-ink/70">Country coverage is derived from your trip stops. Open a trip to see the interactive route map.</p>
            </SectionCard>
          </div>
          <section className="relative isolate overflow-hidden rounded-[1.75rem] bg-ink text-white shadow-soft">
            <div aria-hidden className="absolute inset-0 -z-10"><DestinationPhoto name="Beach" src={IMAGES.beach.src} alt={IMAGES.beach.alt} className="h-full w-full" /></div>
            <div aria-hidden className="absolute inset-0 -z-[5] bg-gradient-to-t from-abyss/75 via-abyss/35 to-transparent" />
            <div className="flex h-full flex-col justify-end p-6 sm:p-7">
              <h2 className="text-lg font-extrabold tracking-tight">{t("pricingTitle")}</h2>
              <p className="mt-2 text-sm leading-6 text-white/90">{t("firstTripFree")}. {t("additionalTrip")}.</p>
              <p className="mt-3 text-sm text-white/80">Detailed trips: <strong className="text-white">{state.trips.length}</strong> · Paid entitlements: <strong className="text-white">{state.paidEntitlements}</strong></p>
              <Link href="/year" className={`${btnPrimary} mt-5 self-start`}>{t("heroCta")}</Link>
            </div>
          </section>
        </section>
      )}

      {state.trips.length === 0 ? (
        <div className="mt-6">
          <PhotoEmptyState image={IMAGES.beach} title={t("empty")}>
            <Link href="/year" className={btnPrimary}>{t("heroCta")}</Link>
            <Link href="/discovery" className="inline-flex min-h-11 items-center rounded-full bg-white/15 px-5 text-sm font-bold text-white backdrop-blur-md transition hover:bg-white/25">{t("heroSecondary")}</Link>
          </PhotoEmptyState>
          <p className="mt-4 text-center text-sm text-ink/75">{t("pricingFree")} {t("pricingPaid")}</p>
        </div>
      ) : (
        <section className="mt-6 grid gap-5 md:grid-cols-2">
          {state.trips.map((trip) => {
            const meta = metaOf(trip.id);
            const pdfChildren: PdfChild[] = trip.travellers
              .filter((x) => x.ageBand === "child")
              .map((x) => {
                const child = state.household.children.find((c) => c.name === x.displayName);
                return { name: x.displayName, age: child ? childAge(child, Number(trip.startDate.slice(0, 4)) || state.year) : undefined };
              });
            const deadlines = meta.bookings.filter((b) => b.cancellationDeadline).sort((a, b) => (a.cancellationDeadline ?? "").localeCompare(b.cancellationDeadline ?? ""));
            return (
              <article key={trip.id} className="group overflow-hidden rounded-[1.75rem] bg-white shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-xl">
                <div className="relative overflow-hidden">
                  <DestinationPhoto name={trip.stops[0]?.name ?? trip.title} className="h-52 w-full [&_img]:transition-transform [&_img]:duration-700 group-hover:[&_img]:scale-105" />
                  <span className="absolute left-4 top-4"><Badge kind={meta.status === "completed" ? "verified" : meta.status === "cancelled" ? "neutral" : "estimate"}>{meta.status}</Badge></span>
                  <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-extrabold text-ink backdrop-blur"><CalendarDays size={13} className="text-ocean" />{days(trip.startDate, trip.endDate)} {t("daysAway").toLowerCase()}</span>
                </div>
                <div className="p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-extrabold tracking-tight">{trip.title}</h2>
                      <p className="mt-1 text-xs text-ink/75"><MapPin className="mr-1 inline" size={13} />{trip.stops.map((s) => s.name).join(" → ") || "—"}</p>
                      <p className="mt-1 text-xs font-semibold text-ocean"><CalendarDays className="mr-1 inline" size={13} />{formatDate(language, trip.startDate)} – {formatDate(language, trip.endDate)} · {days(trip.startDate, trip.endDate)} {t("daysAway").toLowerCase()}</p>
                    </div>
                    <span className="shrink-0 text-right"><strong className="block text-xl font-extrabold tracking-tight">{formatEur(language, trip.budgetEur)}</strong><span className="text-[11px] font-semibold uppercase tracking-wide text-ink/70">{t("estimatedCost")}</span></span>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <label className={labelCls}>{t("bookingStatus")}
                      <select className={inputCls} value={meta.status} onChange={(e) => setMeta(trip.id, { status: e.target.value as TripMeta["status"] })}>
                        {STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select></label>
                    <label className={labelCls}>{t("estimatedCost")}<input className={inputCls} readOnly value={formatEur(language, trip.budgetEur)} /></label>
                    <label className={labelCls}>{t("actualBudget")} (€)
                      <input type="number" min={0} className={inputCls} value={meta.actualBudgetEur} onChange={(e) => setMeta(trip.id, { actualBudgetEur: Math.max(0, Number(e.target.value)) })} /></label>
                  </div>
                  {deadlines.length > 0 && (
                    <ul className="mt-4 space-y-1 text-xs text-ink/80">
                      {deadlines.map((b) => <li key={b.id}>⏰ {t("cancellationDeadline")}: <strong>{b.label}</strong> — {formatDate(language, b.cancellationDeadline!)}</li>)}
                    </ul>
                  )}
                  {meta.bookings.length > 0 && (
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {meta.bookings.map((b) => (
                        <li key={b.id}><a href={b.url} target="_blank" rel="noreferrer" className="rounded-full bg-sand px-3 py-1.5 text-[11px] font-semibold text-ocean underline-offset-2 hover:underline">{b.category}: {b.label} ({b.status})</a></li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Link href="/trip" className={btnOcean}>{t("tripPlanner")}</Link>
                    <button className={btnPrimary} onClick={() => downloadTripPdf(trip, meta.bookings, { language })}><Download size={15} />{t("downloadPdf")}</button>
                    {pdfChildren.length > 0 && (
                      <button className={btnPrimary} onClick={() => downloadKidsMissionPdf(trip, pdfChildren, { language })}><Sparkles size={15} />{t("downloadMissionPdf")}</button>
                    )}
                    <button className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-red-50 px-5 text-sm font-bold text-red-700 transition hover:bg-red-100"
                      onClick={() => update((s) => ({ ...s, trips: s.trips.filter((x) => x.id !== trip.id) }))}><Trash2 size={13} />{t("remove")}</button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {state.shortlist.length > 0 && (
        <SectionCard className="mt-6">
          <SectionTitle icon={<Sparkles size={17} />}>{t("shortlist")}</SectionTitle>
          <ul className="mt-3 flex flex-wrap gap-2">
            {state.shortlist.map((b) => <li key={b.id}><a href={b.url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center rounded-full bg-sand px-4 text-xs font-bold text-ocean transition hover:bg-sky">{b.category}: {b.label}</a></li>)}
          </ul>
        </SectionCard>
      )}
    </div>
  );
}
