"use client";
// Stacked daily groundwater volume per kawasan (sum of wellDailySeries). Today = partial day.
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS_TICK, C, GRID } from "@/components/charts/theme";
import { Panel, Segmented } from "@/components/ui";
import { KAWASAN_LIST, WELLS } from "@/lib/data/points";
import { fmtAxis, fmtNum } from "@/lib/format";
import { useDemoStore } from "@/store/demo-store";
import { wellDailySeries } from "@/store/selectors";

// Bright coastal telemetry palette: sky blue, deep ocean, harbor slate, coastal amber.
const COLORS = [C.teal500, C.navy700, C.slate, C.subs];
const AREAS = KAWASAN_LIST.filter((k) => WELLS.some((w) => w.kawasan === k));
type Period = "7" | "30";

interface TipRow {
  dataKey?: unknown;
  value?: unknown;
  color?: string;
}

function VolumeTooltip({ active, payload, label, range }: { active?: boolean; payload?: readonly TipRow[]; label?: unknown; range: "7d" | "30d" }) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s, p) => s + (typeof p.value === "number" ? p.value : 0), 0);
  return (
    <div className="rounded-xl bg-white p-3 text-caption shadow-pop">
      <p className="font-medium text-n-500">{fmtAxis(Number(label), range)}</p>
      <ul className="mt-1.5 space-y-1">
        {[...payload].reverse().map((p) => (
          <li key={String(p.dataKey)} className="flex items-center gap-2 text-n-700">
            <span className="h-2 w-2 rounded-[2px]" style={{ background: p.color }} aria-hidden />
            <span className="flex-1">{String(p.dataKey)}</span>
            <span className="font-semibold text-n-900 tabular-nums">{fmtNum(Number(p.value ?? 0))} m³</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 border-t border-n-100 pt-1.5 font-semibold text-n-900 tabular-nums">Total {fmtNum(total)} m³</p>
    </div>
  );
}

export function VolumeByAreaChart({ now, className }: { now: number; className?: string }) {
  const [period, setPeriod] = useState<Period>("7");
  const manualEntries = useDemoStore((s) => s.manualEntries);
  const volumeBoost = useDemoStore((s) => s.volumeBoost);
  const alarms = useDemoStore((s) => s.alarms);
  const minute = Math.floor(now / 60_000);
  const range = period === "7" ? "7d" : "30d";

  const data = useMemo(() => {
    const st = useDemoStore.getState();
    const t = minute * 60_000;
    const days = period === "7" ? 7 : 30;
    const rows: Record<string, number>[] = [];
    for (const w of WELLS) {
      wellDailySeries(st, w, t, days).forEach((d, i) => {
        rows[i] ??= Object.fromEntries([["day", d.day], ...AREAS.map((k) => [k, 0])]);
        rows[i][w.kawasan] += d.volume ?? 0;
      });
    }
    return rows;
    // Store slices are listed so the chart follows manual input and scenarios.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minute, period, manualEntries, volumeBoost, alarms]);

  return (
    <Panel
      flush
      className={className}
      title="Volume Pengambilan Air Tanah (m³)"
      actions={<Segmented label="Periode" value={period} onChange={setPeriod} items={[{ key: "7", label: "7 hari" }, { key: "30", label: "30 hari" }]} />}
    >
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 pt-3.5 text-caption text-n-500">
        {AREAS.map((k, i) => (
          <li key={k} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLORS[i] }} aria-hidden />
            {k}
          </li>
        ))}
        <li className="ml-auto text-n-400">Hari ini sampai jam sekarang</li>
      </ul>
      <div className="h-[250px] px-3 pb-3" role="img" aria-label={`Grafik batang bertumpuk volume harian ${period} hari per kawasan`}>
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 800, height: 250 }}>
          <BarChart data={data} margin={{ top: 12, right: 8, left: 0, bottom: 0 }} barCategoryGap={period === "7" ? "34%" : "22%"}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="day" tickFormatter={(t: number) => fmtAxis(t, range)} tick={AXIS_TICK} stroke={C.n200} tickLine={false} minTickGap={12} />
            <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} width={50} tickFormatter={(v: number) => fmtNum(v)} />
            <Tooltip cursor={{ fill: "rgb(2 132 199 / 0.06)" }} content={<VolumeTooltip range={range} />} />
            {AREAS.map((k, i) => (
              <Bar
                key={k}
                dataKey={k}
                stackId="v"
                fill={COLORS[i]}
                stroke={C.surface}
                strokeWidth={1.5}
                radius={period === "7" ? 4 : 2}
                maxBarSize={26}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
