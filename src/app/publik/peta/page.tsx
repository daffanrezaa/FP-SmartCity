"use client";
// Public map: rob sensors, rob areas, verified reports only — no wells, subsidence, or company data
// (design.md §3.12). Layers button opens legend + toggles; tapping a feature opens a short sheet.
import { type ReactNode, useMemo, useState } from "react";
import { Layers, X } from "lucide-react";
import { type LayerKey, LayerPanel, type MapSelection, MapView, useMapData } from "@/components/map";
import { Badge, StatusBadge } from "@/components/ui";
import { getPoint } from "@/lib/data/points";
import { fmtDateTimeText, fmtNum } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { useDemoStore } from "@/store/demo-store";
import { useHydrated } from "@/store/hydration";

const KEYS: LayerKey[] = ["rob", "robAreas", "reports"];

export default function PublikPetaPage() {
  const now = useNow();
  const hydrated = useHydrated();
  const { points, verifiedReports, robAreas } = useMapData(now);
  const reports = useDemoStore((s) => s.reports);
  const latest = useDemoStore((s) => s.telemetry.latest);
  const [layers, setLayers] = useState<Partial<Record<LayerKey, boolean>>>({});
  const [sheet, setSheet] = useState(false);
  const [sel, setSel] = useState<MapSelection>(null);

  const robPoints = useMemo(() => points.filter((p) => p.kind === "rob"), [points]);

  let detail: ReactNode = null;
  if (sel?.type === "point") {
    const p = robPoints.find((x) => x.id === sel.id);
    const pt = getPoint(sel.id);
    if (p && pt) {
      const v = latest[p.id];
      detail = (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-n-900">Sensor rob {p.id}</p>
            <StatusBadge status={p.status} publicLabel />
          </div>
          <p className="text-small text-n-700">{pt.kawasan}</p>
          {v && p.status !== "offline" && (
            <p className="text-small text-n-700 tabular-nums">
              Level {fmtNum(v.value)} cm ({fmtDateTimeText(v.measuredAt)})
            </p>
          )}
        </>
      );
    }
  } else if (sel?.type === "area") {
    const a = robAreas.features.find((f) => f.properties.id === sel.id);
    if (a)
      detail = (
        <>
          <p className="font-semibold text-n-900">{a.properties.name}</p>
          <p className="text-small text-n-700">Area rob (Sumber: {a.properties.source})</p>
          <Badge>Data ilustrasi</Badge>
        </>
      );
  } else if (sel?.type === "report") {
    const r = reports.find((x) => x.id === sel.id);
    if (r)
      detail = (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold tabular-nums text-n-900">{r.id}</p>
            <Badge tone="ok">Terverifikasi</Badge>
          </div>
          <p className="text-small text-n-700">
            {r.kawasan ?? "Di luar kawasan pantauan"}, {fmtDateTimeText(r.occurredAt)}
          </p>
          <p className="text-small text-n-700">{r.description}</p>
        </>
      );
  }

  return (
    <div className="relative -mx-4 -mt-4 h-[calc(100dvh-56px-64px)] md:h-[calc(100dvh-56px-44px)]">
      <h1 className="sr-only">Peta sederhana</h1>
      {hydrated && (
        <MapView
          className="h-full"
          wheelZoom
          points={robPoints}
          robAreas={robAreas}
          reports={verifiedReports}
          layers={layers}
          selectedId={sel?.id ?? null}
          onSelect={(s) => {
            setSel(s);
            if (s) setSheet(false);
          }}
          ariaLabel="Peta sensor rob dan laporan warga"
        />
      )}

      <button
        type="button"
        onClick={() => {
          setSheet(!sheet);
          setSel(null);
        }}
        aria-expanded={sheet}
        className="absolute top-12 left-3 z-10 flex h-10 items-center gap-2 rounded-xl bg-white/95 px-3.5 text-small font-semibold text-n-900 shadow-pop backdrop-blur-md transition-colors hover:bg-white"
      >
        <Layers size={17} className="text-primary" aria-hidden /> Lapisan
      </button>

      {sheet && (
        <div className="absolute inset-x-3 bottom-3 z-20 md:right-auto md:w-72">
          <LayerPanel
            className="w-full"
            keys={KEYS}
            layers={layers}
            counts={{ rob: robPoints.length, robAreas: robAreas.features.length, reports: verifiedReports.length }}
            onChange={(k, v) => setLayers({ ...layers, [k]: v })}
          >
            <p className="py-2 text-caption text-n-500">Sumur dan data perusahaan tidak ditampilkan di portal warga. Data ilustrasi.</p>
          </LayerPanel>
        </div>
      )}

      {detail && (
        <section aria-label="Info lokasi" className="absolute inset-x-3 bottom-3 z-20 rounded-2xl bg-white/95 p-4 shadow-modal backdrop-blur-md md:right-auto md:w-80">
          <button
            type="button"
            onClick={() => setSel(null)}
            aria-label="Tutup info"
            className="absolute top-2.5 right-2.5 grid h-9 w-9 place-items-center rounded-xl text-n-500 transition-colors hover:bg-n-50 hover:text-n-900"
          >
            <X size={16} />
          </button>
          <div className="space-y-1.5 pr-10">{detail}</div>
        </section>
      )}
    </div>
  );
}
