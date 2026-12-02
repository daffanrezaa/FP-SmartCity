"use client";
// Peta terpadu (KF-03, design.md §3.3): layers, status filter, side panel, ?focus=<id>, keyboard feature list.
import { Suspense, useCallback, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { List } from "lucide-react";
import { LayerPanel, MapLegend, MapView, useMapData, type LayerKey, type MapSelection } from "@/components/map";
import { LoadingScreen, Select, SidePanel } from "@/components/ui";
import { cn } from "@/lib/cn";
import { getPoint } from "@/lib/data/points";
import { useNow } from "@/lib/hooks/useNow";
import { STATUS_LABEL } from "@/lib/status";
import type { AreaCollection, Status } from "@/lib/types";
import { type DemoData, useDemoStore } from "@/store/demo-store";
import { AreaPanel, PointPanel, ReportPanel } from "./_components/FeaturePanels";

type Filter = "all" | Status;
type Layers = Partial<Record<LayerKey, boolean>>;

const findArea = (id: string, ...cols: AreaCollection[]) => cols.flatMap((c) => c.features).find((f) => f.properties.id === id)?.properties;

/** Resolve an id from ?focus= or the feature list into a map selection. */
function resolve(s: DemoData, id: string | null): MapSelection {
  if (!id) return null;
  if (getPoint(id)) return { type: "point", id };
  if (s.reports.some((r) => r.id === id)) return { type: "report", id };
  if (findArea(id, s.imports.robAreas, s.imports.subsidenceAreas)) return { type: "area", id };
  return null;
}

function layersFor(sel: MapSelection, base: Layers): Layers {
  if (sel?.type === "report") return { ...base, reports: true };
  if (sel?.type === "area" && sel.id.startsWith("AS-")) return { ...base, subsidence: true };
  return base;
}

const DEFAULT_LAYERS: Layers = {};

function PetaView() {
  const now = useNow();
  const s = useDemoStore();
  const focusParam = useSearchParams().get("focus");
  const { points, verifiedReports, robAreas, subsidenceAreas } = useMapData(now);

  const [lastFocus, setLastFocus] = useState(focusParam);
  const [selection, setSelection] = useState<MapSelection>(() => resolve(s, focusParam));
  const [focusId, setFocusId] = useState<string | null>(focusParam);
  const [layers, setLayers] = useState<Layers>(() => layersFor(resolve(s, focusParam), DEFAULT_LAYERS));
  const [filter, setFilter] = useState<Filter>("all");
  const [listOpen, setListOpen] = useState(false);
  // Phones: start with the layer card collapsed so it doesn't cover most of the map.
  const [wide] = useState(() => (typeof window !== "undefined" ? window.matchMedia("(min-width: 768px)").matches : true));

  // ?focus= can change while the page is open (e.g. toast "Lihat di peta").
  if (focusParam !== lastFocus) {
    setLastFocus(focusParam);
    const sel = resolve(s, focusParam);
    setSelection(sel);
    setFocusId(focusParam);
    setLayers((l) => layersFor(sel, l));
  }

  const shownPoints = useMemo(() => (filter === "all" ? points : points.filter((p) => p.status === filter)), [points, filter]);
  const close = useCallback(() => setSelection(null), []);

  const choose = (sel: MapSelection) => {
    setSelection(sel);
    if (sel) {
      setFocusId(sel.id);
      setLayers((l) => layersFor(sel, l));
    }
  };

  let panelTitle = "";
  let panelBody: ReactNode = null;
  if (selection?.type === "point") {
    const p = getPoint(selection.id);
    if (p) {
      panelTitle = p.id;
      panelBody = <PointPanel s={s} point={p} now={now} />;
    }
  } else if (selection?.type === "area") {
    const a = findArea(selection.id, robAreas, subsidenceAreas);
    if (a) {
      panelTitle = a.name;
      panelBody = <AreaPanel s={s} area={a} now={now} />;
    }
  } else if (selection?.type === "report") {
    const r = s.reports.find((x) => x.id === selection.id);
    if (r) {
      panelTitle = r.id;
      panelBody = <ReportPanel report={r} />;
    }
  }

  return (
    <div className="relative -m-4 flex h-[calc(100dvh-60px)] lg:-m-6">
      <h1 className="sr-only">Peta Terpadu</h1>
      <div className="relative min-w-0 flex-1">
        <MapView
          className="h-full"
          wheelZoom
          points={shownPoints}
          robAreas={robAreas}
          subsidenceAreas={subsidenceAreas}
          reports={verifiedReports}
          layers={layers}
          selectedId={selection?.id}
          onSelect={setSelection}
          focusId={focusId}
        />
        <LayerPanel
          defaultOpen={wide}
          className={cn("absolute top-12 left-3 z-10 max-h-[calc(100%-4rem)] overflow-y-auto", panelBody && "max-md:hidden")}
          layers={layers}
          onChange={(k, v) => setLayers((l) => ({ ...l, [k]: v }))}
          counts={{
            wells: shownPoints.filter((p) => p.kind === "well").length,
            rob: shownPoints.filter((p) => p.kind === "rob").length,
            reports: verifiedReports.length,
          }}
        >
          <div className="mt-1 space-y-2 border-t border-n-100 pt-2.5">
            <label className="block">
              <span className="mb-1 block text-caption text-n-500">Filter status</span>
              <Select value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
                <option value="all">Semua status</option>
                {(Object.keys(STATUS_LABEL) as Status[]).map((k) => (
                  <option key={k} value={k}>
                    {STATUS_LABEL[k]}
                  </option>
                ))}
              </Select>
            </label>
            <button
              type="button"
              onClick={() => setListOpen(!listOpen)}
              aria-expanded={listOpen}
              className="flex h-8.5 w-full items-center gap-2 rounded-xl px-2.5 text-small font-semibold text-primary transition-colors hover:bg-teal-50"
            >
              <List size={16} aria-hidden />
              {listOpen ? "Tutup daftar titik" : "Daftar titik"}
            </button>
            {listOpen && (
              <ul aria-label="Daftar fitur peta" className="max-h-56 space-y-0.5 overflow-y-auto">
                {shownPoints.map((p) => (
                  <li key={p.id}>
                    <FeatureButton active={selection?.id === p.id} onClick={() => choose({ type: "point", id: p.id })}>
                      <span className="font-semibold">{p.id}</span>
                      <span className="text-n-500">{STATUS_LABEL[p.status]}</span>
                    </FeatureButton>
                  </li>
                ))}
                {[...robAreas.features, ...subsidenceAreas.features].map((f) => (
                  <li key={f.properties.id}>
                    <FeatureButton active={selection?.id === f.properties.id} onClick={() => choose({ type: "area", id: f.properties.id })}>
                      <span className="truncate">{f.properties.name}</span>
                    </FeatureButton>
                  </li>
                ))}
                {verifiedReports.map((r) => (
                  <li key={r.id}>
                    <FeatureButton active={selection?.id === r.id} onClick={() => choose({ type: "report", id: r.id })}>
                      <span className="font-semibold">{r.id}</span>
                      <span className="text-n-500">Laporan</span>
                    </FeatureButton>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </LayerPanel>
        <MapLegend className="absolute right-14 bottom-8 z-10 hidden md:block" layers={layers} />
      </div>
      {panelBody && (
        <SidePanel key={selection?.id} title={panelTitle} onClose={close}>
          {panelBody}
        </SidePanel>
      )}
    </div>
  );
}

function FeatureButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active || undefined}
      className={cn(
        "flex h-8 w-full items-center justify-between gap-2 rounded-xl px-2.5 text-left text-small text-n-900 transition-colors hover:bg-n-50",
        active && "bg-teal-50 font-semibold text-primary",
      )}
    >
      {children}
    </button>
  );
}

export default function PetaPage() {
  return (
    <Suspense fallback={<LoadingScreen variant="inline" className="-m-4 h-[calc(100dvh-60px)] lg:-m-6" />}>
      <PetaView />
    </Suspense>
  );
}
