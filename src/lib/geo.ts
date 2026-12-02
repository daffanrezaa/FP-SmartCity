// Small geo helpers for citizen reports (illustrative coordinates).
import { ROB_SENSORS, WELLS } from "@/lib/data/points";
import type { Kawasan, RobSensor } from "@/lib/types";

/** Haversine distance in km. */
export function distanceKm(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const R = 6371;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function nearestRobSensor(lon: number, lat: number): { sensor: RobSensor; km: number } {
  let best = { sensor: ROB_SENSORS[0], km: Infinity };
  for (const r of ROB_SENSORS) {
    const km = distanceKm(lon, lat, r.lon, r.lat);
    if (km < best.km) best = { sensor: r, km };
  }
  return best;
}

/** Kawasan of the nearest monitoring point within 1,5 km; undefined outside monitored areas. */
export function kawasanAt(lon: number, lat: number): Kawasan | undefined {
  let best: { k?: Kawasan; km: number } = { km: 1.5 };
  for (const p of [...WELLS, ...ROB_SENSORS]) {
    const km = distanceKm(lon, lat, p.lon, p.lat);
    if (km < best.km) best = { k: p.kawasan, km };
  }
  return best.k;
}

/** Representative point of a kawasan (mean of its rob sensors, else its wells). */
export function kawasanCenter(k: Kawasan): { lon: number; lat: number } {
  const pts = ROB_SENSORS.filter((r) => r.kawasan === k);
  const src = pts.length ? pts : WELLS.filter((w) => w.kawasan === k);
  return { lon: src.reduce((s, p) => s + p.lon, 0) / src.length, lat: src.reduce((s, p) => s + p.lat, 0) / src.length };
}
