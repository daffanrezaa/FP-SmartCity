// Parsing + validation for official-data imports (admin): GeoJSON areas and tide CSV.
import { DISTRICT_LIST, KAWASAN_LIST, ROB_SENSORS, WELLS } from "@/lib/data/points";
import { distanceKm } from "@/lib/geo";
import type { AreaCategory, AreaCollection, AreaFeature, District, Kawasan, TidePoint } from "@/lib/types";

export type ParseResult<T> = { ok: true; data: T } | { ok: false; error: string };

export const GEOJSON_ERROR = "Berkas tidak dapat dibaca. Gunakan GeoJSON berisi Polygon atau MultiPolygon.";
export const CSV_ERROR = "Berkas tidak dapat dibaca. Gunakan CSV dengan kolom waktu dan level_cm.";

const isPos = (p: unknown) => Array.isArray(p) && p.length >= 2 && p.every((n) => typeof n === "number" && Number.isFinite(n));
const isRing = (r: unknown) => Array.isArray(r) && r.length >= 4 && r.every(isPos);
const isPolygon = (c: unknown) => Array.isArray(c) && c.length >= 1 && c.every(isRing);

function firstPos(f: AreaFeature): [number, number] {
  const c = f.geometry.type === "Polygon" ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0];
  const lon = c.reduce((s, p) => s + p[0], 0) / c.length;
  const lat = c.reduce((s, p) => s + p[1], 0) / c.length;
  return [lon, lat];
}

/** District from properties, else from the nearest monitoring point to the polygon centre. */
function inferDistrict(lon: number, lat: number): District {
  let best: { d: District; km: number } = { d: "Semarang Utara", km: Infinity };
  for (const p of [...WELLS, ...ROB_SENSORS]) {
    const km = distanceKm(lon, lat, p.lon, p.lat);
    if (km < best.km) best = { d: p.district, km };
  }
  return best.d;
}

export function parseAreaGeoJSON(text: string, category: AreaCategory, agency: string): ParseResult<AreaCollection> {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: GEOJSON_ERROR };
  }
  const fc = json as { type?: string; features?: unknown[] };
  if (fc?.type !== "FeatureCollection" || !Array.isArray(fc.features) || fc.features.length === 0) return { ok: false, error: GEOJSON_ERROR };

  const prefix = category === "rob" ? "AR-IMP" : "AS-IMP";
  const features: AreaFeature[] = [];
  for (const [i, raw] of fc.features.entries()) {
    const f = raw as { type?: string; geometry?: { type?: string; coordinates?: unknown }; properties?: Record<string, unknown> | null };
    const g = f?.geometry;
    const valid =
      f?.type === "Feature" &&
      ((g?.type === "Polygon" && isPolygon(g.coordinates)) ||
        (g?.type === "MultiPolygon" && Array.isArray(g.coordinates) && g.coordinates.length > 0 && g.coordinates.every(isPolygon)));
    if (!valid) return { ok: false, error: `${GEOJSON_ERROR} (fitur ke-${i + 1})` };
    const p = f.properties ?? {};
    const str = (...keys: string[]) => keys.map((k) => p[k]).find((v): v is string => typeof v === "string" && v.trim() !== "")?.trim();
    const feature: AreaFeature = {
      type: "Feature",
      geometry: g as AreaFeature["geometry"],
      properties: {
        id: `${prefix}-${String(i + 1).padStart(2, "0")}`,
        name: str("name", "nama") ?? `Area ${i + 1}`,
        category,
        district: "Semarang Utara",
        source: agency,
      },
    };
    const [lon, lat] = firstPos(feature);
    if (lon < 110.2 || lon > 110.7 || lat < -7.2 || lat > -6.8) return { ok: false, error: `Fitur ke-${i + 1} berada di luar wilayah Kota Semarang. Gunakan koordinat EPSG:4326 (lon, lat).` };
    const district = str("district", "kecamatan");
    const kawasan = str("kawasan");
    feature.properties.district = DISTRICT_LIST.includes(district as District) ? (district as District) : inferDistrict(lon, lat);
    if (KAWASAN_LIST.includes(kawasan as Kawasan)) feature.properties.kawasan = kawasan as Kawasan;
    const rate = str("rateClass", "kelas");
    if (rate) feature.properties.rateClass = rate;
    features.push(feature);
  }
  return { ok: true, data: { type: "FeatureCollection", features } };
}

/** "yyyy-MM-dd HH:mm[:ss]" without offset = WIB; ISO strings with Z/offset are respected. */
function parseTime(v: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/.exec(v);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)) - 7 * 3600_000;
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(v)) {
    const t = Date.parse(v);
    return Number.isNaN(t) ? null : t;
  }
  return null;
}

export function parseTideCsv(text: string): ParseResult<TidePoint[]> {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 3) return { ok: false, error: `${CSV_ERROR} Minimal 2 baris data.` };
  const sep = lines[0].includes(";") ? ";" : ",";
  const header = lines[0].split(sep).map((h) => h.trim().toLowerCase().replace(/^"|"$/g, ""));
  const ti = header.indexOf("waktu");
  const li = header.indexOf("level_cm");
  if (ti < 0 || li < 0) return { ok: false, error: CSV_ERROR };

  const points: TidePoint[] = [];
  const errors: string[] = [];
  lines.slice(1).forEach((line, i) => {
    const cells = line.split(sep).map((c) => c.trim().replace(/^"|"$/g, ""));
    const t = parseTime(cells[ti] ?? "");
    const lv = Number((cells[li] ?? "").replace(",", "."));
    if (t === null) errors.push(`Baris ${i + 2}: waktu tidak valid.`);
    else if (!Number.isFinite(lv) || cells[li] === "" || lv < -500 || lv > 1000) errors.push(`Baris ${i + 2}: level_cm tidak valid.`);
    else points.push({ t, levelCm: lv });
  });
  if (errors.length) return { ok: false, error: `${errors.slice(0, 3).join(" ")}${errors.length > 3 ? ` (+${errors.length - 3} baris lain)` : ""}` };
  points.sort((a, b) => a.t - b.t);
  return { ok: true, data: points };
}
