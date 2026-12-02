"use client";
import { useMemo } from "react";
import { ROB_SENSORS, WELLS } from "@/lib/data/points";
import { fmtNum } from "@/lib/format";
import { useDemoStore } from "@/store/demo-store";
import { pointStatus, todayVolume } from "@/store/selectors";
import type { MapPoint, MapReport } from "./MapView";

/**
 * Map-ready features from the demo store; recomputed when telemetry, alarms,
 * thresholds, or reports change. Only verified reports are returned (internal + public map).
 */
export function useMapData(now: number) {
  const telemetry = useDemoStore((s) => s.telemetry);
  const alarms = useDemoStore((s) => s.alarms);
  const settings = useDemoStore((s) => s.settings);
  const reports = useDemoStore((s) => s.reports);
  const robAreas = useDemoStore((s) => s.imports.robAreas);
  const subsidenceAreas = useDemoStore((s) => s.imports.subsidenceAreas);

  const points = useMemo<MapPoint[]>(() => {
    const s = { ...useDemoStore.getState(), telemetry, alarms, settings };
    const wells: MapPoint[] = WELLS.map((w) => {
      const latest = telemetry.latest[w.id];
      const tooltip = w.hasSensor && latest ? `${w.id}: ${fmtNum(latest.value)} m³/jam` : `${w.id}: ${fmtNum(todayVolume(s, w, now))} m³ hari ini`;
      return { id: w.id, kind: "well", lon: w.lon, lat: w.lat, status: pointStatus(s, w.id, now), tooltip };
    });
    const robs: MapPoint[] = ROB_SENSORS.map((r) => ({
      id: r.id,
      kind: "rob",
      lon: r.lon,
      lat: r.lat,
      status: pointStatus(s, r.id, now),
      tooltip: `${r.id}: ${fmtNum(telemetry.latest[r.id]?.value ?? 0)} cm`,
    }));
    return [...wells, ...robs];
  }, [telemetry, alarms, settings, now]);

  const verifiedReports = useMemo<MapReport[]>(
    () =>
      reports
        .filter((r) => r.status === "verified")
        .map((r) => ({ id: r.id, lon: r.lon, lat: r.lat, tooltip: `${r.id}${r.kawasan ? ` (${r.kawasan})` : ""}` })),
    [reports],
  );

  return { points, verifiedReports, robAreas, subsidenceAreas };
}
