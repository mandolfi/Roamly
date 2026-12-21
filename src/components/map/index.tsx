"use client";
import dynamic from "next/dynamic";
import type { MapViewProps } from "./map-view";

export type { MapMarker } from "./map-view";

const Inner = dynamic(() => import("./map-view"), {
  ssr: false,
  loading: () => <div className="flex h-full min-h-40 w-full items-center justify-center bg-weekend text-xs text-muted">Carico la mappa…</div>,
});

export function MapView(p: MapViewProps) {
  return <Inner {...p} />;
}
