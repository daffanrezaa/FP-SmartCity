"use client";
// KF-04 chart for a well (24 h debit line, 7/30 d volume bars + quota) or a rob sensor (level + threshold).
import { useMemo, type ReactNode } from "react";
import { BarChart3 } from "lucide-react";
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import { AXIS_TICK, C, GRID } from "@/components/charts/theme";
import { EmptyState } from "@/components/ui";
import { fmtAxis, fmtDateTime, fmtNum } from "@/lib/format";
import type { MonitoringPoint } from "@/lib/types";
import type { DemoData } from "@/store/demo-store";
import { type Range, robLevelSeries, wellDailySeries, wellDebitSeries } from "@/store/selectors";

const DAY = 86_400_000;
const SPAN: Record<Range, number> = { "24h": DAY, "7d": 7 * DAY, "30d": 30 * DAY };

function Empty() {
  return (
    <div className="grid h-full place-items-center">
      <EmptyState icon={BarChart3} title="Belum ada data pada rentang ini" description="Pilih rentang lain atau tunggu data berikutnya." compact />
    </div>
  );
}

/** Axis top that includes the threshold line, rounded up to `step`. */
function niceTop(max: number, threshold: number | undefined, step: number) {
  return Math.ceil((Math.max(max, threshold ?? 0) * 1.1) / step) * step;
}

function maxOf<T>(rows: T[], get: (r: T) => number | null) {
  let best: T | undefined;
  for (const r of rows) {
    const v = get(r);
    if (v !== null && (best === undefined || v > (get(best) ?? -Infinity))) best = r;
  }
  return best;
}

export function PointChart({ state, point, range, now, height = 320 }: { state: DemoData; point: MonitoringPoint; range: Range; now: number; height?: number }) {
  const threshold = state.settings.thresholds[point.id];
  const start = now - SPAN[range];

  // Data gaps (node inactive) shown as shaded areas on time axes.
  const gaps = state.outages
    .filter((o) => o.pointId === point.id)
    .map((o) => ({ x1: Math.max(o.from, start), x2: Math.min(o.to ?? now, now) }))
    .filter((g) => g.x2 > g.x1);

  const timeSeries = useMemo(() => {
    if (point.kind === "rob") return robLevelSeries(state, point.id, now, range);
    if (range === "24h") return wellDebitSeries(state, point, now);
    return null;
  }, [state, point, now, range]);

  const daily = useMemo(() => {
    if (point.kind !== "well" || range === "24h") return null;
    return wellDailySeries(state, point, now, range === "7d" ? 7 : 30).map((d) => ({
      ...d,
      label: fmtAxis(d.day, range),
      manualMark: d.manual ? d.volume : null,
    }));
  }, [state, point, now, range]);

  const wrap = (chart: ReactNode, summary: string, unit: string, legend?: ReactNode) => (
    <figure>
      <div className="mb-1 flex items-center justify-between text-caption text-n-500">
        <span>{unit}</span>
        {legend}
      </div>
      <div style={{ height }} aria-hidden>
        {chart}
      </div>
      <figcaption className="sr-only">{summary}</figcaption>
    </figure>
  );

  // Daily volume bars (wells, 7/30 days).
  if (daily) {
    if (daily.every((d) => d.volume === null)) return <div style={{ height }}><Empty /></div>;
    const top = maxOf(daily, (d) => d.volume);
    const hasManual = daily.some((d) => d.manual);
    const summary = `Volume harian ${range === "7d" ? "7" : "30"} hari terakhir, maksimum ${fmtNum(top?.volume ?? 0)} m³ pada ${top?.label}. Kuota ${fmtNum(threshold)} m³ per hari.`;
    return wrap(
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={daily} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="label" tick={AXIS_TICK} stroke={C.n300} tickLine={false} interval="preserveStartEnd" minTickGap={8} />
          <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={48} domain={[0, (max: number) => niceTop(max, threshold, 100)]} />
          <Tooltip
            cursor={{ fill: C.off50 }}
            content={<ChartTooltip unit="m³" threshold={threshold} valueKey="volume" formatLabel={(l, row) => `${l}${row?.manual ? " (input manual)" : ""}`} />}
          />
          <Bar dataKey="volume" maxBarSize={18} radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {daily.map((d) => (
              <Cell key={d.day} fill={d.volume !== null && threshold !== undefined && d.volume > threshold ? C.danger600 : C.teal500} />
            ))}
          </Bar>
          {hasManual && (
            <Line dataKey="manualMark" stroke="none" isAnimationActive={false} dot={{ r: 3, fill: C.bg, stroke: C.navy700, strokeWidth: 1.5 }} activeDot={false} />
          )}
          {threshold !== undefined && (
            <ReferenceLine
              y={threshold}
              stroke={C.danger700}
              strokeWidth={1.5}
              strokeDasharray="6 4"
              label={{ value: `Kuota ${fmtNum(threshold)} m³`, position: "insideTopLeft", fill: C.danger700, fontSize: 12, fontWeight: 600 }}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>,
      summary,
      "m³/hari",
      hasManual ? (
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full border-[1.5px] border-navy-700 bg-n-0" aria-hidden />
          Input manual
        </span>
      ) : undefined,
    );
  }

  const data = timeSeries ?? [];
  if (!data.length || data.every((d) => d.value === null)) return <div style={{ height }}><Empty /></div>;

  const isRob = point.kind === "rob";
  const unit = isRob ? "cm" : "m³/jam";
  const top = maxOf(data, (d) => d.value);
  const rangeText = range === "24h" ? "24 jam" : range === "7d" ? "7 hari" : "30 hari";
  const summary = `${isRob ? "Level genangan" : "Debit"} ${rangeText} terakhir, maksimum ${fmtNum(top?.value ?? 0)} ${unit} pada ${top ? fmtDateTime(top.t) : "-"}.${
    isRob && threshold !== undefined ? ` Ambang ${fmtNum(threshold)} cm.` : ""
  }`;
  const color = isRob ? C.navy700 : C.teal500;

  return wrap(
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid {...GRID} />
        <XAxis
          dataKey="t"
          type="number"
          scale="time"
          domain={[start, now]}
          tick={AXIS_TICK}
          stroke={C.n300}
          tickLine={false}
          tickFormatter={(t: number) => fmtAxis(t, range)}
          minTickGap={24}
        />
        <YAxis
          tick={AXIS_TICK}
          axisLine={false}
          tickLine={false}
          width={48}
          domain={isRob ? [0, (max: number) => niceTop(max, threshold, 20)] : [0, "auto"]}
        />
        <Tooltip content={<ChartTooltip unit={unit} threshold={isRob ? threshold : undefined} formatLabel={(l) => (typeof l === "number" ? fmtDateTime(l) : "")} />} />
        {gaps.map((g) => (
          <ReferenceArea
            key={g.x1}
            x1={g.x1}
            x2={g.x2}
            fill={C.off50}
            fillOpacity={1}
            ifOverflow="hidden"
            label={{ value: "Tidak ada data", fill: C.n500, fontSize: 12, position: "insideTop" }}
          />
        ))}
        {isRob ? (
          <Area type="monotone" dataKey="value" stroke={color} strokeWidth={2} fill={color} fillOpacity={0.08} dot={false} connectNulls={false} isAnimationActive={false} />
        ) : (
          <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2} dot={false} connectNulls={false} isAnimationActive={false} />
        )}
        {isRob && threshold !== undefined && (
          <ReferenceLine
            y={threshold}
            stroke={C.danger700}
            strokeWidth={1.5}
            strokeDasharray="6 4"
            label={{ value: `Ambang ${fmtNum(threshold)} cm`, position: "insideTopLeft", fill: C.danger700, fontSize: 12, fontWeight: 600 }}
          />
        )}
      </ComposedChart>
    </ResponsiveContainer>,
    summary,
    unit,
    gaps.length ? <span>Area abu-abu: tidak ada data</span> : undefined,
  );
}
