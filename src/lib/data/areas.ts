// Illustrative radius-based GeoJSON polygons (EPSG:4326) for rob and subsidence-prone areas.
// Shapes are NOT official boundaries — always label "Data ilustrasi" in the UI.
import type { AreaCollection, AreaFeature, AreaProps } from "../types";

/** Generates a smooth circular radius polygon (48 vertices) corrected for Semarang's latitude. */
function radiusZone(props: AreaProps, center: [number, number], radiusMeters: number, steps = 48): AreaFeature {
  const [lon, lat] = center;
  const latDeg = radiusMeters / 111_320;
  const lonDeg = radiusMeters / (111_320 * Math.cos((lat * Math.PI) / 180));
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    ring.push([Number((lon + Math.cos(a) * lonDeg).toFixed(5)), Number((lat + Math.sin(a) * latDeg).toFixed(5))]);
  }
  return {
    type: "Feature",
    properties: props,
    geometry: { type: "Polygon", coordinates: [ring] },
  };
}

const SRC = "Instansi resmi (impor, ilustrasi)";

export const INITIAL_ROB_AREAS: AreaCollection = {
  type: "FeatureCollection",
  features: [
    radiusZone({ id: "AR-01", name: "Tambak Lorok", category: "rob", kawasan: "Tambak Lorok", district: "Semarang Utara", source: SRC }, [110.4395, -6.9495], 760),
    radiusZone({ id: "AR-02", name: "Bandarharjo", category: "rob", kawasan: "Bandarharjo", district: "Semarang Utara", source: SRC }, [110.4186, -6.9569], 720),
    radiusZone({ id: "AR-03", name: "Tanjung Emas", category: "rob", kawasan: "Tanjung Emas", district: "Semarang Utara", source: SRC }, [110.4228, -6.9442], 780),
    radiusZone({ id: "AR-04", name: "Terboyo / Genuk", category: "rob", kawasan: "Terboyo/Genuk", district: "Genuk", source: SRC }, [110.4642, -6.9562], 960),
  ],
};

export const INITIAL_SUBSIDENCE_AREAS: AreaCollection = {
  type: "FeatureCollection",
  features: [
    radiusZone(
      { id: "AS-01", name: "Rawan subsidence Semarang Utara", category: "subsidence", district: "Semarang Utara", source: SRC, rateClass: "Kelas tinggi" },
      [110.419, -6.951],
      1650,
    ),
    radiusZone(
      { id: "AS-02", name: "Rawan subsidence Semarang Timur", category: "subsidence", district: "Semarang Timur", source: SRC, rateClass: "Kelas sedang" },
      [110.442, -6.964],
      1250,
    ),
    radiusZone(
      { id: "AS-03", name: "Rawan subsidence Genuk", category: "subsidence", district: "Genuk", source: SRC, rateClass: "Kelas tinggi" },
      [110.468, -6.961],
      1900,
    ),
  ],
};
