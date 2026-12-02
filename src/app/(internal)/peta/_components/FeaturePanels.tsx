"use client";
// Side-panel bodies for /peta: point, area (subsidence + tide trend), verified citizen report.
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { IllustrativeChip } from "@/components/map";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import { Sparkline } from "@/components/charts/Sparkline";
import { AXIS_TICK, C, GRID } from "@/components/charts/theme";
import { ReportStatusBadge, StatusBadge, buttonClass } from "@/components/ui";
import { companyName } from "@/lib/data/points";
import { fmtAxis, fmtDateTime, fmtDateTimeText, fmtNum, fmtRelative } from "@/lib/format";
import type { AreaProps, CitizenReport, MonitoringPoint } from "@/lib/types";
import type { DemoData } from "@/store/demo-store";
import { pointStatus, robLevelSeries, subsidenceSeries, tideSeries, todayVolume, wellDebitSeries } from "@/store/selectors";

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 text-small">
      <span className="text-n-500">{label}</span>
      <span className="text-right font-medium text-n-900 tabular-nums">{value}</span>
    </div>
  );
}

export function PointPanel({ s, point, now }: { s: DemoData; point: MonitoringPoint; now: number }) {
  const status = pointStatus(s, point.id, now);
  const latest = s.telemetry.latest[point.id];
  const threshold = s.settings.thresholds[point.id] ?? 0;
  const sensor = point.kind === "rob" || point.hasSensor;

  return (
    <>
      <div className="space-y-1.5">
        <StatusBadge status={status} />
        <p className="text-small text-n-700">{point.kind === "well" ? `Sumur bor (${companyName(point.companyId)})` : "Sensor level rob"}</p>
        <p className="text-small text-n-500">
          {point.kawasan}, Kec. {point.district}
        </p>
      </div>
      <hr className="border-n-100" />
      {point.kind === "well" ? (
        <WellValues s={s} point={point} now={now} threshold={threshold} />
      ) : (
        <div>
          <p className="text-caption text-n-500">Level genangan</p>
          <p className="text-metric-sm text-n-900">{latest ? `${fmtNum(latest.value)} cm` : "–"}</p>
          <p className="text-small text-n-500">Ambang {fmtNum(threshold)} cm</p>
        </div>
      )}
      {sensor ? (
        <div className="space-y-1.5">
          <Row label="Baterai" value={latest ? `${latest.battery}%` : "–"} />
          <Row label="RSSI" value={latest ? `${latest.rssi} dBm` : "–"} />
          <Row label="Terakhir kirim" value={latest ? fmtRelative(latest.receivedAt, now) : "–"} />
        </div>
      ) : (
        <p className="text-small text-n-500">Data dari input manual (sumur tanpa sensor).</p>
      )}
      {sensor && (
        <div>
          <p className="text-caption text-n-500">{point.kind === "well" ? "Debit 24 jam" : "Level 24 jam"}</p>
          <Sparkline
            data={point.kind === "well" ? wellDebitSeries(s, point, now) : robLevelSeries(s, point.id, now, "24h")}
            color={point.kind === "well" ? C.teal500 : C.navy700}
            label={`Tren 24 jam ${point.id}`}
          />
        </div>
      )}
      <Link href={`/titik/${point.id}`} className={buttonClass("secondary", "md", "w-full")}>
        Buka detail <ArrowRight size={16} aria-hidden />
      </Link>
    </>
  );
}

function WellValues({ s, point, now, threshold }: { s: DemoData; point: Extract<MonitoringPoint, { kind: "well" }>; now: number; threshold: number }) {
  const latest = s.telemetry.latest[point.id];
  const vol = todayVolume(s, point, now);
  const pct = threshold ? (vol / threshold) * 100 : 0;
  return (
    <div className="space-y-2">
      {point.hasSensor && (
        <div>
          <p className="text-caption text-n-500">Debit</p>
          <p className="text-metric-sm text-n-900">{latest ? `${fmtNum(latest.value)} m³/jam` : "–"}</p>
        </div>
      )}
      <div>
        <p className="text-small text-n-700">
          Hari ini {fmtNum(vol)} / {fmtNum(threshold)} m³
        </p>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-n-100" role="img" aria-label={`Pemakaian ${Math.round(pct)}% dari kuota harian`}>
          <div className={pct > 100 ? "h-full rounded-full bg-[#E26A5C]" : "h-full rounded-full bg-primary"} style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
      </div>
    </div>
  );
}

export function AreaPanel({ s, area, now }: { s: DemoData; area: AreaProps; now: number }) {
  const subs = subsidenceSeries(area.district, now);
  const tide = tideSeries(s, now).map((p) => ({ t: p.t, value: p.levelCm }));
  const tideFrom = tide[0]?.t ?? now;
  const tideTo = tide[tide.length - 1]?.t ?? now;
  const last = subs[subs.length - 1];

  return (
    <>
      <div className="space-y-1">
        <p className="text-small text-n-700">{area.category === "rob" ? "Area rob" : "Area rawan subsidence"}</p>
        <p className="text-small text-n-500">
          {area.kawasan ? `${area.kawasan}, ` : ""}Kec. {area.district}
        </p>
        {area.rateClass && <p className="text-small text-n-700">Kelas: {area.rateClass}</p>}
        <p className="text-small text-n-500">Sumber: {area.source}</p>
        <IllustrativeChip />
      </div>
      <hr className="border-n-100" />

      <figure>
        <figcaption className="mb-1 text-small font-semibold text-n-900">Tren subsidence Kec. {area.district}</figcaption>
        <p className="mb-1 text-caption text-n-500">Penurunan kumulatif (cm), 24 bulan — data impor instansi resmi, bukan pengukuran sistem</p>
        <div className="h-[140px]" aria-hidden>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={subs} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="month" tick={AXIS_TICK} stroke={C.n300} tickLine={false} tickFormatter={(m: string) => `${m.slice(5)}/${m.slice(2, 4)}`} minTickGap={16} />
              <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={36} />
              <Tooltip content={<ChartTooltip unit="cm" valueKey="cumulativeCm" formatLabel={(l) => `Bulan ${String(l)}`} />} />
              <Line type="monotone" dataKey="cumulativeCm" stroke={C.subs} strokeWidth={2} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="sr-only">
          Penurunan kumulatif hingga {last?.month}: {fmtNum(last?.cumulativeCm ?? 0)} cm.
        </p>
      </figure>

      <figure>
        <figcaption className="mb-1 text-small font-semibold text-n-900">Pasang surut</figcaption>
        <p className="mb-1 text-caption text-n-500">
          Tinggi muka air (cm), {fmtDateTime(tideFrom).slice(0, 10)}–{fmtDateTime(tideTo).slice(0, 10)} ({s.imports.tide ? "impor CSV instansi resmi" : "data impor bawaan"})
        </p>
        <div className="h-[140px]" aria-hidden>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={tide} margin={{ top: 6, right: 6, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis
                dataKey="t"
                type="number"
                scale="time"
                domain={[tideFrom, tideTo]}
                tick={AXIS_TICK}
                stroke={C.n300}
                tickLine={false}
                tickFormatter={(t: number) => fmtAxis(t, "30d")}
                minTickGap={24}
              />
              <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={36} />
              <Tooltip content={<ChartTooltip unit="cm" formatLabel={(l) => (typeof l === "number" ? fmtDateTime(l) : "")} />} />
              <Line type="monotone" dataKey="value" stroke={C.navy700} strokeWidth={1.5} dot={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </figure>
      <p className="text-caption text-n-500">Grafik area memakai data ilustrasi.</p>
    </>
  );
}

export function ReportPanel({ report }: { report: CitizenReport }) {
  return (
    <>
      <div className="space-y-1.5">
        <ReportStatusBadge status={report.status} />
        <p className="text-small text-n-700">Laporan warga{report.kawasan ? ` (${report.kawasan})` : ""}</p>
        <p className="text-small text-n-500">Kejadian {fmtDateTimeText(report.occurredAt)}</p>
      </div>
      <p className="text-body text-n-900">{report.description}</p>
      {report.photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={report.photo} alt={`Foto laporan ${report.id}`} className="max-h-44 w-full rounded-xl object-cover shadow-card" />
      )}
      {report.reviewedAt && (
        <div className="space-y-1 text-small">
          <p className="text-n-700">
            {report.status === "verified" ? "Diverifikasi" : "Ditinjau"} oleh {report.reviewedBy} pada {fmtDateTime(report.reviewedAt)}
          </p>
          {report.note && <p className="text-n-500">Catatan: {report.note}</p>}
        </div>
      )}
      <p className="text-caption text-n-500">Laporan warga bukan data resmi.</p>
    </>
  );
}
