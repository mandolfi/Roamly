"use client";
import { useT } from "@/i18n/client";
import dynamic from "next/dynamic";
import type { MapViewProps } from "./map-view";

export type { MapMarker } from "./map-view";

const Inner = dynamic(() => import("./map-view"), {
  ssr: false,
  loading: () => <Loading />,
});

export function MapView(p: MapViewProps) {
  return <Inner {...p} />;
}

function Loading() {
  const { t } = useT();
  return <div className="flex h-full min-h-40 w-full items-center justify-center bg-weekend text-xs text-muted">{t("Loading the map…")}</div>;
}
