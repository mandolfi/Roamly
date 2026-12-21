"use client";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronRight, Heart, Info,
  Leaf, MapPin, Sparkles, Sun, Users, Wallet,
} from "lucide-react";
import { Badge, DestinationPhoto, useApp } from "@/components/app-shell";
import { formatDate, formatEur } from "@/i18n/messages";
import { CATEGORY_IMAGES, IMAGES, type RoamlyImage } from "@/lib/images";

/* ------------------------------------------------------------------ */
/* Home — concept: one photograph, one planner bar, one honest plan.   */
/* The hero is the product: pick year / home / family / leave and go.  */
/* Below it, an example optimized year (clearly labelled, numbers     */
/* that add up) — replaced by the household's real trips once they     */
/* exist. No zero statistics, no random imagery.                       */
/* ------------------------------------------------------------------ */

interface PlanRow {
  key: string;
  title: string;
  subtitle: string;
  meta?: string;
  days: number;
  costEur: number;
  co2Kg?: number;
  image?: RoamlyImage;
  photoName: string;
}

/** Request a rendition sized for the slot, not the full-size original. */
const sized = (src: string | undefined, w: number) =>
  src?.replace(/([?&]w=)\d+/, `$1${w}`).replace(/([?&]h=)\d+&?/, "");
const fieldLabelCls = "block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink/70";
const fieldBoxCls =
  "mt-1.5 flex min-h-[52px] w-full items-center gap-2 rounded-2xl border border-ink/10 bg-cream px-4 text-[15px] font-bold text-ink transition focus-within:border-ocean focus-within:bg-white focus-within:ring-4 focus-within:ring-ocean/15";
const fieldInputCls = "w-full min-w-0 bg-transparent font-bold text-ink outline-none placeholder:font-semibold placeholder:text-ink/80";

export default function HomePage() {
  const { t, state, update, language } = useApp();

  const planned = state.trips.filter((trip) => {
    const status = state.tripMeta[trip.id]?.status ?? "planned";
    return status !== "completed" && status !== "cancelled";
  });
  const hasRealPlan = planned.length > 0;
  const leaveDays = state.household.adults[0]?.annualLeaveDays ?? 30;
  const familySummary = `${state.household.adults.length} ${t("adultsWord")}, ${state.household.children.length} ${t("kidsWord")}`;

  /* Example year — every total below is the sum of its rows:
   * 9 + 4 + 4 = 17 travel days · 6 + 3 + 3 = 12 vacation days
   * €1,650 + €520 + €280 = €2,450 · 210 + 120 + 50 = 380 kg CO₂e */
  const y = state.year;
  const exampleRows: PlanRow[] = [
    {
      key: "riviera", title: t("exampleTrip1Title"), meta: t("exampleTrip1Meta"),
      subtitle: `${formatDate(language, `${y}-07-18`, { day: "numeric", month: "short" })} – ${formatDate(language, `${y}-07-26`)}`,
      days: 9, costEur: 1650, co2Kg: 210, image: IMAGES.italianRiviera, photoName: "Italian Riviera",
    },
    {
      key: "dolomites", title: t("exampleTrip2Title"), meta: t("exampleTrip2Meta"),
      subtitle: `${formatDate(language, `${y}-10-16`, { day: "numeric", month: "short" })} – ${formatDate(language, `${y}-10-19`)}`,
      days: 4, costEur: 520, co2Kg: 120, image: IMAGES.dolomites, photoName: "Dolomites",
    },
    {
      key: "vienna", title: t("exampleTrip3Title"), meta: t("exampleTrip3Meta"),
      subtitle: `${formatDate(language, `${y}-12-27`, { day: "numeric", month: "short" })} – ${formatDate(language, `${y}-12-30`)}`,
      days: 4, costEur: 280, co2Kg: 50, image: IMAGES.vienna, photoName: "Vienna",
    },
  ];
  const realRows: PlanRow[] = planned.slice(0, 3).map((trip) => ({
    key: trip.id,
    title: trip.title,
    subtitle: `${formatDate(language, trip.startDate, { day: "numeric", month: "short" })} – ${formatDate(language, trip.endDate)}`,
    meta: trip.stops.map((s) => s.name).join(" → "),
    days: Math.max(1, Math.round((Date.parse(trip.endDate) - Date.parse(trip.startDate)) / 86400000) + 1),
    costEur: trip.budgetEur,
    photoName: trip.stops[0]?.name ?? trip.title,
  }));
  const rows = hasRealPlan ? realRows : exampleRows;
  const totalDays = rows.reduce((sum, r) => sum + r.days, 0);
  const totalCost = rows.reduce((sum, r) => sum + r.costEur, 0);
  const totalCo2 = rows.reduce((sum, r) => sum + (r.co2Kg ?? 0), 0);

  const benefits = [
    { icon: CalendarDays, title: t("benefitBestTitle"), sub: t("benefitBestSub"), chip: "bg-sun text-[#5C3D00]" },
    { icon: Sparkles, title: t("benefitAiTitle"), sub: t("benefitAiSub"), chip: "bg-violet-600 text-white" },
    { icon: Leaf, title: t("benefitSustainTitle"), sub: t("benefitSustainSub"), chip: "bg-leaf text-white" },
    { icon: Heart, title: t("benefitMemoriesTitle"), sub: t("benefitMemoriesSub"), chip: "bg-pink text-white" },
  ];

  const categories = [
    { title: t("beachResorts"), sub: t("beachSub"), image: CATEGORY_IMAGES.beach, name: "Beach" },
    { title: t("natureMountains"), sub: t("natureSub"), image: CATEGORY_IMAGES.mountains, name: "Mountains" },
    { title: t("cityBreaks"), sub: t("citySub"), image: CATEGORY_IMAGES.city, name: "City" },
    { title: t("roadTrips"), sub: t("roadSub"), image: CATEGORY_IMAGES.road, name: "Road trip" },
  ];

  const steps = [
    { title: t("step1Title"), body: t("step1") },
    { title: t("step2Title"), body: t("step2") },
    { title: t("step3Title"), body: t("step3") },
  ];

  return (
    <div className="overflow-x-clip">
      {/* ------------------------------ HERO ------------------------------ */}
      <section className="relative isolate overflow-hidden bg-deep text-white">
        <DestinationPhoto
          name="Cinque Terre, Italian Riviera"
          src={IMAGES.hero.src} alt={IMAGES.hero.alt}
          credit={IMAGES.hero.credit} creditUrl={IMAGES.hero.creditUrl}
          priority showCredit
          className="absolute inset-0 h-full w-full [&_img]:object-[center_38%] [&_img]:[filter:saturate(1.32)_brightness(1.07)_contrast(1.05)]"
        />
        {/* Deep-sea gradient from the left keeps the headline legible
            while the photograph stays the hero on the right. */}
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-abyss/55 via-abyss/25 to-abyss/45 lg:bg-gradient-to-r lg:from-abyss/65 lg:via-abyss/25 lg:to-transparent" />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-abyss/35 to-transparent" />

        <div className="relative mx-auto flex min-h-[86svh] w-full max-w-7xl flex-col justify-end px-4 pb-24 pt-14 sm:px-6 sm:pt-20 lg:px-8">
          <div className="max-w-3xl animate-fade-up">
            <span className="glass inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-extrabold uppercase tracking-[0.14em] text-white">
              <Sparkles size={14} aria-hidden="true" className="text-sun" />
              {t("heroBadge")}
            </span>
            <h1 className="mt-6 font-display text-[2.9rem] font-extrabold leading-[1.02] tracking-tightest drop-shadow-[0_2px_18px_rgba(4,38,63,0.45)] sm:text-7xl lg:text-[5.4rem]">
              {t("heroTitleLine1")}
              <br />
              {t("heroTitleLine2")}
            </h1>
            <p className="mt-5 max-w-xl text-base font-medium leading-7 text-white drop-shadow-[0_1px_10px_rgba(4,58,94,0.65)] sm:text-lg sm:leading-8">
              {t("heroSub")}
            </p>
          </div>

          <p aria-hidden="true"
            className="pointer-events-none absolute right-10 top-24 hidden -rotate-3 font-hand text-2xl leading-snug text-white drop-shadow-[0_2px_12px_rgba(4,58,94,0.85)] xl:block">
            {t("heroMoreTime")}
            <Heart size={18} className="ml-2 inline fill-coral text-coral" />
          </p>

          {/* Floating planner bar — the whole product in one row. */}
          <div className="mt-10 animate-fade-up rounded-[1.9rem] bg-white p-3 text-ink shadow-lift [animation-delay:120ms] sm:p-4">
            <nav aria-label={t("plannerLabel")} className="flex flex-wrap gap-1 px-1 pb-3">
              <Link href="/year" aria-current="page"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-sky px-4 py-2 text-sm font-extrabold text-deep">
                <CalendarDays size={16} aria-hidden="true" className="text-ocean" />
                {t("navYear")}
              </Link>
              <Link href="/trip"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-ink/80 transition hover:bg-mist hover:text-deep">
                <MapPin size={16} aria-hidden="true" />
                {t("navTrip")}
              </Link>
              <Link href="/trips"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-ink/80 transition hover:bg-mist hover:text-deep">
                <Wallet size={16} aria-hidden="true" />
                {t("navTrips")}
              </Link>
            </nav>

            <div className="grid gap-3 border-t border-ink/5 pt-4 sm:grid-cols-2 lg:grid-cols-[0.85fr_1.25fr_1.15fr_1fr_auto] lg:items-end">
              <div>
                <label htmlFor="home-year" className={fieldLabelCls}>{t("year")}</label>
                <div className={fieldBoxCls}>
                  <CalendarDays size={17} aria-hidden="true" className="shrink-0 text-ocean" />
                  <select id="home-year" value={state.year}
                    onChange={(e) => update((s) => ({ ...s, year: Number(e.target.value) }))}
                    className={`${fieldInputCls} cursor-pointer appearance-none`}>
                    {[2026, 2027, 2028].map((year) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="home-location" className={fieldLabelCls}>{t("location")}</label>
                <div className={fieldBoxCls}>
                  <MapPin size={17} aria-hidden="true" className="shrink-0 text-ocean" />
                  <input id="home-location" type="text" autoComplete="address-level2"
                    value={state.household.city}
                    onChange={(e) => update((s) => ({ ...s, household: { ...s.household, city: e.target.value } }))}
                    className={fieldInputCls} />
                  <span className="shrink-0 text-xs font-extrabold uppercase tracking-wide text-ink/65">
                    {state.household.country}
                  </span>
                </div>
              </div>

              <div>
                <span id="home-family-label" className={fieldLabelCls}>{t("family")}</span>
                <Link href="/profile" aria-labelledby="home-family-label home-family-value"
                  className={`${fieldBoxCls} justify-between hover:border-ocean/40 hover:bg-mist`}
                  title={t("editFamily")}>
                  <span id="home-family-value" className="flex min-w-0 items-center gap-2">
                    <Users size={17} aria-hidden="true" className="shrink-0 text-ocean" />
                    <span className="truncate">{familySummary}</span>
                  </span>
                  <ChevronRight size={17} aria-hidden="true" className="shrink-0 text-ink/80" />
                </Link>
              </div>

              <div>
                <label htmlFor="home-leave" className={fieldLabelCls}>{t("vacationDaysPerYear")}</label>
                <div className={fieldBoxCls}>
                  <Leaf size={17} aria-hidden="true" className="shrink-0 text-leaf" />
                  <input id="home-leave" type="number" inputMode="numeric" min={0} max={80}
                    value={leaveDays}
                    onChange={(e) => {
                      const next = Math.max(0, Math.min(80, Math.floor(Number(e.target.value) || 0)));
                      update((s) => ({
                        ...s,
                        household: {
                          ...s.household,
                          adults: s.household.adults.map((a, i) => (i === 0 ? { ...a, annualLeaveDays: next } : a)),
                        },
                      }));
                    }}
                    className={fieldInputCls} />
                </div>
              </div>

              <Link href="/year"
                className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-gradient-to-b from-coral to-ember px-7 py-3 text-base font-extrabold text-white shadow-glow transition hover:brightness-105 active:scale-[0.99] sm:col-span-2 lg:col-span-1">
                {t("letsPlan")}
                <Sparkles size={18} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Soft wave into the sand section below. */}
        <svg aria-hidden="true" viewBox="0 0 1440 72" preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 h-10 w-full text-sand sm:h-14">
          <path d="M0,44 C240,78 480,6 720,30 C960,54 1200,78 1440,36 L1440,72 L0,72 Z" fill="currentColor" />
        </svg>
      </section>

      {/* ---------------------------- BENEFITS ---------------------------- */}
      <section aria-label={t("heroBadge")} className="relative">
        <div aria-hidden="true" className="blob absolute -left-24 top-6 h-56 w-56 bg-sky/70 blur-2xl" />
        <div aria-hidden="true" className="blob absolute -right-20 bottom-0 h-48 w-48 bg-sun/40 blur-2xl" />
        <div className="relative mx-auto grid max-w-7xl grid-cols-1 gap-x-8 gap-y-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8 lg:py-16">
          {benefits.map((b) => {
            const Icon = b.icon;
            return (
              <div key={b.title} className="flex items-start gap-4">
                <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${b.chip}`}>
                  <Icon size={22} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-[15px] font-extrabold leading-snug text-deep">{b.title}</h2>
                  <p className="mt-1 text-sm leading-6 text-ink/80">{b.sub}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ------------------------- PLAN SHOWCASE ------------------------- */}
      <section className="mx-auto max-w-7xl px-4 pb-4 pt-6 sm:px-6 lg:px-8 lg:pt-10">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge kind={hasRealPlan ? "verified" : "ai"}>
                {hasRealPlan ? t("plannedTrips") : t("exampleBadge")}
              </Badge>
              <Badge kind="estimate">{t("estimate")}</Badge>
            </div>
            <h2 className="mt-5 text-3xl font-extrabold leading-[1.08] text-deep sm:text-4xl lg:text-[2.8rem]">
              {hasRealPlan ? t("yourPlanTitle") : t("examplePlanTitle")}
            </h2>
            <p className="mt-4 max-w-lg text-base leading-7 text-ink/65">
              {hasRealPlan ? t("yourPlanSub") : t("examplePlanSub")}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/year" className="btn-primary">
                {t("planThisTrip")}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link href="/discovery" className="btn-quiet">
                {t("exploreAlternatives")}
              </Link>
            </div>
            {state.isDemo && (
              <p className="mt-6 flex max-w-lg items-start gap-2 text-xs leading-5 text-ink/70">
                <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
                {t("demoNote")}
              </p>
            )}
          </div>

          <div className="rounded-[2rem] border border-ink/5 bg-white p-4 shadow-lift sm:p-6">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-3xl bg-sky/80 px-4 py-4">
                <CalendarDays size={18} aria-hidden="true" className="text-ocean" />
                <p className="mt-2 text-2xl font-extrabold leading-none text-deep sm:text-3xl">{totalDays}</p>
                <p className="mt-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink/70">{t("travelDays")}</p>
              </div>
              <div className="rounded-3xl bg-[#FFEFC4] px-4 py-4">
                <Sun size={18} aria-hidden="true" className="text-amber-700" />
                <p className="mt-2 text-2xl font-extrabold leading-none text-deep sm:text-3xl">
                  {hasRealPlan ? planned.length : 12}
                </p>
                <p className="mt-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink/70">
                  {hasRealPlan ? t("plannedTrips") : t("vacationDays")}
                </p>
              </div>
              <div className="rounded-3xl bg-[#FFE0EC] px-4 py-4">
                <Wallet size={18} aria-hidden="true" className="text-rose-500" />
                <p className="mt-2 text-2xl font-extrabold leading-none text-deep sm:text-3xl">{formatEur(language, totalCost)}</p>
                <p className="mt-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink/70">{t("estimatedCosts")}</p>
              </div>
            </div>

            <ul className="mt-4 divide-y divide-ink/5">
              {rows.map((row) => (
                <li key={row.key}>
                  <Link href={hasRealPlan ? "/trip" : "/year"}
                    className="group flex min-h-[44px] items-center gap-4 rounded-3xl px-2 py-3 transition hover:bg-mist sm:px-3">
                    <DestinationPhoto
                      name={row.photoName}
                      src={sized(row.image?.src, 480)} alt={row.image?.alt}
                      className="h-16 w-24 shrink-0 rounded-2xl sm:h-[4.5rem] sm:w-32 [&_img]:transition-transform [&_img]:duration-700 group-hover:[&_img]:scale-105"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-extrabold text-deep">{row.title}</span>
                      <span className="mt-0.5 block text-[13px] font-semibold text-ink/75">
                        {row.subtitle} · {row.days} {t("daysWord")}
                      </span>
                      {row.meta && (
                        <span className="mt-0.5 block truncate text-[13px] text-ink/70">{row.meta}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-extrabold text-deep">{formatEur(language, row.costEur)}</span>
                      {row.co2Kg !== undefined && (
                        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-moss px-2.5 py-1 text-[11px] font-extrabold text-emerald-900">
                          <Leaf size={12} aria-hidden="true" />
                          {row.co2Kg} kg CO₂e
                        </span>
                      )}
                    </span>
                    <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-ink/30 transition group-hover:translate-x-0.5 group-hover:text-ocean" />
                  </Link>
                </li>
              ))}
            </ul>

            {totalCo2 > 0 && (
              <p className="mt-3 flex items-center justify-between rounded-3xl bg-moss/80 px-5 py-3.5 text-sm font-bold text-emerald-950">
                <span className="inline-flex items-center gap-2">
                  <Leaf size={16} aria-hidden="true" className="text-leaf" />
                  CO₂e · {t("estimate")}
                </span>
                <span className="font-extrabold">{totalCo2} kg</span>
              </p>
            )}
          </div>
        </div>
      </section>

      {/* ---------------------------- INTERESTS ---------------------------- */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <p className="eyebrow">{t("interests")}</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <h2 className="text-3xl font-extrabold leading-[1.08] text-deep sm:text-4xl lg:text-[2.8rem]">
            {t("interestsTitle")}
          </h2>
          <p className="max-w-md text-base leading-7 text-ink/80">{t("interestsSub")}</p>
        </div>

        <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((cat) => (
            <Link key={cat.title} href="/travel-profile"
              className="group relative block overflow-hidden rounded-[1.9rem] bg-deep shadow-card transition-shadow hover:shadow-lift">
              <DestinationPhoto
                name={cat.name}
                src={sized(cat.image.src, 900)} alt={cat.image.alt}
                className="aspect-[4/5] w-full sm:aspect-[3/4] lg:aspect-[4/5] [&_img]:transition-transform [&_img]:duration-700 [&_img]:ease-out group-hover:[&_img]:scale-[1.07]"
              />
              <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-abyss/70 via-abyss/5 to-transparent" />
              <span aria-hidden="true"
                className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-deep opacity-0 shadow-soft transition duration-300 group-hover:opacity-100">
                <ArrowUpRight size={18} />
              </span>
              <span className="absolute inset-x-0 bottom-0 p-6 text-white">
                <span className="block text-[1.65rem] font-extrabold leading-tight tracking-tight">{cat.title}</span>
                <span className="mt-1.5 block text-sm font-semibold text-white/80">{cat.sub}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* --------------------------- HOW IT WORKS --------------------------- */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24">
        <div className="grid items-stretch gap-10 lg:grid-cols-[0.92fr_1.08fr] lg:gap-16">
          <div className="relative min-h-[22rem] overflow-hidden rounded-[2rem] bg-deep shadow-lift">
            <DestinationPhoto
              name="Family travelling together"
              src={IMAGES.family.src} alt={IMAGES.family.alt}
              credit={IMAGES.family.credit} creditUrl={IMAGES.family.creditUrl}
              showCredit
              className="absolute inset-0 h-full w-full"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-abyss/55 via-transparent to-transparent" />
            <p className="absolute bottom-6 left-6 right-6 font-hand text-2xl leading-snug text-white drop-shadow-[0_2px_10px_rgba(4,38,63,0.65)]">
              {t("heroMoreTime")}
              <Heart size={17} aria-hidden="true" className="ml-2 inline fill-coral text-coral" />
            </p>
          </div>

          <div className="flex flex-col justify-center">
            <p className="eyebrow">{t("annualPlanner")}</p>
            <h2 className="mt-3 text-3xl font-extrabold leading-[1.08] text-deep sm:text-4xl lg:text-[2.8rem]">
              {t("howItWorks")}
            </h2>
            <p className="mt-4 max-w-lg text-base leading-7 text-ink/65">{t("howSub")}</p>

            <ol className="mt-9 space-y-7">
              {steps.map((step, i) => (
                <li key={step.title} className="flex gap-5">
                  <span aria-hidden="true"
                    className="w-12 shrink-0 text-5xl font-extrabold leading-none tracking-tightest text-ocean/30">
                    {i + 1}
                  </span>
                  <div className="border-l border-ink/10 pl-5">
                    <h3 className="text-lg font-extrabold text-deep">{step.title}</h3>
                    <p className="mt-1 max-w-md text-[15px] leading-7 text-ink/65">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-10 rounded-3xl border border-ink/5 bg-white/70 p-5">
              <p className="text-sm font-extrabold text-deep">{t("badgeLegend")}</p>
              <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2.5 text-sm text-ink/80">
                <li className="flex items-center gap-2">
                  <Badge kind="verified">{t("verified")}</Badge> {t("verifiedSub")}
                </li>
                <li className="flex items-center gap-2">
                  <Badge kind="estimate">{t("estimate")}</Badge> {t("estimateSub")}
                </li>
                <li className="flex items-center gap-2">
                  <Badge kind="ai">{t("aiSuggestion")}</Badge> {t("aiSub")}
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------ PRICING ------------------------------ */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8 lg:pb-28">
        <div className="relative isolate overflow-hidden rounded-[2.5rem] bg-deep text-white shadow-lift">
          <DestinationPhoto
            name="Train journey"
            src={IMAGES.train.src} alt={IMAGES.train.alt}
            className="absolute inset-y-0 right-0 hidden h-full w-[46%] md:block"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-deep via-deep/85 to-deep/25 md:via-deep/75" />
          <div className="relative max-w-2xl px-6 py-12 sm:px-10 sm:py-16 lg:px-14">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-sun">{t("pricingTitle")}</p>
            <h2 className="mt-4 text-3xl font-extrabold leading-[1.1] sm:text-4xl">
              {t("pricingFree")}
            </h2>
            <ul className="mt-7 space-y-3 text-[15px] font-semibold text-white/85">
              {[t("firstTripFree"), t("pricingPaid"), t("pricingNote")].map((line) => (
                <li key={line} className="flex items-start gap-3">
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-leaf text-white">
                    <Check size={14} aria-hidden="true" />
                  </span>
                  {line}
                </li>
              ))}
            </ul>
            <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-5">
              <p className="flex items-baseline gap-2.5">
                <span className="text-5xl font-extrabold tracking-tightest">{formatEur(language, 10)}</span>
                <span className="max-w-[10rem] text-sm font-semibold leading-snug text-white/65">{t("pricingPerTrip")}</span>
              </p>
              <Link href="/year" className="btn-primary">
                {t("startFree")}
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
