"use client";

import { useEffect, useRef, useState } from "react";
import type { TripStop } from "@/domain/trips/types";

type LatLng = [number, number];
type RoadRoute = { coordinates: [number, number][]; distanceKm: number; durationMinutes: number };
type OsrmResponse = { code?: string; routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[] };
type LeafletMap = {
  setView(center: LatLng, zoom: number): LeafletMap;
  fitBounds(bounds: unknown, options?: { padding?: [number, number]; maxZoom?: number }): void;
  remove(): void;
};
type LeafletLayer = { addTo(map: LeafletMap): LeafletLayer; bindTooltip(content: HTMLElement): LeafletLayer };
type LeafletApi = {
  map(element: HTMLElement, options?: Record<string, unknown>): LeafletMap;
  tileLayer(url: string, options: Record<string, unknown>): LeafletLayer;
  marker(position: LatLng, options?: Record<string, unknown>): LeafletLayer;
  polyline(points: LatLng[], options?: Record<string, unknown>): LeafletLayer;
  divIcon(options: Record<string, unknown>): unknown;
  latLngBounds(points: LatLng[]): unknown;
};
declare global { interface Window { L?: LeafletApi } }

let leafletPromise: Promise<LeafletApi> | undefined;
function loadLeaflet(): Promise<LeafletApi> {
  if (typeof window === "undefined") return Promise.reject(new Error("Map is available in the browser only."));
  if (window.L) return Promise.resolve(window.L);
  if (!leafletPromise) {
    leafletPromise = new Promise((resolve, reject) => {
      if (!document.querySelector('link[data-roamly-leaflet]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        link.dataset.roamlyLeaflet = "true";
        document.head.appendChild(link);
      }
      const existing = document.querySelector<HTMLScriptElement>('script[data-roamly-leaflet]');
      if (existing) {
        existing.addEventListener("load", () => window.L ? resolve(window.L) : reject(new Error("Map library did not initialise.")), { once: true });
        existing.addEventListener("error", () => reject(new Error("Unable to load map library.")), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.async = true;
      script.dataset.roamlyLeaflet = "true";
      script.onload = () => window.L ? resolve(window.L) : reject(new Error("Map library did not initialise."));
      script.onerror = () => reject(new Error("Unable to load map library."));
      document.body.appendChild(script);
    });
  }
  return leafletPromise;
}

export function TripRouteMap({ stops }: { stops: TripStop[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  const [roadRoute, setRoadRoute] = useState<RoadRoute | null>(null);
  const [routeStatus, setRouteStatus] = useState<"idle" | "loading" | "ready" | "unavailable">("idle");
  const mappedStops = stops.filter(stop =>
    Number.isFinite(stop.latitude) && Number.isFinite(stop.longitude)
    && stop.latitude! >= -90 && stop.latitude! <= 90
    && stop.longitude! >= -180 && stop.longitude! <= 180
  );
  const stopKey = mappedStops.map(stop => `${stop.id}:${stop.latitude}:${stop.longitude}:${stop.name}`).join("|");

  useEffect(() => {
    let cancelled = false;
    setRoadRoute(null);
    if (mappedStops.length < 2) {
      setRouteStatus("idle");
      return () => { cancelled = true; };
    }
    setRouteStatus("loading");
    const coordinates = mappedStops.map(stop => `${stop.longitude},${stop.latitude}`).join(";");
    fetch(`https://router.project-osrm.org/route/v1/driving/${coordinates}?overview=full&geometries=geojson&steps=false`)
      .then(response => {
        if (!response.ok) throw new Error("Road routing service unavailable");
        return response.json() as Promise<OsrmResponse>;
      })
      .then(data => {
        if (cancelled) return;
        const route = data.routes?.[0];
        if (data.code !== "Ok" || !route) {
          setRouteStatus("unavailable");
          return;
        }
        setRoadRoute({
          coordinates: route.geometry.coordinates,
          distanceKm: route.distance / 1000,
          durationMinutes: route.duration / 60,
        });
        setRouteStatus("ready");
      })
      .catch(() => { if (!cancelled) setRouteStatus("unavailable"); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stopKey encodes every mapped stop coordinate/name
  }, [stopKey]);

  useEffect(() => {
    let cancelled = false;
    let activeMap: LeafletMap | null = null;
    setError("");
    if (!containerRef.current) return;
    loadLeaflet().then(L => {
      if (cancelled || !containerRef.current) return;
      const map = L.map(containerRef.current, { scrollWheelZoom: false });
      activeMap = map;
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      const points: LatLng[] = mappedStops.map(stop => [stop.latitude!, stop.longitude!]);
      if (!points.length) map.setView([48.1372, 11.5756], 5);
      else if (points.length === 1) map.setView(points[0], 9);
      else map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 8 });
      if (points.length > 1 && roadRoute) {
        const geometry: LatLng[] = roadRoute.coordinates.map(([longitude, latitude]) => [latitude, longitude]);
        L.polyline(geometry, { color: "#E97955", weight: 5, opacity: 0.95 }).addTo(map);
      } else if (points.length > 1) {
        L.polyline(points, { color: "#E97955", weight: 3, opacity: 0.45, dashArray: "7 8" }).addTo(map);
      }
      mappedStops.forEach((stop, index) => {
        const icon = L.divIcon({
          className: "",
          html: '<div style="width:30px;height:30px;border-radius:50%;background:#17384A;border:3px solid white;color:white;display:flex;align-items:center;justify-content:center;font:700 12px Arial;box-shadow:0 2px 8px #0005">' + (index + 1) + '</div>',
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        });
        const marker = L.marker([stop.latitude!, stop.longitude!], { icon }).addTo(map);
        const label = document.createElement("span");
        label.textContent = stop.name;
        marker.bindTooltip(label);
      });
    }).catch((reason: unknown) => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : "Map could not be loaded.");
    });
    return () => {
      cancelled = true;
      activeMap?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stopKey encodes every mapped stop coordinate/name
  }, [stopKey, roadRoute]);

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const remaining = Math.round(minutes % 60);
    return hours ? `${hours} h ${remaining} min` : `${remaining} min`;
  };

  return <div className="relative overflow-hidden rounded-[1.4rem] bg-[#E8EFEA] ring-1 ring-ink/10">
    <div ref={containerRef} className="h-[320px] w-full sm:h-[400px] lg:h-[460px]" role="region" aria-label="Interactive trip route map" />
    {error ? <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-white/95 p-3.5 text-xs text-ink shadow-soft backdrop-blur">{error} Check your internet connection and reload the page.</div> : null}
    {mappedStops.length > 1 ? <div className="absolute right-3 top-3 max-w-[230px] rounded-2xl bg-white/95 px-3.5 py-2.5 text-[11px] leading-4 text-ink shadow-soft backdrop-blur">{routeStatus === "loading" ? "Calculating indicative driving route…" : routeStatus === "ready" && roadRoute ? <><strong>{Math.round(roadRoute.distanceKm)} km</strong> driving · <strong>{formatDuration(roadRoute.durationMinutes)}</strong><div className="mt-1 text-[9px] text-ink/50">Indicative OSRM estimate, not live traffic.</div></> : routeStatus === "unavailable" ? "Driving route unavailable; showing straight-line stop connections." : "Driving route not available."}</div> : null}
    {!mappedStops.length ? <div className="absolute left-3 top-3 max-w-[85%] rounded-2xl bg-white/95 px-3.5 py-2.5 text-[11px] leading-4 text-ink/65 shadow-soft backdrop-blur">Add latitude and longitude to a stop to show it on the map.</div> : null}
    {mappedStops.length < stops.length ? <div className="absolute bottom-3 left-3 max-w-[85%] rounded-2xl bg-white/95 px-3.5 py-2.5 text-[11px] leading-4 text-ink/65 shadow-soft backdrop-blur">{stops.length - mappedStops.length} stop(s) without coordinates are not shown.</div> : null}
  </div>;
}
