// Pure selectors over DemoData. Use these in pages so status/values stay identical
// across dashboard, map, detail, and alarm views.
import { ROB_SENSORS, WELLS, getPoint } from "@/lib/data/points";
import {
  type SeriesPoint,
  defaultTideSeries,
  robLevel,
  sampleSeries,
  subsidenceSeries,
  wellDailyVolumes,
  wellDebit,
  wellVolumeBetween,
  wellVolumeToday,
} from "@/lib/data/synthetic";
import { dateKey, startOfDayWib } from "@/lib/format";
import { getStatus } from "@/lib/status";
import type { Alarm, MonitoringPoint, Status, Well } from "@/lib/types";
import type { DemoData } from "./demo-store";

const HOUR = 3600_000;
const DAY = 24 * HOUR;

export const ALL_POINTS: MonitoringPoint[] = [...WELLS, ...ROB_SENSORS];

export function isOpenAlarm(a: Alarm): boolean {
  return a.status !== "resolved";
}

export function openAlarmsFor(s: DemoData, pointId: string): Alarm[] {
  return s.alarms.filter((a) => a.pointId === pointId && isOpenAlarm(a));
}

export function isOffline(s: DemoData, pointId: string): boolean {
  return s.alarms.some((a) => a.pointId === pointId && a.type === "offline" && isOpenAlarm(a));
}

/** Manual volume recorded for a well on a WIB date. */
export function manualVolume(s: DemoData, wellId: string, date: string): number | undefined {
  const entries = s.manualEntries.filter((e) => e.wellId === wellId && e.date === date);
  return entries.length ? entries.reduce((sum, e) => sum + e.volume, 0) : undefined;
}

/** Volume today (m³) incl. scenario boost. Manual-only wells use manual entries. */
export function todayVolume(s: DemoData, well: Well, now: number): number {
  const today = dateKey(now);
  if (!well.hasSensor) return manualVolume(s, well.id, today) ?? 0;
  if (isOffline(s, well.id)) return s.telemetry.latest[well.id]?.todayVolume ?? 0;
  const boost = s.volumeBoost[well.id];
  return wellVolumeToday(well, now) + (boost && boost.date === today ? boost.extra : 0);
}

/** The value compared against the threshold: well = volume today (m³), rob = level (cm). */
export function currentValue(s: DemoData, pointId: string, now: number): number | undefined {
  const p = getPoint(pointId);
  if (!p) return undefined;
  if (p.kind === "well") return todayVolume(s, p, now);
  return s.telemetry.latest[pointId]?.value;
}

export function pointStatus(s: DemoData, pointId: string, now: number): Status {
  return getStatus({
    offline: isOffline(s, pointId),
    value: currentValue(s, pointId, now),
    threshold: s.settings.thresholds[pointId],
  });
}

function gapFn(s: DemoData, pointId: string) {
  const outs = s.outages.filter((o) => o.pointId === pointId);
  return (t: number) => outs.some((o) => t > o.from && t < (o.to ?? Infinity));
}

export type Range = "24h" | "7d" | "30d";

/** Well debit (24h, 15 min) — null inside outages. */
export function wellDebitSeries(s: DemoData, well: Well, now: number): SeriesPoint[] {
  if (!well.hasSensor) return [];
  return sampleSeries((t) => wellDebit(well, t), now - DAY, now, 15 * 60_000, gapFn(s, well.id));
}

/** Daily volume bars for 7/30 days (sensor wells: synthetic + boost; manual wells: entries). */
export function wellDailySeries(s: DemoData, well: Well, now: number, days: 7 | 30): { day: number; volume: number | null; manual: boolean }[] {
  if (!well.hasSensor) {
    const today = startOfDayWib(now);
    return Array.from({ length: days }, (_, i) => {
      const day = today - (days - 1 - i) * DAY;
      const v = manualVolume(s, well.id, dateKey(day));
      return { day, volume: v ?? null, manual: v !== undefined };
    });
  }
  const today = startOfDayWib(now);
  return wellDailyVolumes(well, now, days).map((d) => ({
    day: d.day,
    volume: d.day === today ? todayVolume(s, well, now) : d.volume,
    manual: manualVolume(s, well.id, dateKey(d.day)) !== undefined,
  }));
}

/** Rob level series: 24h every 15 min, 7d/30d hourly. */
export function robLevelSeries(s: DemoData, sensorId: string, now: number, range: Range): SeriesPoint[] {
  const sensor = ROB_SENSORS.find((r) => r.id === sensorId);
  if (!sensor) return [];
  const span = range === "24h" ? DAY : range === "7d" ? 7 * DAY : 30 * DAY;
  const step = range === "24h" ? 15 * 60_000 : HOUR;
  return sampleSeries((t) => robLevel(sensor, t), now - span, now, step, gapFn(s, sensorId));
}

/** Tide series for area panels: imported CSV if present, otherwise illustrative. */
export function tideSeries(s: DemoData, now: number) {
  return s.imports.tide ?? defaultTideSeries(now);
}

export { subsidenceSeries };

/** Counts for badges. */
export function activeAlarmCount(s: DemoData): number {
  return s.alarms.filter((a) => a.status === "active").length;
}
export function pendingReportCount(s: DemoData): number {
  return s.reports.filter((r) => r.status === "pending").length;
}

// ---- Added for input manual / ekspor / operator (additive) ----

/** Sensor volume (m³) for one WIB day: today = live volume (incl. boost), past days = synthetic integral. */
export function wellDayVolume(s: DemoData, well: Well, day: number, now: number): number {
  if (day === startOfDayWib(now)) return todayVolume(s, well, now);
  return wellVolumeBetween(well, day, Math.min(day + DAY, now));
}

/** Rob level samples between `from` and `to` (null inside outages). */
export function robLevelBetween(s: DemoData, sensorId: string, from: number, to: number, stepMs: number): SeriesPoint[] {
  const sensor = ROB_SENSORS.find((r) => r.id === sensorId);
  if (!sensor) return [];
  return sampleSeries((t) => robLevel(sensor, t), from, to, stepMs, gapFn(s, sensorId));
}
