"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, BedDouble, Car, Download, Leaf, Map as MapIcon, MapPin, Plus, Printer, Route, Search, Share2, Ticket, Trash2, Wallet } from "lucide-react";
import { DestinationPhoto, inputCls, labelCls, useApp } from "@/components/app-shell";
import { PageHero, SectionCard, SectionTitle, btnGhostOnPhoto, btnOcean, btnPrimary } from "@/components/page-hero";
import { IMAGES } from "@/lib/images";
import { TripRouteMap } from "@/components/trip-route-map";
import { formatDate, formatEur, formatKm } from "@/i18n/messages";
import type { ActivityCategory, TripPlan, TripTransportMode } from "@/domain/trips/types";
import { compareTransportModes, estimateTripEmissions, EMISSIONS_METHODOLOGY } from "@/domain/trips/emissions";
import { buildDailyItinerary } from "@/domain/trips/itinerary";
import { buildResearchLinks, RESEARCH_LINK_CATEGORIES } from "@/domain/research/links";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { newId } from "@/lib/local-state";
import { listHouseholdTrips, loadHouseholdTrip, saveHouseholdTrip } from "./actions";

const MODES: TripTransportMode[] = ["car", "rail", "flight", "bus", "ferry", "walk", "mixed"];
const CATEGORIES: ActivityCategory[] = ["sightseeing", "food", "nature", "museum", "family", "event", "other"];
function demoTrip(): TripPlan {
  return {
    id: newId("trip"), title: "Italian Riviera road trip (demo)", startDate: "2027-07-18", endDate: "2027-07-26",
    travellers: [
      { id: "adult-1", displayName: "Anna", ageBand: "adult" }, { id: "adult-2", displayName: "Ben", ageBand: "adult" },
      { id: "child-1", displayName: "Mia", ageBand: "child" }, { id: "child-2", displayName: "Leo", ageBand: "child" },
    ],
    stops: [
      { id: "s1", name: "Verona", countryCode: "IT", latitude: 45.4384, longitude: 10.9916, arrivalDate: "2027-07-18", departureDate: "2027-07-19" },
      { id: "s2", name: "Cinque Terre", countryCode: "IT", latitude: 44.1461, longitude: 9.6439, arrivalDate: "2027-07-19", departureDate: "2027-07-23" },
      { id: "s3", name: "Genoa", countryCode: "IT", latitude: 44.4056, longitude: 8.9333, arrivalDate: "2027-07-23", departureDate: "2027-07-24" },
      { id: "s4", name: "Nice", countryCode: "FR", latitude: 43.7102, longitude: 7.262, arrivalDate: "2027-07-24", departureDate: "2027-07-26" },
    ],
    transportLegs: [
      { id: "l1", fromStopId: "s1", toStopId: "s2", mode: "car", distanceKm: 230, estimatedCostEur: 90, travellers: 4, vehicleOccupancy: 4, fuelType: "petrol" },
      { id: "l2", fromStopId: "s2", toStopId: "s3", mode: "rail", distanceKm: 90, estimatedCostEur: 60, travellers: 4 },
      { id: "l3", fromStopId: "s3", toStopId: "s4", mode: "car", distanceKm: 190, estimatedCostEur: 80, travellers: 4, vehicleOccupancy: 4, fuelType: "petrol" },
    ],
    accommodations: [{ id: "a1", stopId: "s2", name: "Family apartment (idea)", checkIn: "2027-07-19", checkOut: "2027-07-23", estimatedTotalEur: 720, bookingStatus: "idea" }],
    activities: [{ id: "ac1", stopId: "s2", date: "2027-07-20", title: "Coastal hike and swim", category: "nature", estimatedCostEur: 0 }],
    days: [], budgetEur: 2450, currency: "EUR",
  };
}
export default function TripPage() {
  const { t, state, update, language } = useApp();
  const [selectedId, setSelectedId] = useState<string>("");
  const [notice, setNotice] = useState("");
  const [geoQuery, setGeoQuery] = useState("");
  const [geoResults, setGeoResults] = useState<Array<{ label: string; latitude: number; longitude: number }>>([]);
  const [researchItems, setResearchItems] = useState<Array<{ title?: string; label?: string; url?: string; provider?: string; price?: { amount: number; currency: string } }>>([]);
  const [researchNote, setResearchNote] = useState("");
  const trip = state.trips.find((x) => x.id === selectedId) ?? state.trips[state.trips.length - 1] ?? null;
  const emissions = useMemo(() => estimateTripEmissions(trip?.transportLegs ?? []), [trip]);
  const itinerary = useMemo(() => (trip ? buildDailyItinerary(trip) : []), [trip]);

  function patch(fn: (trip: TripPlan) => TripPlan) {
    if (!trip) return;
    update((s) => ({ ...s, trips: s.trips.map((x) => x.id === trip.id ? fn(x) : x) }));
  }
  function moveStop(index: number, dir: -1 | 1) {
    patch((x) => {
      const stops = [...x.stops];
      const j = index + dir;
      if (j < 0 || j >= stops.length) return x;
      [stops[index], stops[j]] = [stops[j], stops[index]];
      return { ...x, stops };
    });
  }
  async function geocode() {
    setNotice("");
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(geoQuery)}&limit=5&language=${language}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? t("notConfigured"));
      setGeoResults(data.results ?? []);
    } catch (e) { setNotice(e instanceof Error ? e.message : t("error")); }
  }
  async function routeLeg(legId: string) {
    if (!trip) return;
    const leg = trip.transportLegs.find((l) => l.id === legId);
    const from = trip.stops.find((s) => s.id === leg?.fromStopId);
    const to = trip.stops.find((s) => s.id === leg?.toStopId);
    if (!leg || from?.latitude == null || to?.latitude == null) { setNotice("Add coordinates to both stops first (geocode search)."); return; }
    const mode = leg.mode === "walk" ? "walking" : "driving";
    try {
      const res = await fetch(`/api/routing?mode=${mode}&coords=${from.longitude},${from.latitude};${to.longitude},${to.latitude}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Routing unavailable");
      const km = Math.round((data.distanceMeters ?? 0) / 100) / 10;
      patch((x) => ({ ...x, transportLegs: x.transportLegs.map((l) => l.id === legId ? { ...l, distanceKm: km } : l) }));
      setNotice(`Route ${data.source}: ${formatKm(language, km)}, ~${Math.round((data.durationSeconds ?? 0) / 60)} min. ${data.warning ?? ""}`);
    } catch (e) { setNotice(e instanceof Error ? e.message : t("error")); }
  }
  async function research() {
    if (!trip) return;
    setResearchNote(t("loading"));
    try {
      const res = await fetch("/api/research", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ destination: trip.stops[0]?.name ?? trip.title, originCity: state.household.city, startDate: trip.startDate, endDate: trip.endDate, adults: trip.travellers.filter((x) => x.ageBand === "adult").length, children: trip.travellers.filter((x) => x.ageBand === "child").length }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? t("error"));
      setResearchItems(data.items ?? []);
      setResearchNote(`${data.source} · ${data.providerStatus} · ${data.disclaimer ?? ""} ${data.warning ?? ""}`);
    } catch (e) { setResearchNote(e instanceof Error ? e.message : t("error")); }
  }
  async function cloudSave() {
    if (!trip) return;
    if (!hasSupabaseEnv()) { setNotice(t("notConfigured") + " Trip is saved in this browser."); return; }
    const list = await listHouseholdTrips();
    const householdId = list.households[0]?.id;
    if (!householdId) { setNotice(list.error ?? "Create a household in Account first."); return; }
    const result = await saveHouseholdTrip(householdId, trip);
    setNotice(result.error ?? "Saved to your household (shared with members).");
  }
  async function cloudLoad() {
    if (!hasSupabaseEnv()) { setNotice(t("notConfigured")); return; }
    const list = await listHouseholdTrips();
    const first = list.trips[0];
    if (!first) { setNotice(list.error ?? t("empty")); return; }
    const loaded = await loadHouseholdTrip(first.id);
    if (!loaded.trip) { setNotice(loaded.error ?? t("error")); return; }
    update((s) => ({ ...s, trips: [...s.trips.filter((x) => x.id !== loaded.trip!.id), loaded.trip!] }));
    setSelectedId(loaded.trip.id);
    setNotice("Loaded shared household trip.");
  }
  if (!trip) {
    return (
      <div className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
        <PageHero image={IMAGES.italianRiviera} size="lg" eyebrow={t("navTrip")} title={t("tripPlanner")} subtitle={t("empty")}>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/year" className={btnPrimary}>{t("heroCta")}</Link>
            <button className={btnGhostOnPhoto}
              onClick={() => { const d = demoTrip(); update((s) => ({ ...s, trips: [...s.trips, d] })); setSelectedId(d.id); }}>
              Load demo road trip
            </button>
          </div>
        </PageHero>
      </div>
    );
  }
  const transportCost = trip.transportLegs.reduce((sum, l) => sum + (l.estimatedCostEur ?? 0), 0);
  const stayCost = trip.accommodations.reduce((sum, a) => sum + a.estimatedTotalEur, 0);
  const activityCost = trip.activities.reduce((sum, a) => sum + a.estimatedCostEur, 0);
  const links = buildResearchLinks({
    destination: trip.stops[0]?.name ?? trip.title, originCity: state.household.city,
    startDate: trip.startDate, endDate: trip.endDate,
    adults: trip.travellers.filter((x) => x.ageBand === "adult").length,
    children: trip.travellers.filter((x) => x.ageBand === "child").length,
    categories: [...RESEARCH_LINK_CATEGORIES],
  });
  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6">
      <PageHero
        image={IMAGES.italianRiviera}
        size="md"
        eyebrow={<><MapPin size={13} /> {t("tripPlanner")}</>}
        title={trip.title}
        subtitle={<>{formatDate(language, trip.startDate)} – {formatDate(language, trip.endDate)} · {trip.travellers.map((x) => x.displayName).join(", ")}</>}
      >
        <div className="flex flex-wrap gap-2 print:hidden">
          <select aria-label={t("myTrips")} className="min-h-11 rounded-full border-0 bg-white px-4 py-2.5 text-sm font-bold text-ink shadow-sm outline-none focus:ring-2 focus:ring-ocean" value={trip.id} onChange={(e) => setSelectedId(e.target.value)}>
            {state.trips.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
          </select>
          <button className={btnPrimary} onClick={cloudSave}>Save to household</button>
          <button className={btnGhostOnPhoto} onClick={cloudLoad}>Load shared</button>
          <button className={btnGhostOnPhoto} onClick={() => window.print()}><Printer size={15} />{t("exportPdf")}</button>
          <button className={btnGhostOnPhoto}
            onClick={() => {
              const url = URL.createObjectURL(new Blob([JSON.stringify(trip, null, 2)], { type: "application/json" }));
              const a = document.createElement("a"); a.href = url; a.download = "roamly-trip.json"; a.click(); URL.revokeObjectURL(url);
            }}><Download size={15} />JSON</button>
          <button className={btnGhostOnPhoto}
            onClick={async () => { await navigator.clipboard.writeText(window.location.href).catch(() => {}); setNotice("Link copied. Household members see the shared trip after cloud save."); }}>
            <Share2 size={15} />{t("share")}
          </button>
        </div>
      </PageHero>
      {notice && <p className="mt-5 rounded-[1.4rem] bg-sky/70 px-5 py-4 text-sm font-semibold" role="status">{notice}</p>}

      <section className="mt-6 grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <SectionCard className="!p-0 overflow-hidden">
            <DestinationPhoto name={trip.stops[1]?.name ?? trip.title} className="h-52 w-full sm:h-64" />
            <div className="grid gap-4 p-5 sm:grid-cols-3 sm:p-7">
              <label className={labelCls}>Title<input className={inputCls} value={trip.title} onChange={(e) => patch((x) => ({ ...x, title: e.target.value }))} /></label>
              <label className={labelCls}>Start<input type="date" className={inputCls} value={trip.startDate} onChange={(e) => patch((x) => ({ ...x, startDate: e.target.value }))} /></label>
              <label className={labelCls}>End<input type="date" className={inputCls} value={trip.endDate} onChange={(e) => patch((x) => ({ ...x, endDate: e.target.value }))} /></label>
            </div>
          </SectionCard>

          <SectionCard className="!p-0 overflow-hidden">
            <div className="p-5 pb-0 sm:p-7 sm:pb-0"><SectionTitle icon={<MapIcon size={17} />}>Map &amp; route</SectionTitle>
              <p className="mt-1 text-xs text-ink/50">OpenStreetMap tiles; driving route preview via OSRM where available, dashed straight-line fallback otherwise.</p></div>
            <div className="p-3 sm:p-4"><TripRouteMap stops={trip.stops} /></div>
          </SectionCard>

          <SectionCard>
            <div className="flex items-center justify-between">
              <SectionTitle icon={<MapPin size={17} />}>Stops</SectionTitle>
              <button className={`${btnOcean} print:hidden`}
                onClick={() => patch((x) => ({ ...x, stops: [...x.stops, { id: newId("stop"), name: "New stop", countryCode: "", arrivalDate: x.endDate, departureDate: x.endDate }] }))}>
                <Plus size={14} />{t("add")}
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {trip.stops.map((stop, i) => (
                <fieldset key={stop.id} className="grid gap-3 overflow-hidden rounded-[1.4rem] border border-ink/5 bg-sand/50 p-4 sm:grid-cols-[1fr_90px_150px_150px_auto]">
                  <div className="relative -m-4 mb-0 sm:col-span-5">
                    <DestinationPhoto name={stop.name} className="h-24 w-full sm:h-28" />
                    <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-extrabold text-ink backdrop-blur"><MapPin size={13} className="text-coral" />{i + 1}. {stop.name}</span>
                  </div>
                  <label className={labelCls}><MapPin className="mr-1 inline" size={13} />Stop
                    <input className={inputCls} value={stop.name} onChange={(e) => patch((x) => ({ ...x, stops: x.stops.map((s) => s.id === stop.id ? { ...s, name: e.target.value } : s) }))} /></label>
                  <label className={labelCls}>Country<input className={inputCls} maxLength={2} value={stop.countryCode} onChange={(e) => patch((x) => ({ ...x, stops: x.stops.map((s) => s.id === stop.id ? { ...s, countryCode: e.target.value.toUpperCase() } : s) }))} /></label>
                  <label className={labelCls}>Arrival<input type="date" className={inputCls} value={stop.arrivalDate} onChange={(e) => patch((x) => ({ ...x, stops: x.stops.map((s) => s.id === stop.id ? { ...s, arrivalDate: e.target.value } : s) }))} /></label>
                  <label className={labelCls}>Departure<input type="date" className={inputCls} value={stop.departureDate} onChange={(e) => patch((x) => ({ ...x, stops: x.stops.map((s) => s.id === stop.id ? { ...s, departureDate: e.target.value } : s) }))} /></label>
                  <div className="flex items-end gap-1 print:hidden">
                    <button aria-label="Move up" className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-sm transition hover:bg-sky" onClick={() => moveStop(i, -1)}><ArrowUp size={15} /></button>
                    <button aria-label="Move down" className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-sm transition hover:bg-sky" onClick={() => moveStop(i, 1)}><ArrowDown size={15} /></button>
                    <button aria-label={t("remove")} className="grid h-11 w-11 place-items-center rounded-full bg-red-50 text-red-700 transition hover:bg-red-100" onClick={() => patch((x) => ({ ...x, stops: x.stops.filter((s) => s.id !== stop.id) }))}><Trash2 size={15} /></button>
                  </div>
                  <label className={`${labelCls} sm:col-span-5`}>Notes
                    <input className={inputCls} value={stop.notes ?? ""} onChange={(e) => patch((x) => ({ ...x, stops: x.stops.map((s) => s.id === stop.id ? { ...s, notes: e.target.value } : s) }))} /></label>
                </fieldset>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-2 print:hidden sm:flex-row">
              <input className={inputCls} placeholder="Search a place to add coordinates (Mapbox, login required)" value={geoQuery} onChange={(e) => setGeoQuery(e.target.value)} />
              <button className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-ink px-5 text-sm font-bold text-white transition hover:bg-ocean" onClick={geocode}><Search size={14} />Geocode</button>
            </div>
            {geoResults.length > 0 && (
              <ul className="mt-3 space-y-2">
                {geoResults.map((r) => (
                  <li key={r.label} className="flex items-center justify-between gap-3 rounded-xl bg-sand px-3 py-2 text-sm">
                    <span>{r.label} <span className="text-ink/45">({r.latitude.toFixed(3)}, {r.longitude.toFixed(3)})</span></span>
                    <button className="min-h-10 shrink-0 rounded-full bg-ocean px-4 text-xs font-bold text-white"
                      onClick={() => patch((x) => ({ ...x, stops: [...x.stops, { id: newId("stop"), name: r.label.split(",")[0], countryCode: "", latitude: r.latitude, longitude: r.longitude, arrivalDate: x.endDate, departureDate: x.endDate }] }))}>
                      + Stop
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>

          <SectionCard>
            <div className="flex items-center justify-between"><SectionTitle icon={<Route size={17} />}>{t("transport")}</SectionTitle>
              <button className={`${btnOcean} print:hidden`}
                onClick={() => trip.stops.length >= 2 && patch((x) => ({ ...x, transportLegs: [...x.transportLegs, { id: newId("leg"), fromStopId: x.stops[x.stops.length - 2].id, toStopId: x.stops[x.stops.length - 1].id, mode: "car", distanceKm: 100, estimatedCostEur: 50, travellers: x.travellers.length, vehicleOccupancy: x.travellers.length }] }))}>
                <Plus size={14} />{t("add")}
              </button></div>
            <div className="mt-4 space-y-3">
              {trip.transportLegs.map((leg) => (
                <fieldset key={leg.id} className="grid gap-2 rounded-[1.4rem] border border-ink/5 bg-sand/50 p-4 sm:grid-cols-3 lg:grid-cols-6">
                  <label className={labelCls}>From<select className={inputCls} value={leg.fromStopId} onChange={(e) => patch((x) => ({ ...x, transportLegs: x.transportLegs.map((l) => l.id === leg.id ? { ...l, fromStopId: e.target.value } : l) }))}>{trip.stops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
                  <label className={labelCls}>To<select className={inputCls} value={leg.toStopId} onChange={(e) => patch((x) => ({ ...x, transportLegs: x.transportLegs.map((l) => l.id === leg.id ? { ...l, toStopId: e.target.value } : l) }))}>{trip.stops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
                  <label className={labelCls}>Mode<select className={inputCls} value={leg.mode} onChange={(e) => patch((x) => ({ ...x, transportLegs: x.transportLegs.map((l) => l.id === leg.id ? { ...l, mode: e.target.value as TripTransportMode } : l) }))}>{MODES.map((m) => <option key={m}>{m}</option>)}</select></label>
                  <label className={labelCls}>Distance (km)<input type="number" min={0} className={inputCls} value={leg.distanceKm} onChange={(e) => patch((x) => ({ ...x, transportLegs: x.transportLegs.map((l) => l.id === leg.id ? { ...l, distanceKm: Math.max(0, Number(e.target.value)) } : l) }))} /></label>
                  <label className={labelCls}>Est. cost (€)<input type="number" min={0} className={inputCls} value={leg.estimatedCostEur ?? 0} onChange={(e) => patch((x) => ({ ...x, transportLegs: x.transportLegs.map((l) => l.id === leg.id ? { ...l, estimatedCostEur: Math.max(0, Number(e.target.value)) } : l) }))} /></label>
                  <div className="flex items-end gap-1 print:hidden">
                    <button className="min-h-11 rounded-full bg-white px-4 text-xs font-bold shadow-sm transition hover:bg-sky" onClick={() => routeLeg(leg.id)}>Route</button>
                    <button aria-label={t("remove")} className="grid h-11 w-11 place-items-center rounded-full bg-red-50 text-red-700 transition hover:bg-red-100" onClick={() => patch((x) => ({ ...x, transportLegs: x.transportLegs.filter((l) => l.id !== leg.id) }))}><Trash2 size={15} /></button>
                  </div>
                </fieldset>
              ))}
            </div>
          </SectionCard>

          <SectionCard>
            <SectionTitle icon={<MapPin size={17} />}>Day by day</SectionTitle>
            <ol className="relative mt-6 space-y-3 before:absolute before:bottom-6 before:left-[1.35rem] before:top-6 before:w-0.5 before:bg-sky sm:before:left-[7.6rem]">
              {itinerary.map((day, i) => {
                const stopName = trip.stops.find((st) => st.id === day.stopId)?.name ?? "";
                return (
                <li key={day.date + i} className="relative flex gap-3.5 rounded-[1.4rem] bg-sand/70 p-3.5 transition hover:bg-sand sm:gap-4 sm:p-4">
                  <DestinationPhoto name={stopName || trip.title} className="hidden h-24 w-28 shrink-0 rounded-2xl sm:block" />
                  <span className="z-10 grid h-11 w-11 shrink-0 place-items-center self-start rounded-full bg-ocean text-sm font-extrabold text-white shadow-sm ring-4 ring-white">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-extrabold tracking-tight">{formatDate(language, day.date)}{stopName ? <> · <span className="text-ocean">{stopName}</span></> : null}</div>
                    <div className="mt-1 text-xs leading-5 text-ink/60">{trip.activities.filter((a) => day.activityIds.includes(a.id)).map((a) => a.title).join(" · ") || "Free day"}</div>
                    <input className={`${inputCls} mt-2.5 !bg-white`} placeholder="Day notes…" value={trip.days.find((d) => d.date === day.date)?.notes ?? ""}
                      onChange={(e) => patch((x) => {
                        const existing = x.days.find((d) => d.date === day.date);
                        const days = existing
                          ? x.days.map((d) => d.date === day.date ? { ...d, notes: e.target.value } : d)
                          : [...x.days, { date: day.date, stopId: day.stopId ?? x.stops[0]?.id ?? "", activityIds: [], notes: e.target.value }];
                        return { ...x, days };
                      })} />
                  </div>
                </li>
                );
              })}
            </ol>
          </SectionCard>

          <SectionCard>
            <div className="flex items-center justify-between"><SectionTitle icon={<BedDouble size={17} />}>{t("accommodation")} &amp; activities</SectionTitle>
              <div className="flex gap-2 print:hidden">
                <button className={btnOcean}
                  onClick={() => patch((x) => ({ ...x, accommodations: [...x.accommodations, { id: newId("stay"), stopId: x.stops[0]?.id ?? "", name: "New stay", checkIn: x.startDate, checkOut: x.endDate, estimatedTotalEur: 300, bookingStatus: "idea" }] }))}>+ Stay</button>
                <button className={btnOcean}
                  onClick={() => patch((x) => ({ ...x, activities: [...x.activities, { id: newId("act"), stopId: x.stops[0]?.id ?? "", date: x.startDate, title: "New activity", category: "sightseeing", estimatedCostEur: 0 }] }))}>+ Activity</button>
              </div></div>
            <div className="mt-4 space-y-3">
              {trip.accommodations.map((stay) => (
                <fieldset key={stay.id} className="grid gap-2 rounded-[1.4rem] border border-ink/5 bg-sand/50 p-4 sm:grid-cols-4">
                  <label className={labelCls}>Stay<input className={inputCls} value={stay.name} onChange={(e) => patch((x) => ({ ...x, accommodations: x.accommodations.map((a) => a.id === stay.id ? { ...a, name: e.target.value } : a) }))} /></label>
                  <label className={labelCls}>Check-in<input type="date" className={inputCls} value={stay.checkIn} onChange={(e) => patch((x) => ({ ...x, accommodations: x.accommodations.map((a) => a.id === stay.id ? { ...a, checkIn: e.target.value } : a) }))} /></label>
                  <label className={labelCls}>Check-out<input type="date" className={inputCls} value={stay.checkOut} onChange={(e) => patch((x) => ({ ...x, accommodations: x.accommodations.map((a) => a.id === stay.id ? { ...a, checkOut: e.target.value } : a) }))} /></label>
                  <label className={labelCls}>Est. total (€)
                    <span className="flex gap-1"><input type="number" min={0} className={inputCls} value={stay.estimatedTotalEur} onChange={(e) => patch((x) => ({ ...x, accommodations: x.accommodations.map((a) => a.id === stay.id ? { ...a, estimatedTotalEur: Math.max(0, Number(e.target.value)) } : a) }))} />
                    <button aria-label={t("remove")} className="rounded-xl bg-red-50 px-3 text-red-700 print:hidden" onClick={() => patch((x) => ({ ...x, accommodations: x.accommodations.filter((a) => a.id !== stay.id) }))}><Trash2 size={15} /></button></span></label>
                </fieldset>
              ))}
              {trip.activities.map((act) => (
                <fieldset key={act.id} className="grid gap-2 rounded-[1.4rem] border border-ink/5 bg-sand/50 p-4 sm:grid-cols-4">
                  <label className={labelCls}>Activity<input className={inputCls} value={act.title} onChange={(e) => patch((x) => ({ ...x, activities: x.activities.map((a) => a.id === act.id ? { ...a, title: e.target.value } : a) }))} /></label>
                  <label className={labelCls}>Date<input type="date" className={inputCls} value={act.date} onChange={(e) => patch((x) => ({ ...x, activities: x.activities.map((a) => a.id === act.id ? { ...a, date: e.target.value } : a) }))} /></label>
                  <label className={labelCls}>Category<select className={inputCls} value={act.category} onChange={(e) => patch((x) => ({ ...x, activities: x.activities.map((a) => a.id === act.id ? { ...a, category: e.target.value as ActivityCategory } : a) }))}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
                  <label className={labelCls}>Est. cost (€)
                    <span className="flex gap-1"><input type="number" min={0} className={inputCls} value={act.estimatedCostEur} onChange={(e) => patch((x) => ({ ...x, activities: x.activities.map((a) => a.id === act.id ? { ...a, estimatedCostEur: Math.max(0, Number(e.target.value)) } : a) }))} />
                    <button aria-label={t("remove")} className="rounded-xl bg-red-50 px-3 text-red-700 print:hidden" onClick={() => patch((x) => ({ ...x, activities: x.activities.filter((a) => a.id !== act.id) }))}><Trash2 size={15} /></button></span></label>
                </fieldset>
              ))}
            </div>
          </SectionCard>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <SectionCard>
            <SectionTitle icon={<Wallet size={17} />}>{t("budget")} ({t("estimate").toLowerCase()})</SectionTitle>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2"><dt className="flex items-center gap-2 text-ink/60"><span className="grid h-8 w-8 place-items-center rounded-xl bg-sky/80 text-ocean"><Car size={15} /></span>{t("transport")}</dt><dd className="font-extrabold">{formatEur(language, transportCost)}</dd></div>
              <div className="flex items-center justify-between gap-2"><dt className="flex items-center gap-2 text-ink/60"><span className="grid h-8 w-8 place-items-center rounded-xl bg-[#FDECE4] text-[#9A3412]"><BedDouble size={15} /></span>{t("accommodation")}</dt><dd className="font-extrabold">{formatEur(language, stayCost)}</dd></div>
              <div className="flex items-center justify-between gap-2"><dt className="flex items-center gap-2 text-ink/60"><span className="grid h-8 w-8 place-items-center rounded-xl bg-[#FBF3E4] text-[#B45309]"><Ticket size={15} /></span>Activities</dt><dd className="font-extrabold">{formatEur(language, activityCost)}</dd></div>
              <div className="flex items-end justify-between gap-2 border-t border-ink/10 pt-3.5"><dt className="font-bold">Total</dt><dd className="text-2xl font-extrabold tracking-tight">{formatEur(language, transportCost + stayCost + activityCost)}</dd></div>
            </dl>
            <div className="mt-4 flex items-center gap-3 rounded-[1.4rem] bg-[#E7F2EA] px-4 py-3.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-leaf/20 text-leaf"><Leaf size={18} /></span>
              <span><strong className="block text-lg font-extrabold leading-tight">{Math.round(emissions.totalKgCo2e)} kg CO₂e</strong>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-ink/55">{t("sustainability")}</span></span>
            </div>
            <label className={`${labelCls} mt-4`}>{t("budget")} (€)
              <input type="number" min={0} step={50} className={inputCls} value={trip.budgetEur} onChange={(e) => patch((x) => ({ ...x, budgetEur: Math.max(0, Number(e.target.value)) }))} /></label>
            <p className="mt-2 text-xs text-ink/50">{t("indicativeEstimate")}</p>
          </SectionCard>
          <SectionCard className="!bg-[#E7F2EA]">
            <h2 className="flex items-center gap-2 font-extrabold"><Leaf className="text-leaf" size={18} />{t("sustainability")}</h2>
            <p className="mt-3 text-3xl font-extrabold">{Math.round(emissions.totalKgCo2e)} <span className="text-sm font-semibold text-ink/55">{t("co2PerTrip")}</span></p>
            <p className="mt-1 text-sm text-ink/60">{Math.round(emissions.perTravellerKgCo2e)} {t("co2PerPerson")}</p>
            <ul className="mt-3 space-y-1 text-xs leading-5 text-ink/60">
              {emissions.legs.map((leg) => <li key={leg.legId}>{leg.mode}: {Math.round(leg.kgCo2e)} kg{leg.note ? ` — ${leg.note}` : ""}</li>)}
            </ul>
            <p className="mt-3 text-[11px] leading-4 text-ink/50">{emissions.methodology} Methodology {EMISSIONS_METHODOLOGY.version}, uncertainty ±{EMISSIONS_METHODOLOGY.uncertaintyPercent}%.</p>
            <h3 className="mt-4 text-xs font-extrabold">Same distance, other modes (per person)</h3>
            <ul className="mt-2 space-y-1 text-xs text-ink/65">
              {compareTransportModes(trip.transportLegs.reduce((sum, l) => sum + l.distanceKm, 0), trip.travellers.length).map((c) => (
                <li key={c.mode} className="flex justify-between gap-2"><span className="capitalize">{c.mode}</span><span><strong>{Math.round(c.kgCo2ePerPerson)} kg</strong>{c.savingVsFlightPercent > 0 ? ` · −${c.savingVsFlightPercent}% vs flight` : ""}</span></li>
              ))}
            </ul>
            <Link href="/advisor" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-leaf px-5 text-sm font-bold text-white print:hidden">{t("navAdvisor")} →</Link>
          </SectionCard>
          <SectionCard className="print:hidden">
            <SectionTitle icon={<Search size={17} />}>{t("research")}</SectionTitle>
            <p className="mt-1 text-xs leading-5 text-ink/50">External searches only — prices and availability are checked on the provider site, never invented here.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {links.map((link) => (
                <span key={link.category} className="inline-flex overflow-hidden rounded-full bg-sand text-[11px] font-bold">
                  <a href={link.url} target="_blank" rel="noreferrer" className="px-3 py-2 text-ocean hover:underline">{link.label}</a>
                  <button aria-label={`Shortlist ${link.label}`} className="bg-ink/5 px-2"
                    onClick={() => update((s) => ({ ...s, shortlist: [...s.shortlist, { id: newId("short"), category: link.category, label: `${link.label} — ${trip.stops[0]?.name ?? trip.title}`, url: link.url, status: "shortlisted" }] }))}>+</button>
                </span>
              ))}
            </div>
            <button className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-ink px-4 text-sm font-bold text-white transition hover:bg-ocean" onClick={research}>Live provider research (if configured)</button>
            {researchNote && <p className="mt-3 text-[11px] leading-4 text-ink/55">{researchNote}</p>}
            {researchItems.length > 0 && (
              <ul className="mt-3 space-y-2 text-sm">
                {researchItems.slice(0, 8).map((item, i) => (
                  <li key={i} className="rounded-xl bg-sand px-3 py-2">
                    {item.url ? <a href={item.url} target="_blank" rel="noreferrer" className="font-semibold text-ocean hover:underline">{item.title ?? item.label}</a> : <strong>{item.title ?? item.label}</strong>}
                    {item.price && <span className="block text-xs text-ink/55">{item.price.amount} {item.price.currency} · {item.provider}</span>}
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </aside>
      </section>
    </div>
  );
}
