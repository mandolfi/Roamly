"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, CalendarDays, Check, ChevronRight, Leaf, Luggage, MapPin, Minus, Plus, Sparkles, Trash2, Users, Wallet, X } from "lucide-react";
import { Badge, DestinationPhoto, inputCls, labelCls, useApp } from "@/components/app-shell";
import { PageHero, PhotoEmptyState, SectionCard, SectionTitle, StatPill, btnGhost, btnOcean, btnPrimary } from "@/components/page-hero";
import { IMAGES } from "@/lib/images";
import { formatDate, formatEur } from "@/i18n/messages";
import { buildHouseholdCalendar, listRegions, SUPPORTED_MARKETS } from "@/domain/planner/calendars";
import { generateOpportunities } from "@/domain/planner/opportunities";
import { optimizeAnnualPlan } from "@/domain/planner/optimizer";
import { assignDiverseDestinations, groupOpportunities, rankWindowGroups, type WindowGroup } from "@/domain/planner/window-groups";
import type { OptimizationMode, Opportunity } from "@/domain/planner/types";
import { recommendDestinations } from "@/domain/discovery/catalog";
import { profileSignals } from "@/lib/profile-signals";
import { canCreateDetailedTrip, newId } from "@/lib/local-state";
import type { TripPlan } from "@/domain/trips/types";

const MODES: OptimizationMode[] = ["maximum-time-off", "budget-conscious", "balanced"];

/** Exact numeric input with steppers — a slider alone makes exact leave
 *  days (e.g. 27) needlessly hard to hit. */
function NumberStepper({ value, min, max, step = 1, onChange, ariaLabel, suffix }: {
  value: number; min: number; max: number; step?: number;
  onChange: (next: number) => void; ariaLabel: string; suffix?: string;
}) {
  const clamp = (n: number) => Math.max(min, Math.min(max, Number.isFinite(n) ? n : min));
  const btn = "grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sand text-ink transition hover:bg-sky focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean disabled:opacity-40";
  return (
    <span className="inline-flex items-center gap-1.5">
      <button type="button" aria-label={`${ariaLabel} −${step}`} disabled={value <= min} className={btn} onClick={() => onChange(clamp(value - step))}><Minus size={16} /></button>
      <span className="relative">
        <input type="number" inputMode="numeric" aria-label={ariaLabel} min={min} max={max} step={step}
          className="h-11 w-24 rounded-full border border-ink/10 bg-white px-3 text-center text-base font-extrabold text-ink outline-none transition focus:border-ocean focus:ring-2 focus:ring-ocean/25"
          value={value} onChange={(e) => onChange(clamp(Number(e.target.value)))} />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-ink/60">{suffix}</span>}
      </span>
      <button type="button" aria-label={`${ariaLabel} +${step}`} disabled={value >= max} className={btn} onClick={() => onChange(clamp(value + step))}><Plus size={16} /></button>
    </span>
  );
}
export default function YearPage() {
  const { t, state, update, language } = useApp();
  const router = useRouter();
  const [notice, setNotice] = useState("");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [closureName, setClosureName] = useState("");
  const [closureStart, setClosureStart] = useState("");
  const [closureEnd, setClosureEnd] = useState("");
  const [showAllWindows, setShowAllWindows] = useState(false);
  const [variantChoice, setVariantChoice] = useState<Record<string, string>>({});
  const h = state.household;
  const modeLabel = (m: OptimizationMode) => m === "maximum-time-off" ? t("maximumTimeOff") : m === "budget-conscious" ? t("budgetConscious") : t("balanced");

  const built = useMemo(() => buildHouseholdCalendar({
    year: state.year, countryCode: h.country, regionCode: h.region,
    adults: h.adults.map((a) => ({ id: a.id, name: a.name, annualLeaveDays: a.annualLeaveDays, workingWeekdays: a.workingWeekdays, unavailableDates: a.unavailableDates })),
    children: state.profile.withChildren ? h.children.map((c) => ({ id: c.id, name: c.name })) : [],
    extraEvents: state.closures.map((c) => ({
      id: c.id, name: c.name, startDate: c.startDate, endDate: c.endDate, kind: c.kind,
      jurisdiction: h.region, sourceName: "Entered by household", confidence: "high" as const,
    })),
  }), [state.year, h, state.closures, state.profile.withChildren]);

  const opportunities = useMemo(() => generateOpportunities(built.calendar, { maxDays: 14, maxExtensionDays: 4, minimumDays: 3 }), [built]);
  const signals = useMemo(() => profileSignals(state), [state]);
  const plans = useMemo(() => Object.fromEntries(MODES.map((mode) => [
    mode, optimizeAnnualPlan(built.calendar, opportunities, { mode, annualBudgetEur: h.budgetEur, maxTrips: 8 }),
  ])) as Record<OptimizationMode, ReturnType<typeof optimizeAnnualPlan>>, [built, opportunities, h.budgetEur]);
  const plan = plans[state.mode];
  // What-if for the Maximum card: what would +€1,000 of budget buy?
  const richerPlan = useMemo(() => optimizeAnnualPlan(built.calendar, opportunities,
    { mode: "maximum-time-off", annualBudgetEur: h.budgetEur + 1000, maxTrips: 8 }),
  [built, opportunities, h.budgetEur]);
  const planCo2 = plan.selected.reduce((sum, o) => sum + (o.estimatedCo2eKg ?? 0), 0);
  const planLeaveDays = Object.values(plan.leaveUsedByAdult).reduce((a, b) => a + b, 0);
  const accepted = opportunities.filter((o) => state.decisions[o.id] === "accepted");
  const visible = opportunities.filter((o) => state.decisions[o.id] !== "rejected");
  // Group length variants per anchor; shortlist spreads across the year.
  const allGroups = useMemo(() => groupOpportunities(visible), [visible]);
  const shortlist = useMemo(() => rankWindowGroups(allGroups, 12), [allGroups]);
  const displayedGroups = showAllWindows ? allGroups : shortlist;
  const leadDestinations = useMemo(
    () => assignDiverseDestinations(displayedGroups, (g) => recommendDestinations(g.recommended, signals, 24)),
    [displayedGroups, signals]);
  const planSignature = (mode: OptimizationMode) =>
    [...plans[mode].selected.map((o) => o.id)].sort().join("|") + `#${plans[mode].totalEstimatedCostEur}`;
  const allModesIdentical = new Set(MODES.map(planSignature)).size === 1;
  const duplicateModes = MODES.filter((mode, i) => MODES.some((other, j) => j !== i && planSignature(other) === planSignature(mode)));
  const chosenVariant = (group: WindowGroup) =>
    group.variants.find((v) => v.id === variantChoice[group.key]) ?? group.recommended;

  function setDecision(opp: Opportunity, decision: "accepted" | "rejected" | "saved") {
    update((s) => ({ ...s, decisions: { ...s.decisions, [opp.id]: decision } }));
  }
  function applyPlan(mode: OptimizationMode) {
    const ids = new Set(plans[mode].selected.map((o) => o.id));
    update((s) => ({
      ...s, mode,
      decisions: Object.fromEntries(opportunities.map((o) => [o.id, ids.has(o.id) ? "accepted" : s.decisions[o.id] === "rejected" ? "rejected" : "saved"])),
      selectedOpportunityIds: [...ids],
    }));
    setNotice(`${modeLabel(mode)}: ${plans[mode].selected.length} ${t("tripsSelected").toLowerCase()}, ${plans[mode].totalCalendarDays} ${t("daysAway").toLowerCase()}, ${formatEur(language, plans[mode].totalEstimatedCostEur)} (${t("estimate").toLowerCase()}).`);
  }
  async function createTrip(opp: Opportunity, leadName?: string, leadCountry?: string) {
    const gate = canCreateDetailedTrip(state);
    if (!gate.allowed) {
      setNotice(t("additionalTrip") + " — opening secure checkout…");
      try {
        const res = await fetch("/api/stripe/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ successPath: "/year", cancelPath: "/year" }) });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.url) { window.location.assign(data.url); return; }
        setNotice(`${t("additionalTrip")}. ${data?.error ?? t("notConfigured")} Your plan stays saved locally.`);
      } catch { setNotice(`${t("additionalTrip")}. ${t("notConfigured")}`); }
      return;
    }
    const suggestions = recommendDestinations(opp, signals, 3);
    const destination = leadName ?? suggestions[0]?.name ?? "Destination to choose";
    const trip: TripPlan = {
      id: newId("trip"), title: `${destination} — ${opp.title}`, startDate: opp.startDate, endDate: opp.endDate,
      travellers: [
        ...h.adults.filter((a) => opp.includedAdultIds.includes(a.id)).map((a) => ({ id: a.id, displayName: a.name, ageBand: "adult" as const })),
        ...h.children.filter((c) => opp.includedChildIds.includes(c.id)).map((c) => ({ id: c.id, displayName: c.name, ageBand: "child" as const })),
      ],
      stops: [{ id: newId("stop"), name: destination, countryCode: leadCountry ?? suggestions[0]?.countryCode ?? "", arrivalDate: opp.startDate, departureDate: opp.endDate }],
      transportLegs: [], accommodations: [], activities: [], days: [], budgetEur: opp.estimatedCostEur, currency: "EUR",
    };
    update((s) => ({ ...s, trips: [...s.trips, trip], tripMeta: { ...s.tripMeta, [trip.id]: { status: "planned", actualBudgetEur: 0, bookings: [], sharedWith: [] } } }));
    router.push("/trip");
  }
  function addCustom() {
    if (!customStart || !customEnd || customEnd < customStart) { setNotice("Choose valid start/end dates."); return; }
    update((s) => ({ ...s, closures: [...s.closures, { id: newId("personal"), name: "Personal window", startDate: customStart, endDate: customEnd, kind: "personal" }] }));
    setNotice("Personal window added; opportunities regenerated.");
  }
  const months = Array.from({ length: 12 }, (_, m) => {
    const events = built.calendar.events.filter((e) => Number(e.startDate.slice(5, 7)) === m + 1);
    const trips = accepted.filter((o) => Number(o.startDate.slice(5, 7)) === m + 1);
    return { month: new Date(Date.UTC(state.year, m, 1)).toLocaleDateString(language === "en" ? "en-GB" : language === "it" ? "it-IT" : "de-DE", { month: "short" }), events, trips };
  });

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6">
      <PageHero
        image={IMAGES.dolomites}
        size="lg"
        eyebrow={<><Sparkles size={13} /> {t("annualPlanner")} · {state.year} · {modeLabel(state.mode)}</>}
        title={t("heroTitle")}
        subtitle="Deterministic calendar and leave calculations per adult, school constraints for children, three optimization modes with explained trade-offs. You accept or reject every suggestion — Roamly never commits for you."
      >
        {plan.totalCalendarDays > 0 && (
          <div className="grid max-w-3xl grid-cols-2 gap-2.5 lg:grid-cols-4">
            <StatPill tone="white" icon={<CalendarDays size={18} />} value={plan.totalCalendarDays} label={t("travelDays")} />
            <StatPill tone="white" icon={<Luggage size={18} />} value={planLeaveDays} label={t("leaveUsed")} />
            <StatPill tone="white" icon={<Wallet size={18} />} value={formatEur(language, plan.totalEstimatedCostEur)} label={t("estimatedCost")} />
            <StatPill tone="leaf" icon={<Leaf size={18} />} value={`${Math.round(planCo2)} kg`} label="CO₂e" />
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-white backdrop-blur-md"><MapPin size={14} />{h.city} · {h.region}</span>
          <Badge kind="verified">{t("verified")}: {built.publicHolidays.sourceName}</Badge>
          {built.schoolHolidays.supported
            ? <Badge kind="verified">{t("schoolClosed")}: {built.schoolHolidays.sourceName}</Badge>
            : <Badge kind="estimate">{t("unsupportedCalendar")}</Badge>}
        </div>
      </PageHero>

      {state.isDemo && (
        <div className="mt-5 rounded-[1.75rem] border-2 border-sun/60 bg-[#FFF6E5] p-5 sm:p-6" role="note">
          <h2 className="flex items-center gap-2 text-base font-extrabold tracking-tight text-ink">
            <Users size={18} className="text-ember" />{t("demoFamilyTitle")}: {h.adults.map((a) => a.name).join(" & ")}
            {h.children.length > 0 && <> · {h.children.map((c) => c.name).join(" & ")}</>}
          </h2>
          <p className="mt-1.5 max-w-3xl text-sm leading-6 text-ink/80">{t("demoFamilyNote")}</p>
        </div>
      )}
      {built.warnings.length > 0 && (
        <div className="mt-5 rounded-[1.75rem] bg-[#FFF3D6] p-5 text-sm leading-6 text-amber-900" role="note">
          {built.warnings.map((w) => <p key={w}>⚠️ {w}</p>)}
        </div>
      )}
      {notice && <p className="mt-5 rounded-[1.75rem] bg-moss p-5 text-sm font-semibold text-emerald-900" role="status">{notice}</p>}

      <section className="mt-6 grid gap-5 lg:grid-cols-[360px_1fr]">
        <div className="space-y-5">
          <SectionCard>
            <SectionTitle icon={<Users size={17} />}>{t("family")} &amp; {t("calendar")}</SectionTitle>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className={labelCls}>{t("year")}
                <select className={inputCls} value={state.year} onChange={(e) => update((s) => ({ ...s, year: Number(e.target.value) }))}>
                  {[2026, 2027, 2028].map((y) => <option key={y}>{y}</option>)}
                </select></label>
              <label className={labelCls}>{t("country")}
                <select className={inputCls} value={h.country} onChange={(e) => {
                  const country = e.target.value;
                  const region = listRegions(country)[0]?.code ?? "";
                  update((s) => ({ ...s, household: { ...s.household, country, region } }));
                }}>{SUPPORTED_MARKETS.map((m) => <option key={m.countryCode} value={m.countryCode}>{m.countryName}</option>)}</select></label>
              <label className={`${labelCls} col-span-2`}>{t("region")}
                <select className={inputCls} value={h.region} onChange={(e) => update((s) => ({ ...s, household: { ...s.household, region: e.target.value } }))}>
                  {listRegions(h.country).map((r) => <option key={r.code} value={r.code}>{r.name} ({r.code})</option>)}
                </select></label>
              <label className={`${labelCls} col-span-2`}>{t("homeCity")}
                <input className={inputCls} value={h.city} onChange={(e) => update((s) => ({ ...s, household: { ...s.household, city: e.target.value } }))} /></label>
              <div className={`${labelCls} col-span-2`}>{t("householdBudget")} (€)
                <div className="mt-1.5">
                  <NumberStepper ariaLabel={t("householdBudget")} value={h.budgetEur} min={0} max={100000} step={100}
                    onChange={(next) => update((s) => ({ ...s, household: { ...s.household, budgetEur: next } }))} />
                </div>
              </div>
            </div>
            <div className="mt-5 space-y-5 border-t border-ink/5 pt-5">
              <h3 className="text-sm font-extrabold">{state.isDemo ? t("demoFamilyTitle") : t("yourFamily")}</h3>
              {h.adults.map((adult) => (
                <div key={adult.id}>
                  <label className={labelCls}>{t("adultName")}
                    <input className={inputCls} value={adult.name} aria-label={t("adultName")}
                      onChange={(e) => update((s) => ({ ...s, isDemo: false, household: { ...s.household, adults: s.household.adults.map((a) => a.id === adult.id ? { ...a, name: e.target.value } : a) } }))} />
                  </label>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink/80">{t("leaveAllowance")}</span>
                    <NumberStepper ariaLabel={`${adult.name} · ${t("leaveAllowance")}`} value={adult.annualLeaveDays} min={0} max={60}
                      onChange={(next) => update((s) => ({ ...s, household: { ...s.household, adults: s.household.adults.map((a) => a.id === adult.id ? { ...a, annualLeaveDays: next } : a) } }))} />
                  </div>
                  <span className="mt-1 block text-xs text-ink/70">{t("leaveUsed")}: {plan.leaveUsedByAdult[adult.id] ?? 0} / {adult.annualLeaveDays} {t("leaveDaysShort")}</span>
                </div>
              ))}
              {h.children.map((child) => (
                <label key={child.id} className={labelCls}>{t("childName")}
                  <input className={inputCls} value={child.name} aria-label={t("childName")}
                    onChange={(e) => update((s) => ({ ...s, isDemo: false, household: { ...s.household, children: s.household.children.map((c) => c.id === child.id ? { ...c, name: e.target.value } : c) } }))} />
                </label>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-ink/70">
              {t("source")}: {built.publicHolidays.sourceName} ({built.publicHolidays.confidence}).
              {built.schoolHolidays.supported ? ` School: ${built.schoolHolidays.sourceName}${built.schoolHolidays.verifiedAt ? `, verified ${built.schoolHolidays.verifiedAt}` : ""}.` : ` ${built.schoolHolidays.note}`}
            </p>
          </SectionCard>

          <SectionCard>
            <SectionTitle icon={<CalendarDays size={17} />}>{t("closures")}</SectionTitle>
            <ul className="mt-3 space-y-2 text-sm">
              {state.closures.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 rounded-xl bg-sand px-3 py-2">
                  <span><strong>{c.name}</strong><span className="block text-xs text-ink/70">{formatDate(language, c.startDate)} – {formatDate(language, c.endDate)}</span></span>
                  <button aria-label={t("remove")} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-red-50 text-red-700" onClick={() => update((s) => ({ ...s, closures: s.closures.filter((x) => x.id !== c.id) }))}><Trash2 size={15} /></button>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid gap-2">
              <input className={inputCls} placeholder="Company closure / constraint" value={closureName} onChange={(e) => setClosureName(e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" aria-label="Start" className={inputCls} value={closureStart} onChange={(e) => setClosureStart(e.target.value)} />
                <input type="date" aria-label="End" className={inputCls} value={closureEnd} onChange={(e) => setClosureEnd(e.target.value)} />
              </div>
              <button className={`${btnOcean} w-full`}
                onClick={() => { if (closureName && closureStart && closureEnd && closureEnd >= closureStart) update((s) => ({ ...s, closures: [...s.closures, { id: newId("closure"), name: closureName, startDate: closureStart, endDate: closureEnd, kind: "company-closure" }] })); }}>
                <Plus className="mr-1 inline" size={14} />{t("add")}
              </button>
            </div>
            <div className="mt-5 border-t border-ink/5 pt-4">
              <h3 className="text-sm font-extrabold">{t("modifyDates")}</h3>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <input type="date" aria-label="Custom start" className={inputCls} value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
                <input type="date" aria-label="Custom end" className={inputCls} value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
              </div>
              <button className={`${btnGhost} mt-2 w-full`} onClick={addCustom}>Add personal window</button>
            </div>
          </SectionCard>

          <SectionCard>
            <SectionTitle icon={<Users size={17} />}>{t("whoIsFree")}</SectionTitle>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {months.map((m) => (
                <div key={m.month} className={`rounded-2xl px-2 py-3.5 ${m.trips.length ? "bg-ocean text-white shadow-sm" : "bg-sand"}`}>
                  <div className="text-xs font-extrabold">{m.month}</div>
                  <div className={`mt-1 text-[10px] leading-4 ${m.trips.length ? "text-white/80" : "text-ink/70"}`}>
                    {m.events.length} holidays{m.trips.length ? ` · ${m.trips.length} trip${m.trips.length > 1 ? "s" : ""}` : ""}
                  </div>
                </div>
              ))}
            </div>
            <details className="mt-4">
              <summary className="cursor-pointer text-xs font-bold text-ocean">{t("calendar")} {state.year} ({built.calendar.events.length})</summary>
              <ul className="mt-3 max-h-64 space-y-1.5 overflow-y-auto text-xs leading-5 text-ink/65">
                {built.calendar.events.map((e) => (
                  <li key={e.id}><strong>{formatDate(language, e.startDate)}{e.endDate !== e.startDate ? ` – ${formatDate(language, e.endDate)}` : ""}</strong> · {e.name} <span className="text-ink/65">({e.kind}, {e.sourceName})</span></li>
                ))}
              </ul>
            </details>
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard>
            <SectionTitle icon={<Sparkles size={17} />}>{t("compareModes")}</SectionTitle>
            {allModesIdentical
              ? <p className="mt-4 rounded-2xl bg-sky/60 p-4 text-sm leading-6 text-ink/85" role="note">{t("samePlanNote")}</p>
              : duplicateModes.length > 0 && (
                <p className="mt-4 rounded-2xl bg-sky/60 p-4 text-sm leading-6 text-ink/85" role="note">
                  {t("someModesSame").replace("{modes}", duplicateModes.map(modeLabel).join(" + "))}
                </p>
              )}
            <div className={`mt-5 grid gap-3.5 ${allModesIdentical ? "md:grid-cols-1" : "md:grid-cols-3"}`}>
              {(allModesIdentical ? [state.mode] : MODES).map((mode) => {
                const p = plans[mode];
                const co2 = p.selected.reduce((sum, o) => sum + (o.estimatedCo2eKg ?? 0), 0);
                const active = state.mode === mode;
                const maxPlan = plans["maximum-time-off"];
                const referenceMode: OptimizationMode = mode === "maximum-time-off" ? "balanced" : "maximum-time-off";
                const reference = plans[referenceMode];
                const referenceCo2 = reference.selected.reduce((sum, o) => sum + (o.estimatedCo2eKg ?? 0), 0);
                const signed = (value: number, unit: string) =>
                  value === 0 ? null : `${value > 0 ? "+" : "−"}${Math.abs(value)} ${unit}`;
                const tradeoffParts = [
                  signed(p.selected.length - reference.selected.length, Math.abs(p.selected.length - reference.selected.length) === 1 ? t("tripWord") : t("tripsWord")),
                  signed(p.totalCalendarDays - reference.totalCalendarDays, t("daysShort")),
                  p.totalEstimatedCostEur === reference.totalEstimatedCostEur ? null
                    : `${p.totalEstimatedCostEur > reference.totalEstimatedCostEur ? "+" : "−"}${formatEur(language, Math.abs(p.totalEstimatedCostEur - reference.totalEstimatedCostEur))}`,
                  signed(Math.round(co2 - referenceCo2), "kg CO₂e"),
                ].filter(Boolean);
                const promise = mode === "maximum-time-off" ? t("promiseMaximum")
                  : mode === "budget-conscious"
                    ? t("promiseBudget")
                      .replace("{saving}", formatEur(language, Math.max(0, maxPlan.totalEstimatedCostEur - p.totalEstimatedCostEur)))
                      .replace("{days}", String(Math.max(0, maxPlan.totalCalendarDays - p.totalCalendarDays)))
                    : t("promiseBalanced");
                const unusedLeave = h.adults
                  .map((a) => ({ name: a.name, days: a.annualLeaveDays - (p.leaveUsedByAdult[a.id] ?? 0) }))
                  .filter((entry) => entry.days > 0);
                const richerGain = richerPlan.totalCalendarDays - maxPlan.totalCalendarDays;
                return (
                  <article key={mode} aria-current={active || undefined}
                    className={`flex flex-col rounded-[1.75rem] border-2 p-5 transition duration-300 hover:-translate-y-0.5 hover:shadow-soft ${active ? "border-ocean bg-sky/50 shadow-soft" : "border-ink/10 bg-white"}`}>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-extrabold tracking-tight">{modeLabel(mode)}</h3>
                      {active && <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ocean text-white"><Check size={15} /></span>}
                    </div>
                    <p className="mt-1.5 text-sm font-semibold leading-5 text-ocean">{promise}</p>
                    <div className="mt-4 flex items-end gap-2">
                      <span className="text-4xl font-extrabold leading-none tracking-tight">{p.totalCalendarDays}</span>
                      <span className="pb-0.5 text-xs font-semibold uppercase tracking-wide text-ink/70">{t("daysAway")}</span>
                    </div>
                    <dl className="mt-4 space-y-2 border-t border-ink/10 pt-4 text-sm">
                      <div className="flex justify-between gap-2"><dt className="text-ink/75">{t("tripsSelected")}</dt><dd className="font-extrabold">{p.selected.length}</dd></div>
                      <div className="flex justify-between gap-2"><dt className="text-ink/75">{t("avgTripLength")}</dt><dd className="font-bold">{p.selected.length ? (p.totalCalendarDays / p.selected.length).toFixed(1) : "0"} {t("daysShort")}</dd></div>
                      <div className="flex justify-between gap-2"><dt className="text-ink/75">{t("estimatedCost")}</dt><dd className="font-extrabold">{formatEur(language, p.totalEstimatedCostEur)}</dd></div>
                      <div className="flex justify-between gap-2"><dt className="text-ink/75">{t("budgetRemaining")}</dt><dd className="font-bold">{formatEur(language, p.unusedBudgetEur)}</dd></div>
                      <div className="flex justify-between gap-2"><dt className="flex items-center gap-1 text-ink/75"><Leaf size={13} className="text-leaf" />CO₂e</dt><dd className="font-bold">{Math.round(co2)} kg</dd></div>
                      <div className="flex justify-between gap-2"><dt className="text-ink/75">{t("leaveUsed")}</dt><dd className="text-right font-bold">{h.adults.map((a) => `${a.name} ${p.leaveUsedByAdult[a.id] ?? 0}/${a.annualLeaveDays}`).join(" · ")}</dd></div>
                    </dl>
                    {!allModesIdentical && tradeoffParts.length > 0 && (
                      <p className="mt-3 rounded-xl bg-sand px-3 py-2 text-[13px] font-semibold leading-5 text-ink/85">
                        {t("tradeoffVs").replace("{mode}", modeLabel(referenceMode))} {tradeoffParts.join(" · ")}
                      </p>
                    )}
                    {mode === "maximum-time-off" && unusedLeave.length > 0 && richerGain > 0 && (
                      <p className="mt-2 rounded-xl bg-[#FFF3D6] px-3 py-2 text-[13px] font-semibold leading-5 text-amber-900">
                        {t("budgetLimitNote")
                          .replace("{unused}", unusedLeave.map((e) => t("leaveUnusedList").replace("{name}", e.name).replace("{days}", String(e.days))).join(", "))
                          .replace("{extra}", formatEur(language, 1000))
                          .replace("{days}", String(richerGain))}
                      </p>
                    )}
                    {p.selected.length > 0 && (
                      <ul className="mt-3 space-y-1 text-[13px] leading-5 text-ink/80">
                        {p.selected.map((o) => (
                          <li key={o.id} className="flex items-baseline gap-1.5">
                            <span className="shrink-0 font-extrabold capitalize text-ocean">{formatDate(language, o.startDate, { month: "short" })}</span>
                            <span className="min-w-0">{o.title} · {o.calendarDays}{t("daysShort").slice(0, 1)}{o.includedChildIds.length > 0 ? ` · ${t("withChildrenShort")}` : ""}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-auto pt-5">
                      <button onClick={() => applyPlan(mode)} aria-pressed={active} className={`${active ? btnOcean : btnPrimary} w-full`}>
                        {t("optimizeYear")}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            <p className="mt-4 flex items-center gap-2 text-xs text-ink/70"><Leaf size={14} className="text-leaf" />{t("indicativeEstimate")} {t("firstTripFree")}; {t("additionalTrip").toLowerCase()}.</p>
          </SectionCard>

          <SectionCard>
            <SectionTitle icon={<MapPin size={17} />}
              action={<span className="rounded-full bg-sand px-3 py-1.5 text-xs font-bold text-ink/75">
                {displayedGroups.length} {t("recommendedWindows")} {t("ofPossible")} {allGroups.length} {t("possibleWindows")}
              </span>}>
              {t("candidateWindows")} {state.year}
            </SectionTitle>
            <div className="mt-5 space-y-4">
              {displayedGroups.map((group) => {
                const opp = chosenVariant(group);
                const decision = state.decisions[opp.id];
                const lead = leadDestinations.get(group.key);
                const alternatives = recommendDestinations(opp, signals, 24)
                  .filter((place) => place.name !== lead?.name).slice(0, 2);
                const includedChildren = h.children.filter((c) => opp.includedChildIds.includes(c.id));
                const excludedChildren = h.children.filter((c) => !opp.includedChildIds.includes(c.id));
                return (
                  <article key={group.key}
                    className={`overflow-hidden rounded-[1.75rem] border-2 bg-white transition duration-300 hover:shadow-soft ${decision === "accepted" ? "border-ocean/60 shadow-soft" : "border-ink/10"}`}>
                    <div className="grid sm:grid-cols-[230px_1fr]">
                      <div className="relative">
                        <DestinationPhoto name={lead?.name ?? opp.title} className="h-48 w-full sm:h-full sm:min-h-[16rem]" />
                        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-extrabold text-ink backdrop-blur">
                          <CalendarDays size={13} className="text-ocean" />{opp.calendarDays} {t("daysAway").toLowerCase()}
                        </span>
                        {opp.estimatedCo2eKg != null && (
                          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-moss/95 px-2.5 py-1 text-xs font-extrabold text-leaf backdrop-blur">
                            <Leaf size={13} />{Math.round(opp.estimatedCo2eKg)} kg CO₂e
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 p-5 sm:p-6">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold uppercase tracking-wide text-ocean">{formatDate(language, opp.startDate)} – {formatDate(language, opp.endDate)}</div>
                            <h3 className="mt-1 text-xl font-extrabold tracking-tight">{opp.title}</h3>
                            {lead && (
                              <p className="mt-1 text-[15px] leading-6 text-ink/85">
                                <MapPin size={15} className="mr-1 inline shrink-0 text-coral" />
                                <strong>{lead.name}</strong> · {lead.country}
                                {(() => { const positive = (lead.reasons ?? []).filter((r) => !/weak|above|beyond|already|avoid|very crowded/i.test(r)); return positive.length > 0 && <span className="text-ink/70"> — {t("whyDestination")} {lead.name}: {positive.slice(0, 2).join(", ")}</span>; })()}
                              </p>
                            )}
                          </div>
                          <div className="flex shrink-0 gap-1.5">
                            <button aria-label={t("accept")} title={t("accept")} aria-pressed={decision === "accepted"} onClick={() => setDecision(opp, "accepted")} className={`grid h-11 w-11 place-items-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean ${decision === "accepted" ? "bg-ocean text-white" : "bg-sand hover:bg-sky"}`}><Check size={17} /></button>
                            <button aria-label={t("saved")} title={t("saved")} aria-pressed={decision === "saved"} onClick={() => setDecision(opp, "saved")} className={`inline-flex h-11 items-center gap-1 rounded-full px-3.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean ${decision === "saved" ? "bg-ink text-white" : "bg-sand hover:bg-sky"}`}><Bookmark size={14} />{t("save")}</button>
                            <button aria-label={t("reject")} title={t("reject")} onClick={() => setDecision(opp, "rejected")} className="grid h-11 w-11 place-items-center rounded-full bg-sand transition hover:bg-red-50 hover:text-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean"><X size={17} /></button>
                          </div>
                        </div>

                        {group.variants.length > 1 && (
                          <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label={t("tripLength")}>
                            <span className="text-sm font-semibold text-ink/75">{t("tripLength")}:</span>
                            {group.variants.map((variant) => {
                              const active = variant.id === opp.id;
                              return (
                                <button key={variant.id} aria-pressed={active}
                                  onClick={() => setVariantChoice((prev) => ({ ...prev, [group.key]: variant.id }))}
                                  className={`min-h-11 rounded-full px-4 text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean ${active ? "bg-ocean text-white shadow-sm" : "bg-sand text-ink hover:bg-sky"}`}>
                                  {variant.calendarDays}d{variant.id === group.recommended.id ? ` · ${t("recommendedLength")}` : ""}
                                </button>
                              );
                            })}
                          </div>
                        )}

                        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
                          <span className="text-sm"><strong className="text-2xl font-extrabold tracking-tight">~{formatEur(language, opp.estimatedCostEur)}</strong> <span className="text-sm font-semibold text-ink/70">{t("estimatedCost").toLowerCase()}</span></span>
                          <Badge kind="estimate">{t("estimate")}</Badge>
                        </div>
                        <p className="mt-2 text-[15px] leading-6 text-ink/85">
                          {h.adults.map((a) => `${a.name}: ${opp.leaveByAdult[a.id] ?? 0} ${t("leaveDaysShort")}`).join(" · ")}
                        </p>
                        {state.profile.withChildren && h.children.length > 0 && (
                          <p className="mt-1 text-[15px] font-semibold leading-6">
                            {excludedChildren.length === 0
                              ? <span className="text-leaf">✓ {t("childrenIncluded")}{includedChildren.length ? ` (${includedChildren.map((c) => c.name).join(", ")})` : ""}</span>
                              : <span className="text-ember">⚠ {t("childrenExcluded")}: {excludedChildren.map((c) => c.name).join(", ")}</span>}
                          </p>
                        )}

                        <details className="mt-3">
                          <summary className="cursor-pointer text-sm font-bold text-ocean">{t("costDetails")}</summary>
                          <div className="mt-2 space-y-2 text-sm leading-6 text-ink/80">
                            {opp.costBreakdown && (
                              <p>{t("transportWord")} ~{formatEur(language, opp.costBreakdown.transport)} · {t("stayWord")} ~{formatEur(language, opp.costBreakdown.accommodation)} · {t("activitiesFoodWord")} ~{formatEur(language, opp.costBreakdown.activitiesFood)}</p>
                            )}
                            {alternatives.length > 0 && (
                              <p>{t("alternatives")}: {alternatives.map((place) => `${place.name} (${place.country})`).join(" · ")}</p>
                            )}
                          </div>
                        </details>

                        <div className="mt-4 flex flex-wrap gap-2">
                          <button onClick={() => createTrip(opp, lead?.name, lead?.countryCode)} className={btnPrimary}>{t("createTrip")}<ChevronRight size={15} /></button>
                          <Link href="/discovery" className={btnGhost}>{t("alternatives")}</Link>
                          <Link href="/advisor" className={btnGhost}>{t("navAdvisor")}</Link>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
              {displayedGroups.length === 0 && <PhotoEmptyState image={IMAGES.lakeGarda} title={t("empty")}><Link href="/discovery" className={btnPrimary}>{t("heroSecondary")}</Link></PhotoEmptyState>}
            </div>
            {allGroups.length > shortlist.length && (
              <button onClick={() => setShowAllWindows((v) => !v)} aria-expanded={showAllWindows}
                className={`${btnGhost} mt-5 w-full`}>
                {showAllWindows ? t("showLess") : `${t("showAllWindows")} (${allGroups.length})`}
              </button>
            )}
          </SectionCard>
        </div>
      </section>
    </div>
  );
}
