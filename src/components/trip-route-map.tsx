"use client";

import { useEffect, useRef, useState } from "react";
import type { TripStop } from "@/domain/trips/types";

type LatLng = [number, number];
type LeafletMap = {
  setView(center: LatLng, zoom: number): LeafletMap;
  fitBounds(bounds: unknown, options?: { padding?: [number, number]; maxZoom?: number }): void;
  remove(): void;
};
type LeafletLayer = { addTo(map: LeafletMap): LeafletLayer; bindTooltip(content: HTMLElement): LeafletLayer };
type RoadRoute = { coordinates: [number, number][]; distanceKm: number; durationMinutes: number };
type OsrmResponse = { code?: string; routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[] };
type LeafletApi = {
  map(element: HTMLElement, options?: Record<string, unknown>): LeafletMap;
  tileLayer(url: string, options: Record<string, unknown>): LeafletLayer;
  marker(position: LatLng, options?: Record<string, unknown>): LeafletLayer;
  polyline(points: LatLng[] | LatLng[][], options?: Record<string, unknown>): LeafletLayer;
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
  const mapRef = useRef<LeafletMap | null>(null);
  const [error, setError] = useState("");
  const [roadRoute, setRoadRoute] = useState<RoadRoute | null>(null);
  const [routeStatus, setRouteStatus] = useState<"idle" | "loading" | "ready" | "unavailable">("idle");
  const mappedStops = stops.filter((stop) =>
    Number.isFinite(stop.latitude) && Number.isFinite(stop.longitude)
    && stop.latitude! >= -90 && stop.latitude! <= 90
    && stop.longitude! >= -180 && stop.longitude! <= 180
  );

  useEffect(() => {
    let cancelled = false;
    let activeMap: LeafletMap | null = null;
    setError("");
    if (!containerRef.current) return;
    loadLeaflet().then((L) => {
      if (cancelled || !containerRef.current) return;
      const map = L.map(containerRef.current, { scrollWheelZoom: false });
      activeMap = map;
      mapRef.current = map;
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      const points: LatLng[] = mappedStops.map(stop => [stop.latitude!, stop.longitude!]);
      if (!points.length) {
        map.setView([48.1372, 11.5756], 5);
        return;
      }
      if (points.length === 1) map.setView(points[0], 9);
      else map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 8 });
      if (points.length > 1) L.polyline(points, { color: "#E97955", weight: 3, opacity: 0.45, dashArray: "7 8" }).addTo(map);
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
      if (mapRef.current === activeMap) mapRef.current = null;
    };
  }, [mappedStops.map(s => s.id + ":" + s.latitude + ":" + s.longitude + ":" + s.name).join("|")]);\n\n  useEffect(() => {\n    if (!roadRoute || !mapRef.current || !window.L) return;\n    const line = window.L.polyline(roadRoute.coordinates.map(([longitude, latitude]) => [latitude, longitude]), { color: "#E97955", weight: 5, opacity: 0.95 });\n    line.addTo(mapRef.current);\n    return () => { /* The map is rebuilt when stop coordinates change. */ };\n  }, [roadRoute]);\n\n  const formatDuration = (minutes: number) => {\n    const hours = Math.floor(minutes / 60);\n    const remaining = Math.round(minutes % 60);\n    return hours ? `${hours} h ${remaining} min` : `${remaining} min`;\n  };

  return <div className="relative overflow-hidden rounded-2xl bg-[#E8EFEA]">
    <div ref={containerRef} className="h-[340px] w-full md:h-[430px]" role="region" aria-label="Interactive trip route map" />
    {error ? <div className="absolute inset-x-3 bottom-3 rounded-xl bg-white/95 p-3 text-xs text-ink shadow">{error} Check your internet connection and reload the page.</div> : null}\n    {mappedStops.length > 1 ? <div className="absolute right-3 top-3 max-w-[230px] rounded-xl bg-white/95 px-3 py-2 text-[10px] text-ink shadow">{routeStatus === "loading" ? "Calculating indicative driving route…" : routeStatus === "ready" && roadRoute ? <><strong>{Math.round(roadRoute.distanceKm)} km</strong> driving · <strong>{formatDuration(roadRoute.durationMinutes)}</strong><div className="mt-1 text-[9px] text-ink/50">Indicative OSRM estimate, not live traffic.</div></> : routeStatus === "unavailable" ? "Driving route unavailable; showing straight-line stop connections." : "Driving route not available."}</div> : null}
    {!mappedStops.length ? <div className="absolute left-3 top-3 rounded-xl bg-white/95 px-3 py-2 text-[10px] text-ink/60">Add latitude and longitude to a stop to show it on the map.</div> : null}
    {mappedStops.length < stops.length ? <div className="absolute bottom-3 left-3 rounded-xl bg-white/95 px-3 py-2 text-[10px] text-ink/60">{stops.length - mappedStops.length} stop(s) without coordinates are not shown.</div> : null}
  </div>;
}
