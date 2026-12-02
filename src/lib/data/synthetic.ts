// Deterministic synthetic signals. The same timestamp always yields the same value,
// so 30-day history and live simulator readings stay consistent across reloads.
import { noise } from "../random";
import { startOfDayWib, WIB_OFFSET_MS } from "../format";
import type { RobSensor, SubsidencePoint, TidePoint, Well } from "../types";

const HOUR = 3600_000;
const DAY = 24 * HOUR;

/** Smoothly interpolated noise in [0,1) with the given period. */
function smoothNoise(key: string, t: number, periodMs: number): number {
  const x = t / periodMs;
  const i = Math.floor(x);
  const f = x - i;
  const a = noise(key, i);
  const b = noise(key, i + 1);
  const s = f * f * (3 - 2 * f);
  return a + (b - a) * s;
}

function hourOfDayWib(t: number): number {
  return new Date(t + WIB_OFFSET_MS).getUTCHours();
}

/** Pumping pattern: day shift at full rate, night at 25 %. */
function pumpFactor(t: number): number {
  const h = hourOfDayWib(t);
  return h >= 6 && h < 22 ? 1 : 0.25;
}

/** Well debit (m³/jam) at time t. */
export function wellDebit(well: Well, t: number): number {
  const n = smoothNoise(`${well.id}:debit`, t, HOUR);
  return Math.max(0, well.baseDebit * pumpFactor(t) * (0.85 + 0.3 * n));
}

/** Volume (m³) pumped between `from` and `to`, integrated per 15 min. */
export function wellVolumeBetween(well: Well, from: number, to: number): number {
  const step = 15 * 60_000;
  let v = 0;
  for (let t = from; t < to; t += step) {
    const dt = Math.min(step, to - t);
    v += wellDebit(well, t + dt / 2) * (dt / HOUR);
  }
  return v;
}

/** Volume since WIB midnight up to t. */
export function wellVolumeToday(well: Well, t: number): number {
  return wellVolumeBetween(well, startOfDayWib(t), t);
}

/** Astronomical-style tide (cm, relative to mean sea level). Same for the whole coast. */
export function tideCm(t: number): number {
  const h = t / HOUR;
  const m2 = 24 * Math.cos((2 * Math.PI * h) / 12.42);
  const s2 = 9 * Math.cos((2 * Math.PI * h) / 12 + 1.1);
  const k1 = 30 * Math.cos((2 * Math.PI * h) / 23.93 + 0.4);
  return m2 + s2 + k1;
}

/** Rob water level at a sensor (cm, 0–500). */
export function robLevel(sensor: RobSensor, t: number): number {
  const local = 10 * (smoothNoise(`${sensor.id}:lvl`, t, 6 * HOUR) - 0.5);
  const v = sensor.baseLevel + tideCm(t) * 0.9 + local;
  return Math.min(500, Math.max(0, v));
}

export type SeriesPoint = { t: number; value: number | null };

/**
 * Regular series between `from` and `to`. `isGap(t)` marks times without data
 * (node inactive) — value becomes null so charts show a gap.
 */
export function sampleSeries(
  fn: (t: number) => number,
  from: number,
  to: number,
  stepMs: number,
  isGap: (t: number) => boolean = () => false,
): SeriesPoint[] {
  const out: SeriesPoint[] = [];
  const start = Math.ceil(from / stepMs) * stepMs;
  for (let t = start; t <= to; t += stepMs) out.push({ t, value: isGap(t) ? null : fn(t) });
  return out;
}

/** Daily volumes for the last `days` days (today included, partial). */
export function wellDailyVolumes(well: Well, now: number, days: number): { day: number; volume: number }[] {
  const today = startOfDayWib(now);
  const out: { day: number; volume: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = today - i * DAY;
    out.push({ day, volume: wellVolumeBetween(well, day, Math.min(day + DAY, now)) });
  }
  return out;
}

/** Illustrative imported tide series (hourly, cm above local datum), last 7 days. */
export function defaultTideSeries(now: number): TidePoint[] {
  const out: TidePoint[] = [];
  const end = Math.floor(now / HOUR) * HOUR;
  for (let t = end - 7 * DAY; t <= end; t += HOUR) out.push({ t, levelCm: Math.round(100 + tideCm(t)) });
  return out;
}

/** Illustrative imported subsidence trend per district (cumulative cm, 24 months). */
const SUBS_RATE_CM_PER_MONTH: Record<string, number> = {
  Genuk: 0.7,
  "Semarang Utara": 0.6,
  "Semarang Timur": 0.4,
};

export function subsidenceSeries(district: string, now: number): SubsidencePoint[] {
  const rate = SUBS_RATE_CM_PER_MONTH[district] ?? 0.5;
  const d = new Date(now + WIB_OFFSET_MS);
  const out: SubsidencePoint[] = [];
  for (let i = 23; i >= 0; i--) {
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
    const k = 23 - i;
    const jitter = (noise(`subs:${district}`, k) - 0.5) * 0.3;
    out.push({
      month: `${m.getUTCFullYear()}-${String(m.getUTCMonth() + 1).padStart(2, "0")}`,
      cumulativeCm: Math.round((-rate * k + jitter) * 10) / 10,
    });
  }
  return out;
}
