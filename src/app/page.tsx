"use client";
import Link from "next/link";
import { ArrowRight, CalendarDays, Compass, Leaf, MapPin, Sparkles, Users } from "lucide-react";
import { Badge, Card, DestinationPhoto, useApp } from "@/components/app-shell";
import { formatDate, formatEur } from "@/i18n/messages";

export default function HomePage() {
  const { t, state, language } = useApp();
  const planned = state.trips.filter((trip) => (state.tripMeta[trip.id]?.status ?? "planned") !== "completed");
  const completed = state.trips.filter((trip) => state.tripMeta[trip.id]?.status === "completed");
  const travelDays = state.trips.reduce((sum, trip) => sum + Math.max(0, (Date.parse(trip.endDate) - Date.parse(trip.startDate)) / 86400000 + 1), 0);
  const countries = new Set(state.trips.flatMap((trip) => trip.stops.map((s) => s.countryCode).filter(Boolean)));
  const categories = [
    { title: t("beachResorts"), sub: t("beachSub"), seed: "Beach resort family" },
    { title: t("natureMountains"), sub: t("natureSub"), seed: "Alpine lake mountains" },
    { title: t("cityBreaks"), sub: t("citySub"), seed: "Old town city break" },
    { title: t("roadTrips"), sub: t("roadSub"), seed: "Coastal road trip" },
  ];
  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
      <section className="relative mt-6 overflow-hidden rounded-[2rem] text-white shadow-soft">
        <DestinationPhoto name="Cinque Terre coast" className="absolute inset-0 h-full" />
        <div className="relative bg-gradient-to-r from-[#0d2f45]/85 via-[#0d2f45]/55 to-transparent px-6 py-14 sm:px-12 sm:py-20">
          <Badge kind="ai">{t("aiSuggestion")}</Badge>
          <h1 className="mt-5 max-w-2xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">{t("heroTitle")}</h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-white/85">{t("heroSub")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/year" className="inline-flex items-center gap-2 rounded-full bg-coral px-6 py-3.5 text-sm font-bold text-white shadow-lg">{t("heroCta")} <ArrowRight size={16} /></Link>
            <Link href="/discovery" className="inline-flex items-center gap-2 rounded-full bg-white/95 px-6 py-3.5 text-sm font-bold text-ink">{t("heroSecondary")}</Link>
          </div>
          <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-white/80">
            <span><CalendarDays className="mr-1 inline" size={14} />{state.year} · {state.household.city}, {state.household.country}</span>
            <span><Users className="mr-1 inline" size={14} />{state.household.adults.length} {t("adults").toLowerCase()} · {state.household.children.length} {t("children").toLowerCase()}</span>
            <span><Leaf className="mr-1 inline" size={14} />CO₂e {t("estimate").toLowerCase()}</span>
          </p>
        </div>
      </section>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label={t("myTrips")}>
        {[
          { label: t("travelDays"), value: String(Math.round(travelDays)) },
          { label: t("countriesVisited"), value: String(countries.size) },
          { label: t("plannedTrips"), value: String(planned.length) },
          { label: t("previousTrips"), value: String(completed.length) },
        ].map((stat) => (
          <Card key={stat.label} className="!p-5">
            <div className="text-3xl font-extrabold">{stat.value}</div>
            <div className="mt-1 text-xs font-semibold text-ink/50">{stat.label}</div>
          </Card>
        ))}
      </section>
      {state.isDemo && <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">{t("demoNote")}</p>}

      <section className="mt-12">
        <h2 className="text-2xl font-extrabold tracking-tight">{t("interests")}</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((cat) => (
            <Link key={cat.title} href="/travel-profile" className="group overflow-hidden rounded-3xl bg-white shadow-soft">
              <DestinationPhoto name={cat.seed} className="h-44 transition duration-300 group-hover:scale-[1.02]" />
              <div className="p-5"><h3 className="font-bold">{cat.title}</h3><p className="mt-1 text-sm text-ink/55">{cat.sub}</p></div>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-12 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="flex items-center gap-2 text-xl font-extrabold"><Compass size={20} className="text-ocean" />{t("howItWorks")}</h2>
          <ol className="mt-5 space-y-4">
            {[t("step1"), t("step2"), t("step3")].map((step, i) => (
              <li key={step} className="flex gap-4">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ocean text-sm font-bold text-white">{i + 1}</span>
                <p className="pt-1 text-sm leading-6 text-ink/70">{step}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap gap-2">
            <Badge kind="verified">{t("verified")}</Badge><Badge kind="estimate">{t("estimate")}</Badge><Badge kind="ai">{t("aiSuggestion")}</Badge>
          </div>
        </Card>
        <Card className="!bg-ink text-white">
          <h2 className="flex items-center gap-2 text-xl font-extrabold"><Sparkles size={20} className="text-coral" />{t("pricingTitle")}</h2>
          <p className="mt-4 text-sm leading-6 text-white/80">{t("pricingFree")}</p>
          <p className="mt-2 text-sm leading-6 text-white/80">{t("pricingPaid")}</p>
          <p className="mt-5 text-3xl font-extrabold">{formatEur(language, 10)}<span className="text-sm font-semibold text-white/60"> / trip</span></p>
          <Link href="/year" className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-bold text-ink">{t("heroCta")} <ArrowRight size={15} /></Link>
        </Card>
      </section>

      {planned.length > 0 && (
        <section className="mt-12">
          <div className="flex items-end justify-between gap-3">
            <h2 className="text-2xl font-extrabold tracking-tight">{t("plannedTrips")}</h2>
            <Link href="/trips" className="text-sm font-bold text-ocean">{t("myTrips")} →</Link>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {planned.slice(0, 3).map((trip) => (
              <Link key={trip.id} href="/trip" className="overflow-hidden rounded-3xl bg-white shadow-soft">
                <DestinationPhoto name={trip.stops[0]?.name ?? trip.title} className="h-36" />
                <div className="p-5">
                  <h3 className="font-bold">{trip.title}</h3>
                  <p className="mt-1 text-xs text-ink/55"><MapPin className="mr-1 inline" size={13} />{trip.stops.map((s) => s.name).join(" → ")}</p>
                  <p className="mt-2 text-xs font-semibold text-ocean">{formatDate(language, trip.startDate)} – {formatDate(language, trip.endDate)} · {formatEur(language, trip.budgetEur)}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
