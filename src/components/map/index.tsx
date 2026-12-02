"use client";
// Public entry for the map. OpenLayers touches window, so MapView is loaded client-only.
import dynamic from "next/dynamic";

export const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="grid h-full w-full place-items-center bg-n-100 text-small text-n-500">Memuat peta…</div>,
});

export type { LayerKey, MapPoint, MapReport, MapSelection, MapViewProps } from "./MapView";
export { IllustrativeChip } from "./IllustrativeChip";
export { LayerPanel, LAYER_LABEL } from "./LayerPanel";
export { MapLegend } from "./MapLegend";
export { LayerSymbol, StatusSymbol } from "./symbols";
export { useMapData } from "./useMapData";
