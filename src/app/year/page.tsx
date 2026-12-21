"use client";
import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, CalendarDays, Check, ChevronDown, ChevronRight, Leaf, Luggage, MapPin, Minus, Plus, Sparkles, Trash2, Users, Wallet, X } from "lucide-react";
import { Badge, DestinationPhoto, inputCls, labelCls, useApp } from "@/components/app-shell";
import { ChildrenControls } from "@/components/children-controls";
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

/** Value that only settles after a pause: stepper clicks paint instantly,
 *  the heavy planner recalculation runs once, off the click path. */
function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return settled;
}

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

/** One day of the year grid: calendar facts + the trip covering it, if any. */
interface DayMark {
  school?: string; holiday?: string; other?: string;
  tripId?: string; tripKind?: "chosen" | "desired"; tripLabel?: string;
}
const WEEKDAY_LABELS: Record<string, string[]> = {
  en: ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
  it: ["Lu", "Ma", "Me", "Gi", "Ve", "Sa", "Do"],
  de: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
};
/** ISO-8601 week number (the "KW" column) for a UTC date. */
function isoWeek(d: Date): number {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = date.getUTCDay() || 7; // Mon=1 … Sun=7
  date.setUTCDate(date.getUTCDate() + 4 - day); // Thursday of this week
  const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
  return Math.ceil(((date.getTime() - yearStart) / 86400000 + 1) / 7);
}
const isoOf = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Whole-year view: 12 mini-calendars (Mon–Sun, ISO week numbers), like a
 * wall calendar — school closed green, public holiday red text, weekend
 * light blue, chosen trips solid Roamly orange on top, desired trips
 * dashed/pale. A green dot keeps "school closed" readable under a trip.
 * Memoized: ~365 plain cells, no photos, re-renders only when the marks
 * (calendar/trips) or language/year actually change.
 */
const YearGrid = memo(function YearGrid({ year, language, marks, monthTrips, labels, onFocusTrip }: {
  year: number; language: string; marks: Map<string, DayMark>;
  monthTrips: Map<number, { id: string; count: number }>;
  labels: { school: string; holiday: string; weekend: string; chosen: string; desired: string; weekShort: string; hint: string };
  onFocusTrip: (id: string) => void;
}) {
  const weekdays = WEEKDAY_LABELS[language] ?? WEEKDAY_LABELS.en;
  const locale = language === "en" ? "en-GB" : language === "it" ? "it-IT" : "de-DE";
  const months = useMemo(() => Array.from({ length: 12 }, (_, m) => {
    const first = new Date(Date.UTC(year, m, 1));
    const daysInMonth = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
    const lead = (first.getUTCDay() + 6) % 7; // blanks before the 1st (Mon-first)
    const cells: Array<Date | null> = [
      ...Array.from({ length: lead }, () => null),
      ...Array.from({ length: daysInMonth }, (_, i) => new Date(Date.UTC(year, m, i + 1))),
    ];
    while (cells.length % 7 !== 0) cells.push(null);
    const weeks = Array.from({ length: cells.length / 7 }, (_, w) => {
      const row = cells.slice(w * 7, w * 7 + 7);
      const monday = row.find((d): d is Date => d !== null)!;
      // KW belongs to the week's Monday, even if it falls in the prev month.
      const mondayDate = new Date(monday); mondayDate.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
      return { kw: isoWeek(mondayDate), row };
    });
    return { m, name: first.toLocaleDateString(locale, { month: "long" }), weeks };
  }), [year, locale]);

  const cellCls = "relative grid h-5 place-items-center rounded-[4px] text-[10px] leading-none sm:h-6 sm:text-[11px] lg:text-xs";
  const legend: Array<[string, string]> = [
    ["bg-coral shadow-[inset_0_0_0_1px_#D9480F]", labels.chosen],
    ["border border-dashed border-coral bg-[#FFE9DC]", labels.desired],
    ["bg-[#A9E89B]", labels.school],
    ["border border-ink/15 bg-white font-extrabold text-red-600", labels.holiday],
    ["bg-[#D8ECFF]", labels.weekend],
  ];
  return (
    <div>
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-bold text-ink/75" aria-label={labels.hint}>
        {legend.map(([swatch, label]) => (
          <li key={label} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={`grid h-3.5 w-3.5 shrink-0 place-items-center rounded-[4px] text-[9px] ${swatch}`}>{label === labels.holiday ? "1" : ""}</span>
            {label}
          </li>
        ))}
        <li className="font-semibold text-ink/55">{labels.hint}</li>
      </ul>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3 xl:grid-cols-4">
        {months.map(({ m, name, weeks }) => {
          const trip = monthTrips.get(m);
          const title = <>{name} <span className="text-ink/50">{year}</span>
            {trip && <span className="ml-1.5 rounded-full bg-coral px-1.5 py-0.5 align-middle text-[10px] font-extrabold text-white">{trip.count}</span>}</>;
          return (
            <div key={m} className="min-w-0 rounded-2xl border border-ink/10 bg-white p-1.5 sm:p-2.5">
              {trip ? (
                <button type="button" onClick={() => onFocusTrip(trip.id)}
                  className="block w-full truncate rounded-lg px-1 py-0.5 text-left text-[13px] font-extrabold capitalize text-deep transition hover:bg-sky/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean sm:text-sm">
                  {title}
                </button>
              ) : (
                <h3 className="truncate px-1 py-0.5 text-[13px] font-extrabold capitalize text-deep sm:text-sm">{title}</h3>
              )}
              <div className="mt-1 grid grid-cols-[1.05rem_repeat(7,minmax(0,1fr))] gap-px sm:grid-cols-[1.35rem_repeat(7,minmax(0,1fr))]" role="table" aria-label={`${name} ${year}`}>
                <span className="grid place-items-center rounded-[4px] bg-deep py-1 text-[8px] font-extrabold text-white/85 sm:text-[9px]" title={labels.weekShort}>{labels.weekShort}</span>
                {weekdays.map((d, i) => (
                  <span key={d} className={`grid place-items-center rounded-[4px] py-1 text-[9px] font-extrabold text-white sm:text-[10px] ${i >= 5 ? "bg-ocean" : "bg-deep"}`}>{d}</span>
                ))}
                {weeks.map(({ kw, row }, w) => (
                  <Fragment key={w}>
                    <span className="grid place-items-center text-[9px] font-bold text-ink/45 sm:text-[10px]" title={`${labels.weekShort} ${kw}`}>{String(kw).padStart(2, "0")}</span>
                    {row.map((date, i) => {
                      if (!date) return <span key={i} aria-hidden="true" className="h-5 rounded-[4px] bg-ink/5 sm:h-6" />;
                      const mark = marks.get(isoOf(date));
                      const weekend = i >= 5;
                      const chosen = mark?.tripKind === "chosen";
                      const desired = mark?.tripKind === "desired";
                      const cls = chosen
                        ? `bg-coral font-extrabold text-white ${mark?.holiday ? "shadow-[inset_0_-3px_0_#DC2626,inset_0_0_0_1px_#D9480F]" : "shadow-[inset_0_0_0_1px_#D9480F]"}`
                        : desired
                          ? "border border-dashed border-coral bg-[#FFE9DC] font-extrabold text-ember"
                          : mark?.school
                            ? "bg-[#A9E89B] font-semibold text-ink"
                            : weekend
                              ? "bg-[#D8ECFF] font-semibold text-ink"
                              : "text-ink/80";
                      const holidayCls = mark?.holiday && !chosen ? " font-extrabold text-red-600" : "";
                      const tip = mark && [mark.tripLabel, mark.holiday, mark.school, mark.other].filter(Boolean).join(" · ");
                      const inner = <>
                        {date.getUTCDate()}
                        {(chosen || desired) && mark?.school && (
                          <span aria-hidden="true" className="absolute bottom-[1px] left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-leaf ring-1 ring-white" />
                        )}
                      </>;
                      return mark?.tripId ? (
                        <button key={i} type="button" title={tip || undefined} aria-label={tip || undefined}
                          onClick={() => onFocusTrip(mark.tripId!)}
                          className={`${cellCls} ${cls}${holidayCls} transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean`}>
                          {inner}
                        </button>
                      ) : (
                        <span key={i} title={tip || undefined} className={`${cellCls} ${cls}${holidayCls}`}>{inner}</span>
                      );
                    })}
                  </Fragment>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
});

export default function YearPage() {
  const { t, state, update, language } = useApp();
  const router = useRouter();
  const [notice, setNotice] = useState("");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [closureName, setClosureName] = useState("");
  const [closureStart, setClosureStart] = useState("");
  const [closureEnd, setClosureEnd] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Modes + ideas are collapsed by default and NOT rendered (not CSS-hidden):
  // rendering 15 big cards + running the optimizer on every keystroke made
  // every click take seconds. Opening goes through a transition so the
  // click paints instantly and the heavy render happens off the click path.
  const [modesOpen, setModesOpen] = useState(false);
  const [ideasOpen, setIdeasOpen] = useState(false);
  const [pendingSection, setPendingSection] = useState<"modes" | "ideas" | null>(null);
  const [, startTransition] = useTransition();
  const toggleSection = (which: "modes" | "ideas", open: boolean) => {
    if (!open) { (which === "modes" ? setModesOpen : setIdeasOpen)(false); return; }
    setPendingSection(which);
    // Let the "Calculating…" feedback paint first; only then start the
    // heavy render, otherwise React batches both and the click looks dead.
    requestAnimationFrame(() => setTimeout(() => startTransition(() => {
      (which === "modes" ? setModesOpen : setIdeasOpen)(true);
      setPendingSection(null);
    }), 0));
  };
  const [variantChoice, setVariantChoice] = useState<Record<string, string>>({});
  const h = state.household;
  const modeLabel = (m: OptimizationMode) => m === "maximum-time-off" ? t("maximumTimeOff") : m === "budget-conscious" ? t("budgetConscious") : t("balanced");

  // Heavy planner inputs only (leave, region, children, closures) — names,
  // city and budget edits must not regenerate 350 windows + 4 optimizer
  // runs. Deferred: the input/stepper paints first, recalculation follows
  // in a background render instead of blocking the click for seconds.
  const plannerKey = JSON.stringify({
    year: state.year, country: h.country, region: h.region,
    adults: h.adults.map((a) => [a.id, a.annualLeaveDays, a.workingWeekdays, a.unavailableDates]),
    children: state.profile.withChildren ? h.children.map((c) => c.id) : [],
    closures: state.closures,
  });
  const deferredPlannerKey = useDebouncedValue(plannerKey);
  const built = useMemo(() => {
    const input = JSON.parse(deferredPlannerKey) as {
      year: number; country: string; region: string;
      adults: Array<[string, number, number[], string[]]>; children: string[];
      closures: typeof state.closures;
    };
    return buildHouseholdCalendar({
      year: input.year, countryCode: input.country, regionCode: input.region,
      adults: input.adults.map(([id, annualLeaveDays, workingWeekdays, unavailableDates]) =>
        ({ id, name: id, annualLeaveDays, workingWeekdays, unavailableDates })),
      children: input.children.map((id) => ({ id, name: id })),
      extraEvents: input.closures.map((c) => ({
        id: c.id, name: c.name, startDate: c.startDate, endDate: c.endDate, kind: c.kind,
        jurisdiction: input.region, sourceName: "Entered by household", confidence: "high" as const,
      })),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferredPlannerKey]);

  const opportunities = useMemo(() => generateOpportunities(built.calendar, { maxDays: 14, maxExtensionDays: 4, minimumDays: 3 }), [built]);
  // profileSignals reads only state.profile — not the whole state object.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const signals = useMemo(() => profileSignals(state), [state.profile]);
  // Optimizer (3 modes + what-if ≈ 1s of CPU) runs ONLY when the modes
  // panel is open, on the deferred budget — never on page load, stepper
  // or unrelated clicks.
  const deferredBudget = useDebouncedValue(h.budgetEur);
  const plansCache = useRef(new Map<string, {
    plans: Record<OptimizationMode, ReturnType<typeof optimizeAnnualPlan>>;
    richer: ReturnType<typeof optimizeAnnualPlan>;
  }>());
  const plansBundle = useMemo(() => {
    if (!modesOpen) return null;
    const cacheKey = `${deferredPlannerKey}|${deferredBudget}`;
    const cached = plansCache.current.get(cacheKey);
    if (cached) return cached;
    const bundle = {
      plans: Object.fromEntries(MODES.map((mode) => [
        mode, optimizeAnnualPlan(built.calendar, opportunities, { mode, annualBudgetEur: deferredBudget, maxTrips: 8 }),
      ])) as Record<OptimizationMode, ReturnType<typeof optimizeAnnualPlan>>,
      richer: optimizeAnnualPlan(built.calendar, opportunities,
        { mode: "maximum-time-off", annualBudgetEur: deferredBudget + 1000, maxTrips: 8 }),
    };
    if (plansCache.current.size > 8) plansCache.current.clear();
    plansCache.current.set(cacheKey, bundle);
    return bundle;
  }, [modesOpen, built, opportunities, deferredBudget, deferredPlannerKey]);
  const plans = plansBundle?.plans ?? null;
  const richerPlan = plansBundle?.richer ?? null;
  const accepted = useMemo(() => opportunities.filter((o) => state.decisions[o.id] === "accepted"),
    [opportunities, state.decisions]);
  const desired = useMemo(() => opportunities.filter((o) => state.decisions[o.id] === "saved"),
    [opportunities, state.decisions]);
  const myTrips = useMemo(() => [...accepted, ...desired].sort((a, b) => a.startDate.localeCompare(b.startDate)),
    [accepted, desired]);
  // Grouping depends only on the windows themselves — decisions filter the
  // 12-card shortlist afterwards, so a click never regroups 350 windows.
  const allGroups = useMemo(() => groupOpportunities(opportunities), [opportunities]);
  const shortlist = useMemo(() => rankWindowGroups(allGroups, 12), [allGroups]);
  // Ideas: max one card per anchor, max 12, never a duplicate of a chosen
  // or desired trip (same variant or overlapping dates).
  const ideaGroups = useMemo(() => shortlist.filter((g) =>
    state.decisions[g.recommended.id] !== "rejected"
    && !g.variants.some((v) => state.decisions[v.id] === "accepted" || state.decisions[v.id] === "saved")
    && !myTrips.some((o) => g.recommended.startDate <= o.endDate && o.startDate <= g.recommended.endDate),
  ).slice(0, 12), [shortlist, state.decisions, myTrips]);
  // Destination recommendations only when the ideas panel is open.
  const leadDestinations = useMemo(() => ideasOpen
    ? assignDiverseDestinations(ideaGroups, (g) => recommendDestinations(g.recommended, signals, 24))
    : new Map<string, ReturnType<typeof recommendDestinations>[number] | undefined>(),
  [ideasOpen, ideaGroups, signals]);
  const alternativesByGroup = useMemo(() => {
    const map = new Map<string, ReturnType<typeof recommendDestinations>>();
    if (ideasOpen) for (const g of ideaGroups) {
      map.set(g.key, recommendDestinations(g.recommended, signals, 24)
        .filter((place) => place.name !== leadDestinations.get(g.key)?.name).slice(0, 2));
    }
    return map;
  }, [ideasOpen, ideaGroups, signals, leadDestinations]);
  // One varied, season-plausible destination per chosen trip (deduped).
  const chosenDestinations = useMemo(() => {
    const used = new Set<string>(); const map = new Map<string, ReturnType<typeof recommendDestinations>[number] | undefined>();
    for (const o of myTrips) {
      const pick = recommendDestinations(o, signals, 24).find((d) => !used.has(d.name));
      if (pick) used.add(pick.name);
      map.set(o.id, pick);
    }
    return map;
  }, [myTrips, signals]);
  // Year-grid marks: calendar facts first, trips painted over them (the
  // school/holiday facts stay on the mark so both remain readable).
  const yearMarks = useMemo(() => {
    const marks = new Map<string, DayMark>();
    const yearStart = `${state.year}-01-01`, yearEnd = `${state.year}-12-31`;
    const paint = (start: string, end: string, apply: (mark: DayMark) => void) => {
      const from = start < yearStart ? yearStart : start;
      const to = end > yearEnd ? yearEnd : end;
      if (from > to) return;
      const d = new Date(`${from}T00:00:00Z`);
      const last = new Date(`${to}T00:00:00Z`);
      while (d <= last) {
        const iso = isoOf(d);
        const mark = marks.get(iso) ?? {};
        apply(mark);
        marks.set(iso, mark);
        d.setUTCDate(d.getUTCDate() + 1);
      }
    };
    for (const e of built.calendar.events) {
      if (e.kind === "school-holiday") paint(e.startDate, e.endDate, (mk) => { mk.school = e.name; });
      else if (e.kind === "public-holiday") paint(e.startDate, e.endDate, (mk) => { mk.holiday = e.name; });
      else paint(e.startDate, e.endDate, (mk) => { mk.other = e.name; });
    }
    for (const o of myTrips) {
      const kind = state.decisions[o.id] === "accepted" ? "chosen" as const : "desired" as const;
      const dest = chosenDestinations.get(o.id);
      const label = `${dest ? `${dest.name} · ` : ""}${o.title} (${formatDate(language, o.startDate)} – ${formatDate(language, o.endDate)})`;
      paint(o.startDate, o.endDate, (mk) => { mk.tripId = o.id; mk.tripKind = kind; mk.tripLabel = label; });
    }
    return marks;
  }, [built, myTrips, state.decisions, state.year, chosenDestinations, language]);
  // First trip touching each month (+ how many), for month-title clicks.
  const monthTrips = useMemo(() => {
    const map = new Map<number, { id: string; count: number }>();
    for (const o of myTrips) {
      const start = o.startDate < `${state.year}-01-01` ? 0 : Number(o.startDate.slice(5, 7)) - 1;
      const end = o.endDate > `${state.year}-12-31` ? 11 : Number(o.endDate.slice(5, 7)) - 1;
      for (let m = Math.max(0, start); m <= Math.min(11, end); m++) {
        const entry = map.get(m);
        if (entry) entry.count += 1; else map.set(m, { id: o.id, count: 1 });
      }
    }
    return map;
  }, [myTrips, state.year]);
  // Clicking a month/trip period in the grid highlights its card below —
  // local state + scroll only, no planner recalculation.
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Stable label object so the memoized grid skips unrelated re-renders
  // (t only changes with language).
  const gridLabels = useMemo(() => ({ school: t("schoolClosed"), holiday: t("publicHoliday"),
    weekend: t("weekendWord"), chosen: t("chosenWord"), desired: t("desired"),
    weekShort: t("weekShort"), hint: t("yearGridHint") }),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [language]);
  const focusTrip = useCallback((id: string) => {
    setHighlightId(id);
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setHighlightId(null), 2600);
    requestAnimationFrame(() =>
      document.getElementById(`trip-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }, []);
  const planSignature = (mode: OptimizationMode) => !plans ? "" :
    [...plans[mode].selected.map((o) => o.id)].sort().join("|") + `#${plans[mode].totalEstimatedCostEur}`;
  const allModesIdentical = plans ? new Set(MODES.map(planSignature)).size === 1 : false;
  const duplicateModes = plans ? MODES.filter((mode, i) => MODES.some((other, j) => j !== i && planSignature(other) === planSignature(mode))) : [];
  const chosenVariant = (group: WindowGroup) =>
    group.variants.find((v) => v.id === variantChoice[group.key]) ?? group.recommended;

  function setDecision(opp: Opportunity, decision: "accepted" | "rejected" | "saved") {
    update((s) => {
      const decisions = { ...s.decisions, [opp.id]: decision };
      if (decision === "accepted") {
        // Alternatives of the same period are mutually exclusive (the
        // spreadsheet "Facciamo?" checkbox): choosing one un-chooses any
        // overlapping chosen window, which drops back to desired.
        for (const other of opportunities) {
          if (other.id !== opp.id && decisions[other.id] === "accepted"
            && other.startDate <= opp.endDate && opp.startDate <= other.endDate) {
            decisions[other.id] = "saved";
          }
        }
      }
      return { ...s, decisions };
    });
  }
  function applyPlan(mode: OptimizationMode) {
    if (!plans) return;
    const ids = new Set(plans[mode].selected.map((o) => o.id));
    update((s) => ({
      ...s, mode,
      // Only the plan's trips enter the year; everything else stays an
      // idea (or rejected) — never silently "desired".
      decisions: Object.fromEntries(opportunities.flatMap((o): Array<[string, "accepted" | "rejected"]> =>
        ids.has(o.id) ? [[o.id, "accepted"]] : s.decisions[o.id] === "rejected" ? [[o.id, "rejected"]] : [])),
      selectedOpportunityIds: [...ids],
    }));
    setNotice(`${modeLabel(mode)}: ${plans[mode].selected.length} ${t("tripsSelected").toLowerCase()}, ${plans[mode].totalCalendarDays} ${t("daysAway").toLowerCase()}, ${formatEur(language, plans[mode].totalEstimatedCostEur)} (${t("estimate").toLowerCase()}).`);
    // Collapse the panel and show the result: the year itself is the feedback.
    setModesOpen(false);
    requestAnimationFrame(() => document.getElementById("overview")?.scrollIntoView({ behavior: "smooth" }));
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
  // Overview-first: accepted = planned in my year, saved = desired.
  const yearDaysAway = accepted.reduce((sum, o) => sum + o.calendarDays, 0);
  const yearBudgetUsed = accepted.reduce((sum, o) => sum + o.estimatedCostEur, 0);
  const yearCo2 = accepted.reduce((sum, o) => sum + (o.estimatedCo2eKg ?? 0), 0);
  const leaveUsedAccepted = (adultId: string) => accepted.reduce((sum, o) => sum + (o.leaveByAdult[adultId] ?? 0), 0);
  // Booked reality vs plan: trips created from a window share its dates.
  const bookedFor = (o: Opportunity) => {
    const trip = state.trips.find((tr) => tr.startDate === o.startDate && tr.endDate === o.endDate);
    const meta = trip ? state.tripMeta[trip.id] : undefined;
    const bookings = (meta?.bookings ?? []).filter((b) => b.status === "booked");
    const bookedEur = bookings.reduce((sum, b) => sum + (b.priceEur ?? 0), 0);
    const deadlines = bookings.map((b) => b.cancellationDeadline).filter((d): d is string => Boolean(d)).sort();
    return { trip, meta, bookedEur, nextDeadline: deadlines[0] };
  };
  const yearBookedEur = accepted.reduce((sum, o) => sum + bookedFor(o).bookedEur, 0);
  // Card lifecycle: idea -> chosen in the annual plan -> detailed planning
  // (a Trip exists) -> booked. Detail/booking only exists after choosing.
  const statusOf = (o: Opportunity): "idea" | "desired" | "chosen" | "planning" | "booked" => {
    const { trip, meta } = bookedFor(o);
    if (meta?.status === "booked") return "booked";
    if (trip) return "planning";
    const d = state.decisions[o.id];
    return d === "accepted" ? "chosen" : d === "saved" ? "desired" : "idea";
  };
  const statusLabel = (o: Opportunity) => {
    const st = statusOf(o);
    return st === "booked" ? t("bookedWord") : st === "planning" ? t("inDetailedPlanning")
      : st === "chosen" ? t("chosenWord") : st === "desired" ? t("desired") : t("ideaWord");
  };
  const months = useMemo(() => Array.from({ length: 12 }, (_, m) => {
    const mm = String(m + 1).padStart(2, "0");
    const key = `${state.year}-${mm}`;
    const inMonth = (start: string, end: string) => start.slice(0, 7) <= key && end.slice(0, 7) >= key;
    const locale = language === "en" ? "en-GB" : language === "it" ? "it-IT" : "de-DE";
    const date = new Date(Date.UTC(state.year, m, 1));
    return {
      key,
      short: date.toLocaleDateString(locale, { month: "short" }).replace(".", ""),
      long: date.toLocaleDateString(locale, { month: "long" }),
      starting: myTrips.filter((o) => o.startDate.slice(0, 7) === key
        || (m === 0 && o.startDate < key && o.endDate.slice(0, 7) >= key)),
      events: built.calendar.events.filter((e) => inMonth(e.startDate, e.endDate)),
      school: built.calendar.events.some((e) => e.kind === "school-holiday" && inMonth(e.startDate, e.endDate)),
    };
  }), [built, myTrips, state.year, language]);
  // Collapsed panel header: immediate feedback on click (pending label),
  // heavy content mounts later via transition — never CSS-hidden.
  const panelHeader = (which: "modes" | "ideas", open: boolean, title: string, hint: string) => (
    <button type="button" aria-expanded={open || pendingSection === which}
      onClick={() => toggleSection(which, !open)}
      className="flex w-full items-center gap-3 rounded-[1.75rem] bg-white p-5 text-left shadow-soft transition hover:bg-sky/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean sm:px-7">
      <span className="min-w-0 flex-1">
        <span className="block text-base font-extrabold tracking-tight">{title}</span>
        <span className="mt-0.5 block text-sm text-ink/70">{pendingSection === which ? t("calculating") : hint}</span>
      </span>
      <ChevronDown size={20} aria-hidden="true" className={`shrink-0 text-ocean transition-transform ${open ? "rotate-180" : ""}`} />
    </button>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6">
      <PageHero
        image={IMAGES.dolomites}
        size="sm"
        eyebrow={<><Sparkles size={13} /> {t("annualPlanner")} · {state.year}</>}
        title={t("heroTitle")}
        subtitle={t("heroYearSub")}
      >
        <div className="flex flex-wrap gap-2">
          <a href="#overview" className={btnPrimary}>{t("myYearOverview")}<ChevronRight size={15} /></a>
          <a href="#suggestions" className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/15 px-5 text-sm font-extrabold text-white backdrop-blur-md transition hover:bg-white/25">{t("suggestionsTitle")}</a>
        </div>
      </PageHero>

      {/* Compact settings bar: summary always visible, editing on demand.
          Settings are not filters — they live up here, not in a sidebar. */}
      <div className="sticky top-[72px] z-30 mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[1.75rem] border border-ink/10 bg-cream/95 py-2 pl-5 pr-2 shadow-soft backdrop-blur-xl sm:rounded-full">
        <span className="inline-flex items-center gap-2 text-sm font-extrabold">
          <Users size={16} className="text-ocean" />
          {h.adults.length} {t("adultsWord")}{h.children.length > 0 && <> · {h.children.length} {t("childrenWord")}</>}
        </span>
        <span className="text-sm font-semibold text-ink/75">{t("leaveWord")} {h.adults.map((a) => a.annualLeaveDays).join("+")} {t("leaveDaysShort")}</span>
        <span className="text-sm font-semibold text-ink/75">{formatEur(language, h.budgetEur)}</span>
        <span className="hidden text-sm font-semibold text-ink/75 sm:inline">{h.city} · {state.year}</span>
        {state.isDemo && <span className="rounded-full bg-[#FFF3D6] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-amber-900">{t("demoFamilyTitle")}</span>}
        <button type="button" aria-expanded={settingsOpen} onClick={() => setSettingsOpen((v) => !v)}
          className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-full bg-deep px-5 text-sm font-extrabold text-white transition hover:bg-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean">
          {settingsOpen ? t("closeSettings") : t("editFamilyBudget")}
        </button>
      </div>
      {settingsOpen && (
        <div className="mt-4 space-y-5">
          {state.isDemo && <p className="rounded-[1.75rem] border-2 border-sun/60 bg-[#FFF6E5] p-5 text-sm leading-6 text-ink/85" role="note"><strong>{t("demoFamilyTitle")}: {h.adults.map((a) => a.name).join(" & ")}{h.children.length > 0 && <> · {h.children.map((c) => c.name).join(" & ")}</>}.</strong> {t("demoFamilyNote")}</p>}
                  <SectionCard>
          <SectionTitle icon={<Users size={17} />}>{t("settingsFamilyTitle")} · {t("settingsBudgetTitle")}</SectionTitle>
        <p className="mt-1 text-sm text-ink/70">{t("settingsFamilyHint")} {t("settingsBudgetHint")}</p>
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
                <span className="mt-1 block text-xs text-ink/70">{t("leaveUsed")}: {leaveUsedAccepted(adult.id)} / {adult.annualLeaveDays} {t("leaveDaysShort")}</span>
              </div>
            ))}
            <ChildrenControls compact />
          </div>
          <p className="mt-4 text-xs leading-5 text-ink/70">
            {t("source")}: {built.publicHolidays.sourceName} ({built.publicHolidays.confidence}).
            {built.schoolHolidays.supported ? ` School: ${built.schoolHolidays.sourceName}${built.schoolHolidays.verifiedAt ? `, verified ${built.schoolHolidays.verifiedAt}` : ""}.` : ` ${built.schoolHolidays.note}`}
          </p>
        </SectionCard>
                  <SectionCard>
          <SectionTitle icon={<Wallet size={17} />}>{t("assumptionsTitle")}</SectionTitle>
          <p className="mt-1 text-sm text-ink/70">{t("assumptionsHint")}</p>
          <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
            {([["stayPerNightEur", t("stayPerNight")], ["onSitePerDayEur", t("onSitePerDay")], ["carPerDayEur", t("carPerDay")]] as const).map(([key, label]) => (
              <div key={key}>
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink/70">{label}</span>
                <NumberStepper ariaLabel={label} value={state.assumptions[key]} min={0} max={2000} step={5} suffix="€"
                  onChange={(next) => update((st) => ({ ...st, assumptions: { ...st.assumptions, [key]: next } }))} />
              </div>
            ))}
          </div>
        </SectionCard>
        <details className="rounded-[1.75rem] bg-white p-5 shadow-soft sm:p-7">
          <summary className="cursor-pointer text-base font-extrabold tracking-tight">{t("closures")} · {t("optionalDetails")}</summary>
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
        </details>
                  <details className="rounded-[1.75rem] bg-white p-5 shadow-soft sm:p-7">
          <summary className="cursor-pointer text-base font-extrabold tracking-tight">{t("whoIsFree")} · {t("calendar")} {state.year}</summary>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            {months.map((m) => (
              <div key={m.key} className={`rounded-2xl px-2 py-3.5 ${m.starting.length ? "bg-ocean text-white shadow-sm" : "bg-sand"}`}>
                <div className="text-xs font-extrabold capitalize">{m.long}</div>
                <div className={`mt-1 text-[10px] leading-4 ${m.starting.length ? "text-white/80" : "text-ink/70"}`}>
                  {m.events.length} holidays{m.starting.length ? ` · ${m.starting.length} trip${m.starting.length > 1 ? "s" : ""}` : ""}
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
        </details>
        </div>
      )}
      {built.warnings.length > 0 && (
        <div className="mt-5 rounded-[1.75rem] bg-[#FFF3D6] p-5 text-sm leading-6 text-amber-900" role="note">
          {built.warnings.map((w) => <p key={w}>⚠️ {w}</p>)}
        </div>
      )}
      {notice && <p className="mt-5 rounded-[1.75rem] bg-moss p-5 text-sm font-semibold text-emerald-900" role="status">{notice}</p>}

      {/* OVERVIEW: totals + whole-year mini-calendars + chosen trips only.
          No per-month vacation lists — that was the infinite page. */}
      <section id="overview" className="mt-6 scroll-mt-36">
        <SectionCard>
          <SectionTitle icon={<CalendarDays size={17} />}>{t("myYearOverview")} · {state.year}</SectionTitle>
          <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <StatPill tone="sky" icon={<CalendarDays size={18} />} value={String(yearDaysAway)} label={`${t("daysAway")} · ${accepted.length} ${t("tripsWord")}`} />
            <StatPill tone="sand" icon={<Luggage size={18} />} value={h.adults.map((a) => `${a.annualLeaveDays - leaveUsedAccepted(a.id)}`).join(" + ")} label={t("leaveLeft")} />
            <StatPill tone="coral" icon={<Wallet size={18} />} value={formatEur(language, Math.max(0, h.budgetEur - yearBudgetUsed))} label={`${t("budgetLeft")} · ~${formatEur(language, yearBudgetUsed)}`} />
            <StatPill tone="leaf" icon={<Leaf size={18} />} value={`${Math.round(yearCo2)} kg`} label="CO₂e" />
          </div>
          <div className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {h.adults.map((a) => {
              const used = leaveUsedAccepted(a.id);
              return (
                <div key={a.id}>
                  <div className="flex items-baseline justify-between gap-2 text-xs font-semibold">
                    <span>{a.name}</span>
                    <span className="text-ink/70">{used}/{a.annualLeaveDays} {t("leaveDaysShort")}</span>
                  </div>
                  <span className="mt-1 block h-2.5 overflow-hidden rounded-full bg-sand"><span className="block h-full rounded-full bg-ocean" style={{ width: `${a.annualLeaveDays ? Math.min(100, (used / a.annualLeaveDays) * 100) : 0}%` }} /></span>
                </div>
              );
            })}
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs font-semibold">
                <span>{t("plannedWord")} ~{formatEur(language, yearBudgetUsed)}</span>
                <span className="text-ink/70">{t("bookedWord")} {formatEur(language, yearBookedEur)} / {formatEur(language, h.budgetEur)}</span>
              </div>
              <span className="relative mt-1 block h-2.5 overflow-hidden rounded-full bg-sand">
                <span className="block h-full rounded-full bg-coral/60" style={{ width: `${h.budgetEur ? Math.min(100, (yearBudgetUsed / h.budgetEur) * 100) : 0}%` }} />
                <span className="absolute inset-y-0 left-0 rounded-full bg-ember" style={{ width: `${h.budgetEur ? Math.min(100, (yearBookedEur / h.budgetEur) * 100) : 0}%` }} />
              </span>
            </div>
          </div>

          {/* Whole year at a glance: 12 mini-calendars, trips painted in. */}
          <div className="mt-5">
            <YearGrid year={state.year} language={language} marks={yearMarks} monthTrips={monthTrips}
              labels={gridLabels}
              onFocusTrip={focusTrip} />
          </div>

          {/* Chosen / desired trips: one chronological card each, nothing else. */}
          {myTrips.length === 0 ? (
            <div className="mt-5 rounded-3xl bg-sky/60 p-5">
              <p className="font-extrabold">{t("noTripsYet")}</p>
              <p className="mt-1 text-sm leading-6 text-ink/80">{t("noTripsHint")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => toggleSection("modes", true)} className={btnPrimary}>{t("compareModes")}<ChevronRight size={15} /></button>
                <button type="button" onClick={() => toggleSection("ideas", true)} className={btnGhost}>{t("ideasTitle")} ({ideaGroups.length})</button>
              </div>
            </div>
          ) : (
            <>
              <h3 className="mt-6 text-base font-extrabold tracking-tight">{t("chosenTitle")} · {myTrips.length}</h3>
              <div className="mt-3 grid gap-2.5 lg:grid-cols-2">
                {myTrips.map((o) => {
                  const planned = state.decisions[o.id] === "accepted";
                  const dest = chosenDestinations.get(o.id);
                  const booked = bookedFor(o);
                  return (
                    <article key={o.id} id={`trip-${o.id}`} className={`scroll-mt-40 rounded-3xl border-2 p-4 transition-shadow ${planned ? "border-ocean/50 bg-sky/40" : "border-dashed border-ink/20 bg-white"} ${highlightId === o.id ? "ring-4 ring-coral/70" : ""}`}>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                        <div className="min-w-0 flex-1">
                          <p className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-extrabold tracking-tight">{dest ? `${dest.name} · ${dest.country}` : o.title}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${planned ? "bg-ocean text-white" : "bg-sand text-ink/75"}`}>{statusLabel(o)}</span>
                          </p>
                          <p className="mt-0.5 text-sm text-ink/75">
                            {o.title} · {formatDate(language, o.startDate)} – {formatDate(language, o.endDate)} · {o.calendarDays} {t("daysShort")}
                            {booked.bookedEur > 0 && <> · {t("bookedWord")} {formatEur(language, booked.bookedEur)}</>}
                          </p>
                          {booked.nextDeadline && (
                            <p className="mt-1.5 inline-block rounded-lg bg-[#FFF3D6] px-2 py-1 text-[11px] font-extrabold text-amber-900">⏰ {t("nextCancellation")}: {formatDate(language, booked.nextDeadline)}</p>
                          )}
                        </div>
                        <span className="text-right">
                          <span className="block text-lg font-extrabold tracking-tight">~{formatEur(language, o.estimatedCostEur)}</span>
                          <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink/60">{t("estimate")}</span>
                        </span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {planned ? (
                          <>
                            <button onClick={() => createTrip(o, dest?.name, dest?.countryCode)} className={btnPrimary}>{t("planThisTripBtn")}<ChevronRight size={15} /></button>
                            <button onClick={() => setDecision(o, "saved")} className={btnGhost}>{t("removeFromYear")}</button>
                          </>
                        ) : (
                          <>
                            <button onClick={() => setDecision(o, "accepted")} className={btnPrimary}><Plus size={15} />{t("addToMyYear")}</button>
                            <button onClick={() => setDecision(o, "rejected")} className={btnGhost}>{t("removeFromYear")}</button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
          <p className="mt-4 text-xs leading-5 text-ink/70">
            {t("source")}: {built.publicHolidays.sourceName} ({built.publicHolidays.confidence}).
            {built.schoolHolidays.supported ? ` ${t("schoolClosed")}: ${built.schoolHolidays.sourceName}.` : ` ${built.schoolHolidays.note}`}
          </p>
        </SectionCard>
      </section>

      {/* SUGGESTIONS: ideas to add to the year above. */}
      <section id="suggestions" className="mt-8 scroll-mt-36">
        <h2 className="text-2xl font-extrabold tracking-tight">{t("suggestionsTitle")}</h2>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-ink/70">{t("suggestionsHint")}</p>
        <div className="mt-5 space-y-4">
        {panelHeader("modes", modesOpen, t("compareModes"), t("modesCollapsedHint"))}
        {modesOpen && plans && (
        <SectionCard>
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
              const richerGain = richerPlan ? richerPlan.totalCalendarDays - maxPlan.totalCalendarDays : 0;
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
                      {t("addPlanToYear")}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="mt-4 flex items-center gap-2 text-xs text-ink/70"><Leaf size={14} className="text-leaf" />{t("indicativeEstimate")} {t("firstTripFree")}; {t("additionalTrip").toLowerCase()}.</p>
        </SectionCard>
        )}
        {panelHeader("ideas", ideasOpen, `${t("ideasTitle")} (${ideaGroups.length})`, t("suggestionsHint"))}
        {ideasOpen && (
        <SectionCard>
          <SectionTitle icon={<MapPin size={17} />}
            action={<span className="rounded-full bg-sand px-3 py-1.5 text-xs font-bold text-ink/75">
              {ideaGroups.length} {t("recommendedWindows")} {t("ofPossible")} {allGroups.length} {t("possibleWindows")}
            </span>}>
            {t("candidateWindows")} {state.year}
          </SectionTitle>
          <div className="mt-5 space-y-4">
            {ideaGroups.map((group) => {
              const opp = chosenVariant(group);
              const decision = state.decisions[opp.id];
              const lead = leadDestinations.get(group.key);
              const alternatives = alternativesByGroup.get(group.key) ?? [];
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
                          <div className="flex flex-wrap items-center gap-2"><span className="text-sm font-extrabold uppercase tracking-wide text-ocean">{formatDate(language, opp.startDate)} – {formatDate(language, opp.endDate)}</span><span className="rounded-full bg-sand px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-ink/70">{statusLabel(opp)}</span></div>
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
                          <button aria-label={t("desired")} title={t("desired")} aria-pressed={decision === "saved"} onClick={() => setDecision(opp, decision === "saved" ? "rejected" : "saved")} className={`inline-flex h-11 items-center gap-1 rounded-full px-3.5 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ocean ${decision === "saved" ? "bg-ink text-white" : "bg-sand hover:bg-sky"}`}><Bookmark size={14} />{t("desired")}</button>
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

                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {decision === "accepted" ? (
                          <>
                            <span className="inline-flex min-h-11 items-center rounded-full bg-moss px-4 text-sm font-extrabold text-leaf">{t("inMyYear")}</span>
                            <button onClick={() => createTrip(opp, lead?.name, lead?.countryCode)} className={btnPrimary}>{t("planThisTripBtn")}<ChevronRight size={15} /></button>
                            <button onClick={() => setDecision(opp, "saved")} className={btnGhost}>{t("removeFromYear")}</button>
                          </>
                        ) : (
                          <button onClick={() => setDecision(opp, "accepted")} className={btnPrimary}><Plus size={15} />{t("addToMyYear")}</button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
            {ideaGroups.length === 0 && <PhotoEmptyState image={IMAGES.lakeGarda} title={t("empty")}><Link href="/discovery" className={btnPrimary}>{t("heroSecondary")}</Link></PhotoEmptyState>}
          </div>
        </SectionCard>
        )}
        </div>
      </section>

    </div>
  );
}
