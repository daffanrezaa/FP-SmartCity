"use client";
// Dashboard ringkasan (KF-07) — bright coastal shadow-first layout: 4 KPI cards, map + action queue above fold, trends + priority areas, filterable point ledger.
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowUpRight, BellRing, CheckCircle2, ClipboardCheck, MapPin, Radio } from "lucide-react";
import { MapView, useMapData } from "@/components/map";
import { AlarmTypeBadge, alarmStatusLabel } from "@/components/point/alarm-labels";
import {
  DataTable,
  PageHeader,
  Panel,
  Segmented,
  StatusBadge,
  TrendTicks,
  type Column,
  type TrendSample,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { KAWASAN_LIST, ROB_SENSORS } from "@/lib/data/points";
import { fmtClock, fmtNum, fmtRelative, startOfDayWib } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { STATUS_RANK } from "@/lib/status";
import type { Kawasan, MonitoringPoint, Status } from "@/lib/types";
import { useDemoStore } from "@/store/demo-store";
import { ALL_POINTS, isOpenAlarm, pointStatus, robLevelBetween, todayVolume, wellDailySeries } from "@/store/selectors";
import { VolumeByAreaChart } from "./_components/VolumeByAreaChart";

const HOUR = 3600_000;
const DAY = 24 * HOUR;

function alarmDeltaCopy(today: number, yesterday: number): { text: string; tone: "ok" | "danger" | "neutral" } {
  const d = today - yesterday;
  if (d === 0) return { text: `sama dengan kemarin (${yesterday})`, tone: "neutral" };
  return {
    text: `${d > 0 ? "+" : "−"}${Math.abs(d)} dari kemarin (${yesterday})`,
    tone: d > 0 ? "danger" : "ok",
  };
}

interface SensorRow {
  p: MonitoringPoint;
  status: Status;
}

interface AreaRow {
  kawasan: Kawasan;
  openAlarms: number;
  robMax?: { id: string; value: number };
  status: Status;
}

type ActionTab = "alarms" | "reports";
type PointFilter = "all" | "issues" | "well" | "rob";

export default function DashboardPage() {
  const now = useNow();
  const router = useRouter();
  const state = useDemoStore();
  const { points, robAreas } = useMapData(now);
  const [actionTab, setActionTab] = useState<ActionTab>("alarms");
  const [pointFilter, setPointFilter] = useState<PointFilter>("all");

  const rows: SensorRow[] = ALL_POINTS.map((p) => ({ p, status: pointStatus(state, p.id, now) }));

  // Separate automated sensors (10 wells + 6 rob = 16) from manual-input wells (SMR-11, SMR-12).
  const sensorEquipped = rows.filter((x) => x.p.kind === "rob" || x.p.hasSensor);
  const manualWells = rows.filter((x) => x.p.kind === "well" && !x.p.hasSensor);
  const sensorOk = sensorEquipped.filter((x) => x.status === "ok").length;
  const sensorDanger = sensorEquipped.filter((x) => x.status === "danger").length;
  const sensorOffline = sensorEquipped.filter((x) => x.status === "offline").length;
  const sensorActive = sensorOk + sensorDanger;

  const today = startOfDayWib(now);
  const alarmsToday = state.alarms.filter((a) => a.startedAt >= today);
  const alarmsYesterday = state.alarms.filter((a) => a.startedAt >= today - DAY && a.startedAt < today).length;
  const unacknowledged = state.alarms.filter((a) => a.status === "active").length;
  const alarmDelta = alarmDeltaCopy(alarmsToday.length, alarmsYesterday);

  const recentAlarms = state.alarms
    .filter((a) => a.startedAt >= today || isOpenAlarm(a))
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, 8);
  const pending = state.reports.filter((r) => r.status === "pending").sort((a, b) => b.submittedAt - a.submittedAt);

  // Priority area = kawasan with an open alarm or a point above its threshold.
  const areas: AreaRow[] = KAWASAN_LIST.map((k) => {
    const inK = rows.filter((x) => x.p.kawasan === k);
    const openAlarms = state.alarms.filter((a) => isOpenAlarm(a) && inK.some((x) => x.p.id === a.pointId)).length;
    let robMax: AreaRow["robMax"];
    for (const r of ROB_SENSORS.filter((x) => x.kawasan === k)) {
      const v = state.telemetry.latest[r.id]?.value;
      if (v !== undefined && (!robMax || v > robMax.value)) robMax = { id: r.id, value: v };
    }
    const status = inK.map((x) => x.status).sort((a, b) => STATUS_RANK[a] - STATUS_RANK[b])[0] ?? "ok";
    return { kawasan: k, openAlarms, robMax, status };
  })
    .filter((a) => a.openAlarms > 0 || a.status === "danger")
    .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || b.openAlarms - a.openAlarms);

  // Trend ticks: rob = hourly level over 24 h, well = daily volume over 24 days; color = status vs threshold.
  const minute = Math.floor(now / 60_000);
  const { thresholds } = state.settings;
  const { outages, manualEntries, volumeBoost } = state;
  const trends = useMemo(() => {
    const st = useDemoStore.getState();
    const t = minute * 60_000;
    const out: Record<string, { samples: TrendSample[]; label: string; max?: number }> = {};
    for (const p of ALL_POINTS) {
      const th = thresholds[p.id];
      const status = (v: number | null): TrendSample["status"] => (v === null ? null : th !== undefined && v > th ? "danger" : "ok");
      if (p.kind === "rob") {
        const samples = robLevelBetween(st, p.id, t - DAY, t, HOUR)
          .slice(-24)
          .map((x) => ({ value: x.value, status: status(x.value) }));
        out[p.id] = { samples, max: th, label: `Tren muka air 24 jam terakhir, ${samples.filter((x) => x.status === "danger").length} jam melewati ambang` };
      } else {
        const samples = wellDailySeries(st, p, t, 30)
          .slice(-24)
          .map((x) => ({ value: x.volume, status: status(x.volume) }));
        out[p.id] = { samples, max: th, label: `Tren volume harian 24 hari terakhir, ${samples.filter((x) => x.status === "danger").length} hari melewati kuota` };
      }
    }
    return out;
    // Store slices are listed so the ticks follow outages, manual input and scenarios.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minute, thresholds, outages, manualEntries, volumeBoost]);

  const sortedRows = [...rows].sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.p.id.localeCompare(b.p.id));
  const issueCount = sortedRows.filter((r) => r.status !== "ok").length;
  const filteredRows = sortedRows.filter((r) => {
    if (pointFilter === "issues") return r.status !== "ok";
    if (pointFilter === "well") return r.p.kind === "well";
    if (pointFilter === "rob") return r.p.kind === "rob";
    return true;
  });

  const sensorCols: Column<SensorRow>[] = [
    {
      key: "id",
      header: "Titik",
      render: ({ p }) => (
        <Link href={`/titik/${p.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-primary hover:underline">
          {p.id}
        </Link>
      ),
    },
    { key: "kind", header: "Jenis", render: ({ p }) => (p.kind === "well" ? (p.hasSensor ? "Sumur" : "Sumur manual") : "Sensor rob") },
    { key: "kawasan", header: "Kawasan", render: ({ p }) => p.kawasan },
    {
      key: "trend",
      header: "Tren",
      render: ({ p }) => {
        const tr = trends[p.id];
        return tr ? <TrendTicks samples={tr.samples} label={tr.label} max={tr.max} /> : null;
      },
    },
    {
      key: "value",
      header: "Nilai terakhir",
      numeric: true,
      render: ({ p }) => {
        if (p.kind === "well") return `${fmtNum(todayVolume(state, p, now))} m³`;
        const v = state.telemetry.latest[p.id]?.value;
        return v === undefined ? "–" : `${fmtNum(v)} cm`;
      },
    },
    { key: "batt", header: "Baterai", numeric: true, render: ({ p }) => (state.telemetry.latest[p.id]?.battery !== undefined ? `${state.telemetry.latest[p.id].battery}%` : "–") },
    { key: "rssi", header: "RSSI", numeric: true, render: ({ p }) => (state.telemetry.latest[p.id]?.rssi !== undefined ? `${state.telemetry.latest[p.id].rssi} dBm` : "–") },
    {
      key: "last",
      header: "Terakhir kirim",
      render: ({ p }) => {
        if (p.kind === "well" && !p.hasSensor) return <span className="text-n-500">Input manual</span>;
        const r = state.telemetry.latest[p.id];
        return r ? fmtRelative(r.receivedAt, now) : "–";
      },
    },
    { key: "status", header: "Status", render: ({ status }) => <StatusBadge status={status} variant="dot" /> },
    {
      key: "action",
      header: "Aksi",
      numeric: true,
      render: ({ p }) => (
        <Link
          href={`/titik/${p.id}`}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex h-7.5 items-center gap-1 rounded-lg bg-teal-50 px-2.5 text-caption font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
        >
          Detail <ArrowUpRight size={13} aria-hidden />
        </Link>
      ),
    },
  ];

  const totalSensors = sensorEquipped.length || 1;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Dashboard"
        description="Ringkasan kondisi air tanah dan banjir rob pesisir Semarang"
        actions={
          <span className="inline-flex h-9 items-center rounded-xl bg-white px-3.5 text-caption font-medium text-n-600 shadow-card tabular-nums">
            Diperbarui {fmtClock(now)} WIB
          </span>
        }
      />

      {/* 4 shadow-elevated KPI cards */}
      <section aria-label="Ringkasan status utama" className="grid animate-fade-up grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="#status-sensor"
          className="group flex flex-col justify-between rounded-2xl bg-white p-5 shadow-card transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-card-hover"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-small font-medium text-n-500">
              <Radio size={15} className="text-primary" aria-hidden />
              Sensor Aktif
            </span>
            <ArrowUpRight size={14} className="text-n-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" aria-hidden />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5 tabular-nums">
            <span className="text-metric tracking-[-0.02em] text-n-900">{sensorActive}</span>
            <span className="text-body text-n-400">/ {sensorEquipped.length}</span>
          </div>
          <p className="mt-1 text-caption text-n-500">
            {sensorOffline > 0 ? `${sensorOffline} tidak aktif, ` : "Semua aktif, "}
            {manualWells.length} sumur manual
          </p>
          <div className="mt-3 flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-n-100" aria-hidden>
            {sensorOk > 0 && <span className="rounded-full bg-[#55AC68] transition-[width] duration-300" style={{ width: `${(sensorOk / totalSensors) * 100}%` }} />}
            {sensorDanger > 0 && <span className="rounded-full bg-[#E26A5C] transition-[width] duration-300" style={{ width: `${(sensorDanger / totalSensors) * 100}%` }} />}
            {sensorOffline > 0 && <span className="rounded-full bg-[#8A9BAE] transition-[width] duration-300" style={{ width: `${(sensorOffline / totalSensors) * 100}%` }} />}
          </div>
        </Link>

        <Link
          href="/alarm"
          className="group flex flex-col justify-between rounded-2xl bg-white p-5 shadow-card transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-card-hover"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-small font-medium text-n-500">
              <BellRing size={15} className={unacknowledged > 0 ? "text-danger-700" : "text-primary"} aria-hidden />
              Alarm Hari Ini
            </span>
            <ArrowUpRight size={14} className="text-n-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" aria-hidden />
          </div>
          <div className={cn("mt-2.5 text-metric tracking-[-0.02em] tabular-nums", unacknowledged > 0 ? "text-danger-700" : "text-n-900")}>
            {alarmsToday.length}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption">
            <span className={unacknowledged > 0 ? "font-semibold text-n-700" : "text-n-500"}>{unacknowledged} belum diakui</span>
            <span className={alarmDelta.tone === "danger" ? "text-danger-700" : alarmDelta.tone === "ok" ? "text-ok-700" : "text-n-400"}>
              ({alarmDelta.text})
            </span>
          </div>
        </Link>

        <Link
          href="/verifikasi"
          className="group flex flex-col justify-between rounded-2xl bg-white p-5 shadow-card transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-card-hover"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-small font-medium text-n-500">
              <ClipboardCheck size={15} className="text-primary" aria-hidden />
              Laporan Warga
            </span>
            <ArrowUpRight size={14} className="text-n-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" aria-hidden />
          </div>
          <div className="mt-2.5 text-metric tracking-[-0.02em] text-n-900 tabular-nums">{pending.length}</div>
          <p className="mt-1 text-caption text-n-500">{pending.length > 0 ? "Menunggu verifikasi petugas" : "Semua laporan sudah diperiksa"}</p>
        </Link>

        <Link
          href="#area-prioritas"
          className="group flex flex-col justify-between rounded-2xl bg-white p-5 shadow-card transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-card-hover"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-small font-medium text-n-500">
              <MapPin size={15} className="text-primary" aria-hidden />
              Area Prioritas
            </span>
            <ArrowUpRight size={14} className="text-n-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" aria-hidden />
          </div>
          <div className={cn("mt-2.5 text-metric tracking-[-0.02em] tabular-nums", areas.length > 0 ? "text-n-900" : "text-ok-700")}>{areas.length}</div>
          <p className="mt-1 truncate text-caption text-n-500">{areas.map((a) => a.kawasan).join(", ") || "Tidak ada kawasan prioritas"}</p>
        </Link>
      </section>

      {/* Zone 1 (Above the fold): Spatial map (8 cols) + unified action queue (4 cols) */}
      <div className="grid grid-cols-1 gap-4 animate-fade-up lg:grid-cols-12" style={{ animationDelay: "50ms" }}>
        <Panel
          flush
          className="overflow-hidden lg:col-span-8"
          title="Peta Pemantauan"
          actions={
            <Link href="/peta" className="inline-flex items-center gap-1 text-caption font-semibold text-primary transition-colors hover:text-primary-hover">
              Buka peta penuh <ArrowUpRight size={14} aria-hidden />
            </Link>
          }
        >
          <MapView className="h-[300px] rounded-b-2xl sm:h-[372px]" points={points} robAreas={robAreas} controls={false} ariaLabel="Peta ringkas titik pemantauan" />
        </Panel>

        <Panel
          flush
          className="flex flex-col lg:col-span-4"
          title="Perlu Tindakan"
          actions={
            <Segmented
              label="Jenis antrean tindakan"
              value={actionTab}
              onChange={setActionTab}
              items={[
                { key: "alarms", label: "Alarm", count: recentAlarms.length },
                { key: "reports", label: "Laporan", count: pending.length },
              ]}
            />
          }
        >
          <div className="flex h-[340px] flex-col sm:h-[372px]">
            <div className="flex-1 overflow-y-auto overscroll-contain">
              {actionTab === "alarms" ? (
                recentAlarms.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
                    <CheckCircle2 size={22} className="text-[#55AC68]" aria-hidden />
                    <p className="text-small font-medium text-n-700">Tidak ada alarm hari ini.</p>
                    <p className="text-caption text-n-500">Semua titik berada dalam batas aman.</p>
                  </div>
                ) : (
                  <ul className="divide-y divide-n-100">
                    {recentAlarms.map((a) => {
                      const p = ALL_POINTS.find((x) => x.id === a.pointId);
                      return (
                        <li key={a.id}>
                          <Link href={`/alarm?id=${a.id}`} className="group block px-5 py-3.5 transition-colors hover:bg-n-50">
                            <div className="flex items-center justify-between gap-2">
                              <AlarmTypeBadge type={a.type} />
                              <span className="text-caption text-n-500">{alarmStatusLabel(a.status)}</span>
                            </div>
                            <div className="mt-1.5 flex items-center justify-between gap-2">
                              <p className="truncate text-small text-n-700">
                                <span className="font-semibold text-n-900">{a.pointId}</span>{" "}
                                <span className="text-n-500">{p?.kawasan}</span>
                              </p>
                              <span className="shrink-0 text-caption text-n-400 tabular-nums">{fmtRelative(a.startedAt, now)}</span>
                            </div>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )
              ) : pending.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
                  <CheckCircle2 size={22} className="text-[#55AC68]" aria-hidden />
                  <p className="text-small font-medium text-n-700">Tidak ada laporan baru.</p>
                  <p className="text-caption text-n-500">Semua laporan warga telah diperiksa.</p>
                </div>
              ) : (
                <ul className="divide-y divide-n-100">
                  {pending.slice(0, 8).map((r) => (
                    <li key={r.id}>
                      <Link href="/verifikasi" className="block px-5 py-3.5 transition-colors hover:bg-n-50">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-small font-semibold text-n-900 tabular-nums">{r.id}</span>
                          <span className="text-caption text-n-400 tabular-nums">{fmtRelative(r.submittedAt, now)}</span>
                        </div>
                        <p className="mt-0.5 truncate text-caption text-n-500">{r.kawasan ?? "Lokasi di peta"} (Belum diverifikasi)</p>
                        {r.description && <p className="mt-1 line-clamp-1 text-caption text-n-700">{r.description}</p>}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="border-t border-n-100 px-5 py-3">
              <Link
                href={actionTab === "alarms" ? "/alarm" : "/verifikasi"}
                className="inline-flex items-center gap-1.5 text-caption font-semibold text-primary transition-colors hover:text-primary-hover"
              >
                {actionTab === "alarms" ? "Lihat semua alarm" : "Buka verifikasi laporan"}
                <ArrowRight size={13} aria-hidden />
              </Link>
            </div>
          </div>
        </Panel>
      </div>

      {/* Zone 2: Groundwater trend chart (8 cols) + compact priority areas (4 cols) */}
      <div className="grid grid-cols-1 gap-4 animate-fade-up lg:grid-cols-12" style={{ animationDelay: "100ms" }}>
        <VolumeByAreaChart now={now} className="lg:col-span-8" />

        <Panel flush id="area-prioritas" className="scroll-mt-20 lg:col-span-4" title="Area Prioritas">
          {areas.length === 0 ? (
            <div className="flex h-[284px] flex-col items-center justify-center gap-2 p-6 text-center">
              <CheckCircle2 size={22} className="text-[#55AC68]" aria-hidden />
              <p className="text-small font-medium text-n-700">Tidak ada kawasan prioritas saat ini.</p>
              <p className="text-caption text-n-500">Tidak ada alarm aktif atau titik melewati ambang.</p>
            </div>
          ) : (
            <ul className="divide-y divide-n-100">
              {areas.map((a) => (
                <li key={a.kawasan} className="px-5 py-3.5 transition-colors hover:bg-n-50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-n-900">{a.kawasan}</span>
                    <StatusBadge status={a.status} variant="dot" />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3 text-caption text-n-500 tabular-nums">
                    <span>
                      Alarm aktif: <strong className="font-semibold text-n-700">{a.openAlarms}</strong>
                    </span>
                    <span>
                      Rob tertinggi:{" "}
                      <strong className="font-semibold text-n-700">{a.robMax ? `${a.robMax.id} (${fmtNum(a.robMax.value)} cm)` : "–"}</strong>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Zone 3: Filterable & paginated telemetry ledger */}
      <div className="animate-fade-up" style={{ animationDelay: "140ms" }}>
        <Panel
          flush
          className="scroll-mt-20"
          title="Status Titik Pemantauan"
          id="status-sensor"
          actions={
            <Segmented
              label="Filter titik pemantauan"
              value={pointFilter}
              onChange={setPointFilter}
              items={[
                { key: "all", label: "Semua", count: sortedRows.length },
                { key: "issues", label: "Bermasalah", count: issueCount },
                { key: "well", label: "Sumur", count: sortedRows.filter((r) => r.p.kind === "well").length },
                { key: "rob", label: "Rob", count: sortedRows.filter((r) => r.p.kind === "rob").length },
              ]}
            />
          }
        >
          <DataTable
            columns={sensorCols}
            rows={filteredRows}
            rowKey={(r) => r.p.id}
            pageSize={8}
            onRowClick={(r) => router.push(`/titik/${r.p.id}`)}
            caption="Status semua titik pemantauan"
            empty={{ title: "Tidak ada titik sesuai filter.", description: "Pilih kategori lain untuk melihat seluruh titik pemantauan." }}
          />
        </Panel>
      </div>
    </div>
  );
}
