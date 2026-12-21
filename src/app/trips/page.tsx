"use client";
import Link from "next/link";
import { CalendarDays, MapPin, Trash2 } from "lucide-react";
import { Badge, Card, DestinationPhoto, inputCls, labelCls, useApp } from "@/components/app-shell";
import { formatDate, formatEur } from "@/i18n/messages";
import type { TripMeta } from "@/lib/local-state";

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
  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6">
      <h1 className="text-3xl font-extrabold tracking-tight">{t("myTrips")}</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/60">{t("myTripsSub")}</p>
      <section className="mt-6 grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: t("travelDays"), value: travelDays },
            { label: t("countriesVisited"), value: countries.length },
            { label: t("plannedTrips"), value: state.trips.filter((trip) => metaOf(trip.id).status === "planned" || metaOf(trip.id).status === "booked").length },
          ].map((stat) => <Card key={stat.label} className="!p-5"><div className="text-3xl font-extrabold">{stat.value}</div><div className="mt-1 text-xs font-semibold text-ink/50">{stat.label}</div></Card>)}
          <Card className="sm:col-span-3">
            <h2 className="font-extrabold">Countries map</h2>
            <p className="mt-2 text-sm leading-6 text-ink/60">
              <Badge kind="verified">Visited / in trips</Badge>{" "}
              {countries.length ? countries.join(" · ") : t("empty")}
            </p>
            <p className="mt-2 text-sm leading-6 text-ink/60"><Badge kind="estimate">Planned</Badge> {plannedCountries.length ? plannedCountries.join(" · ") : "—"}</p>
            <p className="mt-3 text-xs text-ink/45">Country coverage is derived from your trip stops. Open a trip to see the interactive route map.</p>
          </Card>
        </div>
        <Card className="!bg-ink text-white">
          <h2 className="font-extrabold">{t("pricingTitle")}</h2>
          <p className="mt-3 text-sm leading-6 text-white/80">{t("firstTripFree")}. {t("additionalTrip")}.</p>
          <p className="mt-3 text-sm text-white/70">Detailed trips: <strong className="text-white">{state.trips.length}</strong> · Paid entitlements: <strong className="text-white">{state.paidEntitlements}</strong></p>
          <Link href="/year" className="mt-5 inline-block rounded-full bg-white px-5 py-3 text-sm font-bold text-ink">{t("heroCta")}</Link>
        </Card>
      </section>

      {state.trips.length === 0 ? (
        <Card className="mt-6 text-center">
          <p className="text-sm text-ink/55">{t("empty")}</p>
          <Link href="/year" className="mt-4 inline-block rounded-full bg-coral px-6 py-3 text-sm font-bold text-white">{t("heroCta")}</Link>
        </Card>
      ) : (
        <section className="mt-6 grid gap-5 md:grid-cols-2">
          {state.trips.map((trip) => {
            const meta = metaOf(trip.id);
            const deadlines = meta.bookings.filter((b) => b.cancellationDeadline).sort((a, b) => (a.cancellationDeadline ?? "").localeCompare(b.cancellationDeadline ?? ""));
            return (
              <article key={trip.id} className="overflow-hidden rounded-3xl bg-white shadow-soft">
                <DestinationPhoto name={trip.stops[0]?.name ?? trip.title} className="h-40" />
                <div className="p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-extrabold">{trip.title}</h2>
                      <p className="mt-1 text-xs text-ink/55"><MapPin className="mr-1 inline" size={13} />{trip.stops.map((s) => s.name).join(" → ") || "—"}</p>
                      <p className="mt-1 text-xs font-semibold text-ocean"><CalendarDays className="mr-1 inline" size={13} />{formatDate(language, trip.startDate)} – {formatDate(language, trip.endDate)} · {days(trip.startDate, trip.endDate)} {t("daysAway").toLowerCase()}</p>
                    </div>
                    <Badge kind={meta.status === "completed" ? "verified" : meta.status === "cancelled" ? "neutral" : "estimate"}>{meta.status}</Badge>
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
                    <ul className="mt-4 space-y-1 text-xs text-ink/60">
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
                    <Link href="/trip" className="rounded-full bg-ocean px-5 py-2.5 text-xs font-bold text-white">{t("tripPlanner")}</Link>
                    <button className="inline-flex items-center gap-1 rounded-full bg-red-50 px-4 py-2.5 text-xs font-bold text-red-700"
                      onClick={() => update((s) => ({ ...s, trips: s.trips.filter((x) => x.id !== trip.id) }))}><Trash2 size={13} />{t("remove")}</button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {state.shortlist.length > 0 && (
        <Card className="mt-6">
          <h2 className="font-extrabold">{t("shortlist")}</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {state.shortlist.map((b) => <li key={b.id}><a href={b.url} target="_blank" rel="noreferrer" className="rounded-full bg-sand px-3 py-1.5 text-xs font-semibold text-ocean hover:underline">{b.category}: {b.label}</a></li>)}
          </ul>
        </Card>
      )}
    </div>
  );
}
