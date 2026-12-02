"use client";
// Detail titik (design.md §3.4). Shared by /titik/[id] (admin, petugas) and /operator/sumur/[id] (own wells only).
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, ClipboardPen, Download, MapPinOff } from "lucide-react";
import { MapView, useMapData } from "@/components/map";
import { AlarmTypeBadge, alarmStatusLabel } from "@/components/point/alarm-labels";
import { PointChart } from "@/components/point/PointChart";
import { DataTable, EmptyState, MetricCard, PageHeader, Panel, Segmented, StatusBadge, buttonClass, type Column } from "@/components/ui";
import { GATEWAYS, companyName, getPoint } from "@/lib/data/points";
import { fmtClock, fmtDateTime, fmtNum, fmtRelative } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import type { DataSource, MonitoringPoint } from "@/lib/types";
import { useDemoStore } from "@/store/demo-store";
import { type Range, pointStatus, robLevelSeries, todayVolume } from "@/store/selectors";
import { useSessionStore } from "@/store/session-store";

const SOURCE_LABEL: Record<DataSource, string> = { sensor: "Sensor", manual: "Manual", resent: "Dikirim ulang" };

interface HistoryRow {
  key: string;
  at: number;
  value: number;
  source: DataSource;
  receivedAt?: number;
}

export function PointDetail({ id, mode }: { id: string; mode: "internal" | "operator" }) {
  const now = useNow();
  const s = useDemoStore();
  const companyId = useSessionStore((x) => x.session?.companyId);
  const { points } = useMapData(now);
  const found = getPoint(id);
  const point: MonitoringPoint | undefined = mode === "operator" ? (found?.kind === "well" && found.companyId === companyId ? found : undefined) : found;
  const manualOnly = point?.kind === "well" && !point.hasSensor;
  const [range, setRange] = useState<Range>(manualOnly ? "7d" : "24h");

  if (!point) {
    const internal = mode === "internal";
    return (
      <EmptyState
        icon={MapPinOff}
        title={internal ? "Titik tidak ditemukan." : "Sumur tidak ditemukan."}
        action={
          <Link href={internal ? "/peta" : "/operator"} className={buttonClass("secondary")}>
            {internal ? "Kembali ke peta" : "Kembali ke ringkasan"}
          </Link>
        }
      />
    );
  }

  const status = pointStatus(s, point.id, now);
  const latest = s.telemetry.latest[point.id];
  const threshold = s.settings.thresholds[point.id];
  const interval = s.settings.intervals[point.id];
  const gateway = GATEWAYS.find((g) => g.id === point.gatewayId);
  const node = s.nodes[point.id];
  const alarms = s.alarms.filter((a) => a.pointId === point.id).sort((a, b) => b.startedAt - a.startedAt).slice(0, 5);
  const isWell = point.kind === "well";

  // Value cards.
  let cards: { label: string; value: ReactNode; sub?: string; alert?: boolean }[];
  if (isWell) {
    const vol = todayVolume(s, point, now);
    const pct = threshold ? Math.round((vol / threshold) * 100) : 0;
    cards = [
      {
        label: "Debit terkini",
        value: point.hasSensor && latest ? fmtNum(latest.value) : "–",
        sub: point.hasSensor ? (latest ? `m³/jam (${fmtClock(latest.measuredAt)} WIB)` : "m³/jam") : "Tanpa sensor",
      },
      { label: "Volume hari ini", value: fmtNum(vol), sub: point.hasSensor ? "m³" : "m³ (input manual)" },
      { label: "Kuota harian", value: fmtNum(threshold ?? 0), sub: "m³/hari (diisi administrator)" },
      { label: "Pemakaian", value: `${pct}%`, sub: "dari kuota harian", alert: pct > 100 },
    ];
  } else {
    const maxToday = robLevelSeries(s, point.id, now, "24h").reduce((m, r) => (r.value !== null && r.value > m ? r.value : m), 0);
    cards = [
      { label: "Level terkini", value: latest ? fmtNum(latest.value) : "–", sub: latest ? `cm (${fmtClock(latest.measuredAt)} WIB)` : "cm" },
      { label: "Ambang", value: fmtNum(threshold ?? 0), sub: "cm (diisi administrator)" },
      { label: "Maks 24 jam", value: fmtNum(maxToday), sub: "cm", alert: threshold !== undefined && maxToday > threshold },
      { label: "Status", value: <StatusBadge status={status} />, sub: status === "offline" ? "Sensor tidak mengirim data" : undefined },
    ];
  }

  // Data history: readings received by the platform + manual entries.
  const history: HistoryRow[] = [
    ...s.telemetry.recent
      .filter((r) => r.pointId === point.id)
      .map((r) => ({ key: `${r.measuredAt}-${r.receivedAt}-${r.source}`, at: r.measuredAt, value: r.value, source: r.source, receivedAt: r.receivedAt })),
    ...(isWell
      ? s.manualEntries.filter((e) => e.wellId === point.id).map((e) => ({ key: e.id, at: e.createdAt, value: e.volume, source: "manual" as const, receivedAt: e.createdAt }))
      : []),
  ].sort((a, b) => b.at - a.at);

  const historyCols: Column<HistoryRow>[] = [
    { key: "at", header: "Waktu ukur", render: (r) => fmtDateTime(r.at) },
    {
      key: "value",
      header: isWell ? "Nilai" : "Level (cm)",
      numeric: true,
      render: (r) => (isWell ? `${fmtNum(r.value)} ${r.source === "manual" ? "m³" : "m³/jam"}` : fmtNum(r.value)),
    },
    { key: "source", header: "Sumber", render: (r) => SOURCE_LABEL[r.source] },
    { key: "recv", header: "Diterima", render: (r) => (r.receivedAt ? fmtDateTime(r.receivedAt) : "–") },
  ];

  const exportHref = mode === "internal" ? `/ekspor?titik=${point.id}` : `/operator/ekspor?sumur=${point.id}`;
  const kindText = isWell ? `Sumur bor (${companyName(point.companyId)})` : "Sensor level rob";

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-2 flex items-center gap-1 text-small text-n-500">
        {mode === "internal" ? (
          <Link href={`/peta?focus=${point.id}`} className="font-medium text-primary hover:underline">
            Peta
          </Link>
        ) : (
          <Link href="/operator" className="font-medium text-primary hover:underline">
            Ringkasan
          </Link>
        )}
        <ChevronRight size={14} aria-hidden />
        <span aria-current="page">{point.id}</span>
      </nav>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {point.id}
            <StatusBadge status={status} />
          </span>
        }
        description={`${kindText}, ${point.kawasan}, Kec. ${point.district}`}
        actions={
          <Link href={exportHref} className={buttonClass("secondary")}>
            <Download size={16} aria-hidden />
            Ekspor data titik
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="min-w-0 space-y-4 lg:col-span-9">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
            {cards.map((c) => (
              <MetricCard key={c.label} label={c.label} value={c.value} sub={c.sub} alert={c.alert} />
            ))}
          </div>

          <Panel
            title="Grafik"
            actions={
              <Segmented<Range>
                label="Rentang waktu"
                value={range}
                onChange={setRange}
                items={[
                  { key: "24h", label: "24 jam" },
                  { key: "7d", label: "7 hari" },
                  { key: "30d", label: "30 hari" },
                ]}
              />
            }
          >
            <PointChart state={s} point={point} range={range} now={now} />
            <p className="mt-2 text-caption text-n-500">
              {isWell
                ? range === "24h"
                  ? "Debit sumur (m³/jam) dari sensor flow meter."
                  : "Volume pengambilan per hari. Batang merah melewati kuota harian."
                : "Level genangan (cm) dari sensor level ultrasonik."}
            </p>
          </Panel>

          <Panel title="Riwayat data" flush>
            <DataTable
              columns={historyCols}
              rows={history}
              rowKey={(r) => r.key}
              pageSize={20}
              caption={`Riwayat data ${point.id}`}
              empty={{ title: "Belum ada data", description: "Data muncul saat node mengirim atau petugas mengisi input manual." }}
            />
          </Panel>
        </div>

        <div className="space-y-4 lg:col-span-3">
          <Panel title="Info perangkat">
            {isWell && !point.hasSensor ? (
              <div className="space-y-3 text-small text-n-700">
                <p>Data dari input manual. Sumur ini belum memiliki sensor.</p>
                {mode === "internal" && (
                  <Link href={`/input-manual?sumur=${point.id}`} className={buttonClass("secondary", "sm")}>
                    <ClipboardPen size={16} aria-hidden />
                    Input manual
                  </Link>
                )}
              </div>
            ) : (
              <dl className="space-y-2 text-small">
                <InfoRow label="Sumber data" value="Sensor" />
                <InfoRow label="Gateway" value={gateway ? gateway.id : "–"} />
                <InfoRow label="Interval kirim" value={interval ? `${interval} menit` : "–"} />
                <InfoRow label="Baterai" value={latest ? `${latest.battery}%` : "–"} />
                <InfoRow label="RSSI" value={latest ? `${latest.rssi} dBm` : "–"} />
                <InfoRow label="SNR" value={latest ? `${fmtNum(latest.snr)} dB` : "–"} />
                <InfoRow label="Terakhir kirim" value={latest ? fmtRelative(latest.receivedAt, now) : "–"} />
                {node?.stopped && <p className="text-caption text-off-600">Node tidak mengirim data.</p>}
                {node && node.queue.length > 0 && <p className="text-caption text-n-700">Antrean store-and-forward: {node.queue.length} paket</p>}
              </dl>
            )}
          </Panel>

          {mode === "internal" && (
            <Panel title="Lokasi" flush>
              <MapView
                className="h-[180px]"
                points={points.filter((p) => p.id === point.id)}
                selectedId={point.id}
                focusId={point.id}
                controls={false}
                ariaLabel={`Lokasi ${point.id}`}
              />
              <p className="px-4 py-2 text-caption text-n-500">
                Koordinat (ilustrasi): {fmtNum(point.lat, 2)}, {fmtNum(point.lon, 2)}
              </p>
            </Panel>
          )}

          <Panel title="Alarm Terkait" flush>
            {alarms.length === 0 ? (
              <p className="p-5 text-small text-n-500">Belum ada alarm untuk titik ini.</p>
            ) : (
              <ul className="divide-y divide-n-100">
                {alarms.map((a) => {
                  const body = (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <AlarmTypeBadge type={a.type} />
                        <span className="text-caption text-n-500">{alarmStatusLabel(a.status)}</span>
                      </div>
                      <p className="mt-1.5 text-caption text-n-500 tabular-nums">
                        {a.id} ({fmtDateTime(a.startedAt)})
                      </p>
                    </>
                  );
                  return (
                    <li key={a.id}>
                      {mode === "internal" ? (
                        <Link href={`/alarm?id=${a.id}`} className="block px-5 py-3 transition-colors hover:bg-n-50">
                          {body}
                        </Link>
                      ) : (
                        <div className="px-5 py-3">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-n-500">{label}</dt>
      <dd className="font-medium text-n-900 tabular-nums">{value}</dd>
    </div>
  );
}
