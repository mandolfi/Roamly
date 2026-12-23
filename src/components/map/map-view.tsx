"use client";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";

export type MapMarker = { id: string; lat: number; lng: number; label: string; color: string; text?: string };

export type MapViewProps = {
  markers: MapMarker[];
  /** Ordered points drawn as a dashed route. */
  route?: Array<{ lat: number; lng: number }>;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  className?: string;
  /** Called with the visible area after the family pans or zooms the map (not after automatic fitting). */
  onViewChange?: (area: { south: number; west: number; north: number; east: number }) => void;
};

function icon(m: MapMarker, selected: boolean) {
  const size = selected ? 30 : 24;
  return L.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${m.color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.35);color:#fff;font:700 11px/1 system-ui;display:flex;align-items:center;justify-content:center">${m.text ?? ""}</div>`,
  });
}

export default function MapView({ markers, route, selectedId, onSelect, className, onViewChange }: MapViewProps) {
  const onView = useRef(onViewChange);
  const auto = useRef(false);
  useEffect(() => { onView.current = onViewChange; }, [onViewChange]);
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef("");

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current, { scrollWheelZoom: false }).setView([48, 11], 5);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    map.current.on("moveend", () => {
      if (auto.current || !map.current) return;
      const b = map.current.getBounds();
      onView.current?.({ south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() });
    });
    return () => {
      // Stop any pan or zoom first: removing a map mid-animation throws inside Leaflet.
      map.current?.stop();
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    if (route && route.length > 1) {
      L.polyline(route.map((p) => [p.lat, p.lng] as [number, number]), { color: "#0b4f6c", weight: 3, dashArray: "6 6" }).addTo(g);
    }
    for (const mk of markers) {
      const marker = L.marker([mk.lat, mk.lng], { icon: icon(mk, mk.id === selectedId), zIndexOffset: mk.id === selectedId ? 1000 : 0 })
        .bindTooltip(mk.label)
        .addTo(g);
      if (onSelect) marker.on("click", () => onSelect(mk.id));
    }
    const key = markers.map((x) => x.id).join(",") + (route?.length ?? 0);
    const pts = [...markers.map((x) => [x.lat, x.lng] as [number, number]), ...(route ?? []).map((p) => [p.lat, p.lng] as [number, number])];
    if (pts.length && key !== fitted.current) {
      fitted.current = key;
      auto.current = true;
      if (pts.length === 1) m.setView(pts[0], 12, { animate: false });
      else m.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 14, animate: false });
      auto.current = false;
    }
  }, [markers, route, selectedId, onSelect]);

  useEffect(() => {
    const sel = markers.find((x) => x.id === selectedId);
    if (sel && map.current && !map.current.getBounds().contains([sel.lat, sel.lng])) {
      auto.current = true;
      map.current.panTo([sel.lat, sel.lng], { animate: false });
      auto.current = false;
    }
  }, [selectedId, markers]);

  return <div ref={el} className={className ?? "h-80 w-full"} />;
}
