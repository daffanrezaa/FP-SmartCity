"use client";
// OpenLayers wrapper reused by /peta, dashboard mini map, detail mini map, public map,
// and the report location picker. Import via "@/components/map" (client-only, ssr:false).
import { useEffect, useRef, useState, type ReactNode } from "react";
import OlMap from "ol/Map";
import View from "ol/View";
import Feature from "ol/Feature";
import Overlay from "ol/Overlay";
import Point from "ol/geom/Point";
import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import OSM from "ol/source/OSM";
import XYZ from "ol/source/XYZ";
import VectorSource from "ol/source/Vector";
import GeoJSON from "ol/format/GeoJSON";
import { Attribution } from "ol/control";
import { defaults as defaultInteractions } from "ol/interaction/defaults";
import { fromLonLat, toLonLat, transformExtent } from "ol/proj";
import { Maximize2, Minus, Plus } from "lucide-react";
import { LoadingScreen } from "@/components/ui/LoadingScreen";
import type { AreaCollection, Status } from "@/lib/types";
import { cn } from "@/lib/cn";
import { IllustrativeChip } from "./IllustrativeChip";
import type { FeatureLike } from "ol/Feature";
import type { StyleFunction } from "ol/style/Style";
import { areaStyle, pinStyle, reportStyle, robStyle, wellStyle } from "./styles";

export type LayerKey = "wells" | "rob" | "subsidence" | "robAreas" | "reports";
type BasemapKey = "satellite" | "street";

const BASEMAPS: { key: BasemapKey; label: string }[] = [
  { key: "satellite", label: "Satelit" },
  { key: "street", label: "Standar" },
];

export interface MapPoint {
  id: string;
  kind: "well" | "rob";
  lon: number;
  lat: number;
  status: Status;
  /** Hover tooltip, e.g. "SMR-07 · 52,4 m³/jam". */
  tooltip: string;
}

export interface MapReport {
  id: string;
  lon: number;
  lat: number;
  tooltip: string;
}

export type MapSelection = { type: "point" | "area" | "report"; id: string } | null;

export interface MapViewProps {
  points?: MapPoint[];
  robAreas?: AreaCollection;
  subsidenceAreas?: AreaCollection;
  reports?: MapReport[];
  /** Layer visibility; missing keys = visible. */
  layers?: Partial<Record<LayerKey, boolean>>;
  selectedId?: string | null;
  onSelect?: (sel: MapSelection) => void;
  /** Location picker: click/tap places a pin. */
  onPick?: (lon: number, lat: number) => void;
  pin?: { lon: number; lat: number } | null;
  /** Center on this feature id when it changes (e.g. ?focus=). */
  focusId?: string | null;
  center?: [number, number];
  zoom?: number;
  /** Zoom/reset buttons. */
  controls?: boolean;
  /** Mouse-wheel zoom. Off by default so compact maps don't hijack page scrolling; full-page maps turn it on. */
  wheelZoom?: boolean;
  className?: string;
  ariaLabel?: string;
}

export const DEFAULT_CENTER: [number, number] = [110.44, -6.955];
export const DEFAULT_ZOOM = 13;
// Keep the view around Kota Semarang.
const SEMARANG_EXTENT = transformExtent([110.25, -7.15, 110.6, -6.88], "EPSG:4326", "EPSG:3857");

const geojson = new GeoJSON({ featureProjection: "EPSG:3857" });

export default function MapView({
  points = [],
  robAreas,
  subsidenceAreas,
  reports = [],
  layers = {},
  selectedId = null,
  onSelect,
  onPick,
  pin,
  focusId,
  center = DEFAULT_CENTER,
  zoom = DEFAULT_ZOOM,
  controls = true,
  wheelZoom = false,
  className,
  ariaLabel = "Peta pemantauan",
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<OlMap | null>(null);
  const sources = useRef({
    wells: new VectorSource(),
    rob: new VectorSource(),
    subsidence: new VectorSource(),
    robAreas: new VectorSource(),
    reports: new VectorSource(),
    pin: new VectorSource(),
  });
  const layerRefs = useRef<Partial<Record<LayerKey, VectorLayer>>>({});
  const basemapRefs = useRef<{ satellite?: TileLayer; satLabels?: TileLayer; street?: TileLayer }>({});
  const selectedRef = useRef<string | null>(selectedId);
  const handlers = useRef({ onSelect, onPick });
  const fittedRef = useRef<string | null>(null);
  const [basemap, setBasemap] = useState<BasemapKey>("satellite");
  const [loading, setLoading] = useState(true);
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    handlers.current = { onSelect, onPick };
  }, [onSelect, onPick]);

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current) return;
    const src = sources.current;
    const sel = (f: FeatureLike) => f.get("id") === selectedRef.current;

    // 2 keyless basemaps: Satellite (Esri World Imagery + Place Labels) as default, and Standard (OSM).
    const satelliteSource = new XYZ({
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      attributions: "© Esri, Maxar",
      maxZoom: 18,
    });
    const satLabelsSource = new XYZ({
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
      maxZoom: 18,
    });
    const streetSource = new OSM();
    satelliteSource.on("tileloaderror", () => setTileError(true));

    const satelliteLayer = new TileLayer({ source: satelliteSource, visible: true, zIndex: 0 });
    const satLabelsLayer = new TileLayer({ source: satLabelsSource, visible: true, zIndex: 1 });
    const streetLayer = new TileLayer({ source: streetSource, visible: false, className: "pp-basemap-fallback", zIndex: 0 });
    basemapRefs.current = { satellite: satelliteLayer, satLabels: satLabelsLayer, street: streetLayer };

    const mk = (key: LayerKey, source: VectorSource, style: StyleFunction, z: number) => {
      const layer = new VectorLayer({ source, style, zIndex: z });
      layerRefs.current[key] = layer;
      return layer;
    };

    const map = new OlMap({
      target: containerRef.current,
      controls: [new Attribution({ collapsible: false })],
      interactions: defaultInteractions({ mouseWheelZoom: wheelZoom }),
      layers: [
        satelliteLayer,
        streetLayer,
        satLabelsLayer,
        mk("subsidence", src.subsidence, (f, res) => areaStyle(f, sel(f), res), 2),
        mk("robAreas", src.robAreas, (f, res) => areaStyle(f, sel(f), res), 3),
        mk("reports", src.reports, (f) => reportStyle(sel(f)), 4),
        mk("wells", src.wells, (f, res) => wellStyle(f.get("status"), sel(f), f.get("id"), res), 5),
        mk("rob", src.rob, (f, res) => robStyle(f.get("status"), sel(f), f.get("id"), res), 6),
        new VectorLayer({ source: src.pin, style: pinStyle(), zIndex: 7 }),
      ],
      view: new View({ center: fromLonLat(center), zoom, extent: SEMARANG_EXTENT, minZoom: 11, maxZoom: 18 }),
    });
    mapRef.current = map;
    // First frame (not all tiles) is enough to show data layers.
    map.once("postrender", () => setLoading(false));

    // Tooltip element is created imperatively: OL moves it into its overlay container.
    const tipEl = document.createElement("div");
    tipEl.className = "pointer-events-none rounded-xl bg-white/95 px-2.5 py-1.5 text-caption font-semibold whitespace-nowrap text-n-900 shadow-pop backdrop-blur-sm empty:hidden";
    const tooltip = new Overlay({ element: tipEl, offset: [10, -10], positioning: "bottom-left" });
    map.addOverlay(tooltip);

    map.on("pointermove", (e) => {
      if (e.dragging) return;
      const f = map.forEachFeatureAtPixel(e.pixel, (x) => x, { layerFilter: (l) => l !== undefined && (l.getZIndex() ?? 0) >= 2 && l.getZIndex() !== 7 });
      const text = f?.get("tooltip") as string | undefined;
      const target = map.getTargetElement();
      if (target) target.style.cursor = f && (handlers.current.onSelect || handlers.current.onPick) ? "pointer" : "";
      tipEl.textContent = text ?? "";
      tooltip.setPosition(text ? e.coordinate : undefined);
    });

    map.on("singleclick", (e) => {
      const { onPick: pick, onSelect: select } = handlers.current;
      if (pick) {
        const [lon, lat] = toLonLat(e.coordinate);
        pick(lon, lat);
        return;
      }
      if (!select) return;
      const f = map.forEachFeatureAtPixel(e.pixel, (x) => x);
      if (!f) return select(null);
      select({ type: f.get("ftype"), id: f.get("id") });
    });

    return () => {
      map.setTarget(undefined);
      mapRef.current = null;
      fittedRef.current = null;
    };
    // center/zoom/wheelZoom are initial values only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync data → sources.
  useEffect(() => {
    const src = sources.current;
    src.wells.clear();
    src.rob.clear();
    for (const p of points) {
      const f = new Feature({ geometry: new Point(fromLonLat([p.lon, p.lat])), id: p.id, ftype: "point", status: p.status, tooltip: p.tooltip });
      (p.kind === "well" ? src.wells : src.rob).addFeature(f);
    }
  }, [points]);

  useEffect(() => {
    const src = sources.current;
    const load = (source: VectorSource, fc?: AreaCollection) => {
      source.clear();
      if (!fc) return;
      const feats = geojson.readFeatures(fc);
      feats.forEach((f) => f.setProperties({ ftype: "area", tooltip: f.get("name") }));
      source.addFeatures(feats);
    };
    load(src.robAreas, robAreas);
    load(src.subsidence, subsidenceAreas);
  }, [robAreas, subsidenceAreas]);

  useEffect(() => {
    const src = sources.current.reports;
    src.clear();
    src.addFeatures(reports.map((r) => new Feature({ geometry: new Point(fromLonLat([r.lon, r.lat])), id: r.id, ftype: "report", tooltip: r.tooltip })));
  }, [reports]);

  useEffect(() => {
    const src = sources.current.pin;
    src.clear();
    if (pin) src.addFeature(new Feature({ geometry: new Point(fromLonLat([pin.lon, pin.lat])) }));
  }, [pin]);

  useEffect(() => {
    for (const [key, layer] of Object.entries(layerRefs.current) as [LayerKey, VectorLayer][]) layer.setVisible(layers[key] !== false);
  }, [layers]);

  useEffect(() => {
    selectedRef.current = selectedId;
    Object.values(layerRefs.current).forEach((l) => l?.changed());
  }, [selectedId]);

  // Fit once per focusId (not on every data tick: re-fitting each tick kept the basemap from drawing).
  useEffect(() => {
    const map = mapRef.current;
    if (!focusId) fittedRef.current = null;
    if (!focusId || !map || fittedRef.current === focusId) return;
    for (const s of Object.values(sources.current)) {
      const f = s.getFeatures().find((x) => x.get("id") === focusId);
      const geom = f?.getGeometry();
      if (geom) {
        const size = map.getSize();
        const pad = size ? Math.min(80, size[0] / 4, size[1] / 4) : 40;
        map.getView().fit(geom.getExtent(), { maxZoom: 16, padding: [pad, pad, pad, pad], duration: 0 });
        fittedRef.current = focusId;
        return;
      }
    }
  }, [focusId, points, reports, robAreas, subsidenceAreas]);

  // Switch basemap visibility cleanly without recreating the map.
  useEffect(() => {
    const b = basemapRefs.current;
    b.satellite?.setVisible(basemap === "satellite");
    b.satLabels?.setVisible(basemap === "satellite");
    b.street?.setVisible(basemap === "street");
  }, [basemap]);

  const zoomBy = (d: number) => {
    const v = mapRef.current?.getView();
    if (v) v.setZoom((v.getZoom() ?? zoom) + d);
  };
  const resetView = () => {
    const v = mapRef.current?.getView();
    v?.setCenter(fromLonLat(center));
    v?.setZoom(zoom);
  };

  const allHidden = (["wells", "rob", "subsidence", "robAreas", "reports"] as LayerKey[]).every((k) => layers[k] === false);

  return (
    <div data-wheel-zoom={wheelZoom ? "true" : undefined} className={cn("pp-map relative overflow-hidden bg-n-50", className)}>
      <div ref={containerRef} role="application" aria-label={ariaLabel} className="absolute inset-0" />

      <div className="absolute top-3 left-3 z-10">
        <IllustrativeChip />
      </div>

      {/* Compact shadow-only basemap switcher (Bersih / Satelit / Standar) */}
      <div
        role="radiogroup"
        aria-label="Gaya peta dasar"
        className="absolute top-3 right-3 z-10 inline-flex rounded-lg bg-white/95 p-0.5 shadow-card"
      >
        {BASEMAPS.map((m) => {
          const active = basemap === m.key;
          return (
            <button
              key={m.key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                setTileError(false);
                setBasemap(m.key);
              }}
              className={cn(
                "h-7 rounded-md px-2.5 text-[11.5px] font-semibold transition-colors",
                active ? "bg-primary text-white shadow-btn" : "text-n-500 hover:text-n-900",
              )}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {tileError && (
        <div className="absolute inset-x-3 top-12 z-10 rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-small text-danger-700" role="alert">
          Peta dasar gagal dimuat. Lapisan data tetap ditampilkan.
        </div>
      )}
      {loading && <LoadingScreen variant="inline" label="Menyiapkan peta" />}
      {allHidden && !loading && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-small text-n-500">Semua lapisan disembunyikan.</div>
      )}

      {controls && (
        <div className="absolute right-3 bottom-8 z-10 flex flex-col gap-1">
          <MapButton label="Perbesar" onClick={() => zoomBy(1)}>
            <Plus size={16} />
          </MapButton>
          <MapButton label="Perkecil" onClick={() => zoomBy(-1)}>
            <Minus size={16} />
          </MapButton>
          <MapButton label="Kembali ke tampilan awal" onClick={resetView}>
            <Maximize2 size={16} />
          </MapButton>
        </div>
      )}
    </div>
  );
}

function MapButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="grid h-8 w-8 place-items-center rounded-lg bg-white/95 text-n-900 shadow-card transition-colors hover:bg-n-50"
    >
      {children}
    </button>
  );
}
