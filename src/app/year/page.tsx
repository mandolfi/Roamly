"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, Leaf, Plus, Sparkles, Trash2, X } from "lucide-react";
import { Badge, Card, DestinationPhoto, inputCls, labelCls, useApp } from "@/components/app-shell";
import { formatDate, formatEur } from "@/i18n/messages";
import { buildHouseholdCalendar, listRegions, SUPPORTED_MARKETS } from "@/domain/planner/calendars";
import { generateOpportunities } from "@/domain/planner/opportunities";
import { optimizeAnnualPlan } from "@/domain/planner/optimizer";
import type { OptimizationMode, Opportunity } from "@/domain/planner/types";
import { recommendDestinations } from "@/domain/discovery/catalog";
import { profileSignals } from "@/lib/profile-signals";
import { canCreateDetailedTrip, newId } from "@/lib/local-state";
import type { TripPlan } from "@/domain/trips/types";

const MODES: OptimizationMode[] = ["maximum-time-off", "budget-conscious", "balanced"];
export default function YearPage() {
  const { t, state, update, language } = useApp();
  const router = useRouter();
  const [notice, setNotice] = useState("");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [closureName, setClosureName] = useState("");
  const [closureStart, setClosureStart] = useState("");
  const [closureEnd, setClosureEnd] = useState("");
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
  const accepted = opportunities.filter((o) => state.decisions[o.id] === "accepted");
  const visible = opportunities.filter((o) => state.decisions[o.id] !== "rejected");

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
  async function createTrip(opp: Opportunity) {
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
    const destination = suggestions[0]?.name ?? "Destination to choose";
    const trip: TripPlan = {
      id: newId("trip"), title: `${destination} — ${opp.title}`, startDate: opp.startDate, endDate: opp.endDate,
      travellers: [
        ...h.adults.filter((a) => opp.includedAdultIds.includes(a.id)).map((a) => ({ id: a.id, displayName: a.name, ageBand: "adult" as const })),
        ...h.children.filter((c) => opp.includedChildIds.includes(c.id)).map((c) => ({ id: c.id, displayName: c.name, ageBand: "child" as const })),
      ],
      stops: [{ id: newId("stop"), name: destination, countryCode: suggestions[0]?.countryCode ?? "", arrivalDate: opp.startDate, departureDate: opp.endDate }],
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
      <div className="overflow-hidden rounded-[2rem] bg-ink text-white shadow-soft">
        <div className="grid lg:grid-cols-[1.2fr_.8fr]">
          <div className="p-7 sm:p-10">
            <div className="flex items-center gap-2 text-xs font-bold tracking-[.18em] text-[#A9D3D0]"><Sparkles size={14} /> {t("annualPlanner").toUpperCase()} · {state.year}</div>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">{t("heroTitle")}</h1>
            <p className="mt-4 max-w-xl text-sm leading-6 text-white/70">
              Deterministic calendar and leave calculations per adult, school constraints for children, three optimization modes with explained trade-offs.
              You accept or reject every suggestion — Roamly never commits for you.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-white/10 px-3 py-2"><CalendarDays className="mr-1 inline" size={14} />{h.city} · {h.region}</span>
              <Badge kind="verified">{t("verified")}: {built.publicHolidays.sourceName}</Badge>
              {built.schoolHolidays.supported
                ? <Badge kind="verified">{t("schoolClosed")}: {built.schoolHolidays.sourceName}</Badge>
                : <Badge kind="estimate">{t("unsupportedCalendar")}</Badge>}
            </div>
          </div>
          <DestinationPhoto name="Italian Riviera coast" className="min-h-56 lg:min-h-full" />
        </div>
      </div>

      {built.warnings.length > 0 && (
        <div className="mt-5 rounded-3xl bg-amber-50 p-5 text-sm leading-6 text-amber-900" role="note">
          {built.warnings.map((w) => <p key={w}>⚠️ {w}</p>)}
        </div>
      )}
      {notice && <p className="mt-5 rounded-3xl bg-emerald-50 p-5 text-sm font-semibold text-emerald-900" role="status">{notice}</p>}

      <section className="mt-6 grid gap-5 lg:grid-cols-[360px_1fr]">
        <div className="space-y-5">
          <Card>
            <h2 className="font-extrabold">{t("family")} & {t("calendar")}</h2>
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
              <label className={`${labelCls} col-span-2`}>{t("householdBudget")} (€)
                <input type="number" min={0} step={100} className={inputCls} value={h.budgetEur}
                  onChange={(e) => update((s) => ({ ...s, household: { ...s.household, budgetEur: Math.max(0, Number(e.target.value)) } }))} /></label>
            </div>
            <div className="mt-5 space-y-4 border-t border-ink/5 pt-5">
              {h.adults.map((adult) => (
                <label key={adult.id} className="block">
                  <span className="flex justify-between text-xs font-semibold text-ink/60"><span>{adult.name} · {t("leaveAllowance")}</span><strong>{adult.annualLeaveDays}d</strong></span>
                  <input type="range" min={0} max={50} value={adult.annualLeaveDays} className="mt-1 w-full accent-[#176B87]"
                    onChange={(e) => update((s) => ({ ...s, household: { ...s.household, adults: s.household.adults.map((a) => a.id === adult.id ? { ...a, annualLeaveDays: Number(e.target.value) } : a) } }))} />
                  <span className="text-[11px] text-ink/45">{t("leaveUsed")}: {plan.leaveUsedByAdult[adult.id] ?? 0} / {adult.annualLeaveDays}</span>
                </label>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-ink/50">
              {t("source")}: {built.publicHolidays.sourceName} ({built.publicHolidays.confidence}).
              {built.schoolHolidays.supported ? ` School: ${built.schoolHolidays.sourceName}${built.schoolHolidays.verifiedAt ? `, verified ${built.schoolHolidays.verifiedAt}` : ""}.` : ` ${built.schoolHolidays.note}`}
            </p>
          </Card>

          <Card>
            <h2 className="font-extrabold">{t("closures")}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {state.closures.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 rounded-xl bg-sand px-3 py-2">
                  <span><strong>{c.name}</strong><span className="block text-xs text-ink/50">{formatDate(language, c.startDate)} – {formatDate(language, c.endDate)}</span></span>
                  <button aria-label={t("remove")} className="text-red-700" onClick={() => update((s) => ({ ...s, closures: s.closures.filter((x) => x.id !== c.id) }))}><Trash2 size={15} /></button>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid gap-2">
              <input className={inputCls} placeholder="Company closure / constraint" value={closureName} onChange={(e) => setClosureName(e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" aria-label="Start" className={inputCls} value={closureStart} onChange={(e) => setClosureStart(e.target.value)} />
                <input type="date" aria-label="End" className={inputCls} value={closureEnd} onChange={(e) => setClosureEnd(e.target.value)} />
              </div>
              <button className="rounded-full bg-ocean px-4 py-2.5 text-xs font-bold text-white"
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
              <button className="mt-2 w-full rounded-full border border-ink/15 px-4 py-2.5 text-xs font-bold" onClick={addCustom}>Add personal window</button>
            </div>
          </Card>

          <Card>
            <h2 className="font-extrabold">{t("whoIsFree")}</h2>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {months.map((m) => (
                <div key={m.month} className={`rounded-2xl px-2 py-3 ${m.trips.length ? "bg-ocean text-white" : "bg-sand"}`}>
                  <div className="text-xs font-extrabold">{m.month}</div>
                  <div className={`mt-1 text-[10px] leading-4 ${m.trips.length ? "text-white/80" : "text-ink/50"}`}>
                    {m.events.length} holidays{m.trips.length ? ` · ${m.trips.length} trip${m.trips.length > 1 ? "s" : ""}` : ""}
                  </div>
                </div>
              ))}
            </div>
            <details className="mt-4">
              <summary className="cursor-pointer text-xs font-bold text-ocean">{t("calendar")} {state.year} ({built.calendar.events.length})</summary>
              <ul className="mt-3 max-h-64 space-y-1.5 overflow-y-auto text-xs leading-5 text-ink/65">
                {built.calendar.events.map((e) => (
                  <li key={e.id}><strong>{formatDate(language, e.startDate)}{e.endDate !== e.startDate ? ` – ${formatDate(language, e.endDate)}` : ""}</strong> · {e.name} <span className="text-ink/40">({e.kind}, {e.sourceName})</span></li>
                ))}
              </ul>
            </details>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <h2 className="font-extrabold">{t("compareModes")}</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {MODES.map((mode) => {
                const p = plans[mode];
                const co2 = p.selected.reduce((sum, o) => sum + (o.estimatedCo2eKg ?? 0), 0);
                return (
                  <article key={mode} className={`rounded-3xl border-2 p-5 ${state.mode === mode ? "border-ocean bg-sky/40" : "border-ink/10"}`}>
                    <h3 className="font-extrabold">{modeLabel(mode)}</h3>
                    <dl className="mt-3 space-y-1.5 text-sm">
                      <div className="flex justify-between"><dt className="text-ink/55">{t("daysAway")}</dt><dd className="font-extrabold">{p.totalCalendarDays}</dd></div>
                      <div className="flex justify-between"><dt className="text-ink/55">{t("tripsSelected")}</dt><dd className="font-bold">{p.selected.length}</dd></div>
                      <div className="flex justify-between"><dt className="text-ink/55">{t("estimatedCost")}</dt><dd className="font-bold">{formatEur(language, p.totalEstimatedCostEur)}</dd></div>
                      <div className="flex justify-between"><dt className="text-ink/55">{t("budgetRemaining")}</dt><dd className="font-bold">{formatEur(language, p.unusedBudgetEur)}</dd></div>
                      <div className="flex justify-between"><dt className="text-ink/55">CO₂e</dt><dd className="font-bold">{Math.round(co2)} kg</dd></div>
                    </dl>
                    <ul className="mt-3 list-disc space-y-1 pl-4 text-[11px] leading-4 text-ink/55">
                      {(p.explanations ?? []).slice(0, 3).map((x) => <li key={x}>{x}</li>)}
                    </ul>
                    <button onClick={() => applyPlan(mode)} className="mt-4 w-full rounded-full bg-coral px-4 py-2.5 text-xs font-bold text-white">{t("optimizeYear")}</button>
                  </article>
                );
              })}
            </div>
            <p className="mt-4 flex items-center gap-2 text-xs text-ink/50"><Leaf size={14} className="text-leaf" />{t("indicativeEstimate")} {t("firstTripFree")}; {t("additionalTrip").toLowerCase()}.</p>
          </Card>

          <Card>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="font-extrabold">{t("candidateWindows")} {state.year}</h2>
              <span className="text-xs text-ink/45">{visible.length} / {opportunities.length}</span>
            </div>
            <div className="mt-5 space-y-3">
              {visible.slice(0, 40).map((opp) => {
                const decision = state.decisions[opp.id];
                const suggestions = recommendDestinations(opp, signals, 3);
                const excludedChildren = h.children.filter((c) => !opp.includedChildIds.includes(c.id));
                return (
                  <article key={opp.id} className={`rounded-3xl border p-5 ${decision === "accepted" ? "border-ocean/50 bg-sky/30" : "border-ink/10"}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-bold text-ocean">{formatDate(language, opp.startDate)} – {formatDate(language, opp.endDate)}</div>
                        <h3 className="mt-1 font-extrabold">{opp.title}</h3>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <Badge kind="neutral">{opp.calendarDays} {t("daysAway").toLowerCase()}</Badge>
                          <Badge kind="estimate">~{formatEur(language, opp.estimatedCostEur)}</Badge>
                          {opp.estimatedCo2eKg != null && <Badge kind="estimate">{Math.round(opp.estimatedCo2eKg)} kg CO₂e</Badge>}
                          {opp.includedChildIds.length > 0 && <Badge kind="verified">{t("schoolClosed")}</Badge>}
                          {excludedChildren.length > 0 && state.profile.withChildren && <Badge kind="estimate">{t("schoolOpenWarning")}: {excludedChildren.map((c) => c.name).join(", ")}</Badge>}
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button aria-label={t("accept")} title={t("accept")} onClick={() => setDecision(opp, "accepted")} className={`rounded-full p-2.5 ${decision === "accepted" ? "bg-ocean text-white" : "bg-sand"}`}><Check size={16} /></button>
                        <button aria-label={t("saved")} title={t("saved")} onClick={() => setDecision(opp, "saved")} className={`rounded-full px-3 text-xs font-bold ${decision === "saved" ? "bg-ink text-white" : "bg-sand"}`}>{t("save")}</button>
                        <button aria-label={t("reject")} title={t("reject")} onClick={() => setDecision(opp, "rejected")} className="rounded-full bg-sand p-2.5"><X size={16} /></button>
                      </div>
                    </div>
                    <p className="mt-3 text-xs leading-5 text-ink/60">
                      {h.adults.map((a) => `${a.name}: ${opp.leaveByAdult[a.id] ?? 0} leave`).join(" · ")}
                      {opp.costBreakdown && <> · Transport ~{formatEur(language, opp.costBreakdown.transport)} · Stay ~{formatEur(language, opp.costBreakdown.accommodation)} · Activities/food ~{formatEur(language, opp.costBreakdown.activitiesFood)}</>}
                    </p>
                    <p className="mt-1 text-[11px] leading-4 text-ink/45">{opp.explanation.slice(0, 2).join(" ")}</p>
                    <div className="mt-4 grid gap-2 sm:grid-cols-3">
                      {suggestions.map((place) => (
                        <div key={place.name} className="rounded-2xl bg-sand/70 p-3">
                          <div className="text-xs font-extrabold">{place.name}</div>
                          <div className="text-[11px] text-ink/50">{place.country} · crowd {place.crowdLevel}/5 · cost {place.costLevel}/5</div>
                          <div className="mt-1 text-[11px] leading-4 text-ocean">{(place.reasons ?? []).slice(0, 2).join(" · ")}</div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button onClick={() => createTrip(opp)} className="rounded-full bg-coral px-5 py-2.5 text-xs font-bold text-white">{t("createTrip")}</button>
                      <Link href="/discovery" className="rounded-full border border-ink/15 px-5 py-2.5 text-xs font-bold">{t("alternatives")}</Link>
                      <Link href="/advisor" className="rounded-full border border-ink/15 px-5 py-2.5 text-xs font-bold">{t("navAdvisor")}</Link>
                    </div>
                  </article>
                );
              })}
              {visible.length === 0 && <p className="text-sm text-ink/50">{t("empty")}</p>}
            </div>
          </Card>
        </div>
      </section>
    </div>
  );
}
