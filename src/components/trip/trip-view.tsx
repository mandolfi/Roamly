"use client";
import clsx from "clsx";
import { useCallback, useMemo, useState, useTransition } from "react";
import { MapView, type MapMarker } from "@/components/map";
import { Notice } from "@/components/ui";
import { rich, useT } from "@/i18n/client";
import { msg } from "@/i18n/core";
import { areaCenter, areaDiagonalKm, MAX_AREA_KM, type Area, type Party } from "@/domain/trips/lodging";
import { withStatus } from "@/domain/trips/status";
import { hasRoadRoute, returnStopsOf } from "@/domain/trips/route";
import { haversineKm } from "@/domain/geo";
import type { BudgetRules } from "@/domain/household/types";
import type { TripPatch } from "@/domain/trips/schema";
import type { PoiCategory, Trip } from "@/domain/trips/types";
import { agentAction, saveTripAction, type AgentResult } from "@/app/trips/actions";
import { BookingsTab } from "./bookings";
import { LodgingTab } from "./lodging";
import { POI_CAT } from "./meta";
import { NotesTab } from "./notes";
import { Overview } from "./overview";
import { PlacesTab } from "./places";
import { PlanBar } from "./planner";
import { Events } from "./events";
import { TripStatusBar } from "./status";
import { HowWeGetThere } from "./transport";
import { GettingAround, TravelTimes } from "./getting-around";
import { usePlanner, type Planner } from "./use-planner";
import { RouteTab } from "./route";

export type Home = { lat: number; lng: number; name: string } | null;

export type TripCtx = {
  trip: Trip;
  update: (patch: TripPatch) => void;
  /** Replace the trip with a version the server already saved. */
  replace: (t: Trip) => void;
  runAgent: (kind: "stops" | "pois" | "lodging" | "mission", baseId?: string, area?: Area) => Promise<AgentResult>;
  agentBusy: string | null;
  pass: boolean;
  agentOn: boolean;
  rules: BudgetRules;
  home: Home;
  people: number;
  /** Who travels, as booking platforms need it. */
  party: Party;
  /** ISO country code of home, for vignettes and tolls. */
  homeCountry: string;
  planner: Planner;
  selected: string | null;
  select: (id: string | null) => void;
};

/** In the order a trip is planned. */
const TABS = [
  { id: "overview", label: msg("Overview") },
  { id: "transport", label: msg("Getting there") },
  { id: "route", label: msg("Route and days") },
  { id: "places", label: msg("What to see") },
  { id: "lodging", label: msg("Lodging") },
  { id: "bookings", label: msg("Bookings") },
  { id: "notes", label: msg("Decisions") },
] as const;
export type TabId = (typeof TABS)[number]["id"];

export function TripView(p: { trip: Trip; initialTab?: string; openPlan?: boolean; rules: BudgetRules; home: Home; pass: boolean; agentOn: boolean; people: number; party: Party; homeCountry: string }) {
  const { t: tr } = useT();
  const [saved, setTrip] = useState(p.trip);
  // Shown as the server will store it, without waiting for the answer.
  const trip = useMemo(() => withStatus(saved), [saved]);
  const [tab, setTab] = useState<TabId>(TABS.find((x) => x.id === p.initialTab)?.id ?? "overview");
  const [selected, select] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [agentBusy, setAgentBusy] = useState<string | null>(null);
  const [area, setArea] = useState<Area | null>(null);
  const [areaMsg, setAreaMsg] = useState<string | null>(null);
  const [cats, setCats] = useState<Set<PoiCategory>>(new Set(Object.keys(POI_CAT) as PoiCategory[]));

  const update = useCallback((patch: TripPatch) => {
    setTrip((t) => ({ ...t, ...patch }) as Trip);
    startSave(async () => {
      const r = await saveTripAction(p.trip.id, patch);
      setError(r.ok ? null : r.error ?? tr("Could not save"));
    });
  }, [p.trip.id, tr]);

  const runAgent = useCallback(async (kind: "stops" | "pois" | "lodging" | "mission", baseId?: string, box?: Area) => {
    setAgentBusy(kind + (box ? "area" : baseId ?? ""));
    try {
      const r = await agentAction(p.trip.id, kind, baseId, box);
      if (r.ok) setTrip(r.trip);
      return r;
    } finally {
      setAgentBusy(null);
    }
  }, [p.trip.id]);

  const planner = usePlanner(trip, setTrip);

  const road = hasRoadRoute(trip);
  const { markers, route } = useMemo(() => {
    const m: MapMarker[] = [];
    // Flying or by train, the map is about the place itself; home and stops belong to a drive.
    const back = road ? returnStopsOf(trip) : [];
    if (road && p.home) m.push({ id: "home", lat: p.home.lat, lng: p.home.lng, label: `${tr("Home")} · ${p.home.name}`, color: "#14313f", text: "⌂" });
    if (road) {
      trip.stops.forEach((s, i) => m.push({ id: `stop-${i}`, lat: s.lat, lng: s.lng, label: tr("Stop {n}: {name}", { n: i + 1, name: s.name }), color: "#0b4f6c", text: String(i + 1) }));
      back.forEach((s, i) => {
        if (!trip.stops.some((o) => o.name === s.name)) m.push({ id: `back-${i}`, lat: s.lat, lng: s.lng, label: `${tr("Way back")}: ${s.name}`, color: "#7a4fa0", text: String(i + 1) });
      });
    }
    // A country's centre is in the middle of nowhere: with bases far from it, the star only misleads.
    const lost = trip.destination && trip.bases.length > 0 && trip.bases.every((b) => haversineKm(b.place, trip.destination!) > 80);
    if (lost) trip.bases.forEach((b) => m.push({ id: `base-${b.id}`, lat: b.place.lat, lng: b.place.lng, label: b.place.name, color: "#e0563b", text: "★" }));
    if (trip.destination && !lost) m.push({ id: "dest", lat: trip.destination.lat, lng: trip.destination.lng, label: trip.destination.name, color: "#e0563b", text: "★" });
    // On the lodging tab every proposal is on the map; elsewhere only the chosen one.
    for (const b of trip.bases) {
      for (const l of b.lodgings) {
        if (l.lat == null || l.lng == null || (!l.chosen && tab !== "lodging")) continue;
        m.push({ id: `lodg-${l.id}`, lat: l.lat, lng: l.lng, label: l.chosen ? `${tr("Chosen")} · ${l.name}` : l.name, color: l.chosen ? "#1e9e72" : "#14313f", text: "🛏" });
      }
    }
    if (tab === "lodging") for (const b of trip.bases) for (const s of b.spots ?? []) m.push({ id: `spot-${s.id}`, lat: s.lat, lng: s.lng, label: s.name, color: "#c9880c", text: "📍" });
    for (const poi of trip.pois) if (cats.has(poi.category)) m.push({ id: `poi-${poi.id}`, lat: poi.lat, lng: poi.lng, label: poi.name, color: POI_CAT[poi.category].color });
    const r = road && trip.destination
      ? [...(p.home ? [p.home] : []), ...trip.stops, trip.destination, ...(p.home ? [...back, p.home] : [])]
      : undefined;
    return { markers: m, route: r };
  }, [trip, p.home, cats, road, tab, tr]);

  const ctx: TripCtx = { trip, update, replace: setTrip, runAgent, agentBusy, pass: p.pass, agentOn: p.agentOn, rules: p.rules, home: p.home, people: p.people, party: p.party, homeCountry: p.homeCountry, planner, selected, select };

  return (
    <div className="mx-auto max-w-7xl px-4 py-4">
      <div className="mb-3 space-y-2">
        <TripStatusBar c={ctx} />
        <PlanBar c={ctx} open={!!p.openPlan} goTo={setTab} />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-1 border-b border-line">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={clsx("-mb-px border-b-2 px-3 py-2 text-[13px] font-semibold", tab === t.id ? "border-blue text-blue" : "border-transparent text-muted hover:text-ink")}>{tr(t.id === "route" && !road ? msg("Days") : t.label)}</button>
        ))}
        <span className="ml-auto text-xs text-muted">{saving ? tr("Saving…") : tr("Saved")}</span>
      </div>
      {error && <div className="mb-3"><Notice>{error}</Notice></div>}
      <div className="grid gap-4 lg:grid-cols-[1fr_420px]">
        <div className="min-w-0">
          {tab === "overview" && <Overview c={ctx} />}
          {tab === "transport" && <div className="space-y-4"><HowWeGetThere c={ctx} /><TravelTimes c={ctx} /><GettingAround c={ctx} /></div>}
          {tab === "route" && <RouteTab c={ctx} />}
          {tab === "places" && <div className="space-y-4"><Events c={ctx} /><PlacesTab c={ctx} /></div>}
          {tab === "lodging" && <LodgingTab c={ctx} />}
          {tab === "bookings" && <BookingsTab c={ctx} />}
          {tab === "notes" && <NotesTab c={ctx} />}
        </div>
        <div className="h-fit space-y-2 lg:sticky lg:top-20">
          <div className="overflow-hidden rounded-lg border border-line bg-white">
            <MapView markers={markers} route={route} selectedId={selected} onSelect={(id) => select(id)} onViewChange={(a) => { setArea(a); setAreaMsg(null); }} className="h-[460px] w-full" />
          </div>
          {tab === "lodging" && trip.bases.length > 0 && (
            <AreaSearch area={area} msg={areaMsg} busy={agentBusy === "lodgingarea"} disabled={!!agentBusy || !p.agentOn}
              onSearch={async () => {
                if (!area) return;
                // The area belongs to the base nearest its centre.
                const c = areaCenter(area);
                const base = [...trip.bases].sort((a, b) => haversineKm(c, a.place) - haversineKm(c, b.place))[0];
                const r = await runAgent("lodging", base.id, area);
                setAreaMsg(r.ok ? tr("New proposals added to {name}.", { name: base.place.name }) : r.error === "paywall" ? tr("Lodging search is part of the Year Pass or Single trip.") : r.message ?? tr("The agent did not answer."));
              }} />
          )}
          {trip.pois.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {(Object.keys(POI_CAT) as PoiCategory[]).map((k) => (
                <button key={k} onClick={() => setCats((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; })}
                  className={clsx("flex items-center gap-1 rounded-sm border px-1.5 py-0.5 text-[11px] font-semibold", cats.has(k) ? "border-line bg-white" : "border-transparent text-muted line-through")}>
                  <span className="h-2 w-2 rounded-full" style={{ background: POI_CAT[k].color }} />{tr(POI_CAT[k].label)}
                </button>
              ))}
            </div>
          )}
          <p className="text-[11px] text-muted">{tr("Distances estimated as the crow flies × 1.25. Map © OpenStreetMap.")}</p>
        </div>
      </div>
    </div>
  );
}

export function AgentError({ r }: { r: AgentResult | null }) {
  const { t } = useT();
  if (!r || r.ok) return null;
  const text = {
    paywall: <>{rich(t("This is part of the {link}."), { link: <a className="underline" href="/pricing">{t("Year Pass or Single trip")}</a> })}</>,
    disabled: <>{t("The agent buttons are off. See how you use the AI in Account.")}</>,
    status: <>{t("Available once the trip is planned.")}</>,
    agent: <>{r.message}</>,
  }[r.error];
  return <div className="mt-2"><Notice>{text}</Notice></div>;
}

/** "Search lodging in this area": appears once the family moves or zooms the map on the lodging tab. */
function AreaSearch({ area, msg, busy, disabled, onSearch }: { area: Area | null; msg: string | null; busy: boolean; disabled: boolean; onSearch: () => void }) {
  const { t } = useT();
  if (!area) return <p className="text-xs text-muted">{t("Move or zoom the map to search lodging in a precise area.")}</p>;
  const km = areaDiagonalKm(area);
  return (
    <div className="space-y-1 text-xs">
      {km > MAX_AREA_KM
        ? <p className="text-muted">{t("Zoom in to search lodging in this area (now ~{km} km across, at most {max}).", { km: Math.round(km), max: MAX_AREA_KM })}</p>
        : <button disabled={disabled} onClick={onSearch} className="w-full rounded-md border border-blue bg-blue px-3 py-1.5 font-semibold text-white disabled:opacity-50">
            {busy ? t("Searching this area… (up to a minute)") : t("Search lodging in this area")}
          </button>}
      {msg && <p>{msg}</p>}
    </div>
  );
}
