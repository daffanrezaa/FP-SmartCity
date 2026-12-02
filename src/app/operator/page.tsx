"use client";
// Stakeholder (Operator) summary: groundwater use per own well vs permit quota (no map, other wells, rob, or reports).
import { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Droplets, Gauge, OctagonAlert } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS_TICK, GRID } from "@/components/charts/theme";
import { EmptyState, MetricCard, PageHeader, Panel, STATUS_DOT, StatusBadge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { WELLS, companyName } from "@/lib/data/points";
import { fmtAxis, fmtClock, fmtDateTimeText, fmtNum } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { useDemoStore } from "@/store/demo-store";
import { pointStatus, todayVolume, wellDailySeries } from "@/store/selectors";
import { useSessionStore } from "@/store/session-store";

const SERIES = ["#0284C7", "#0EA5E9", "#F59E0B", "#64748B", "#0369A1"];

export default function OperatorPage() {
  const now = useNow();
  const companyId = useSessionStore((s) => s.session?.companyId);
  const own = useMemo(() => WELLS.filter((w) => w.companyId === companyId), [companyId]);
  const latest = useDemoStore((s) => s.telemetry.latest);
  const alarms = useDemoStore((s) => s.alarms);
  const settings = useDemoStore((s) => s.settings);
  const thresholds = settings.thresholds;
  const manualEntries = useDemoStore((s) => s.manualEntries);
  const s = useDemoStore.getState();

  const cards = own.map((w) => {
    const used = todayVolume(s, w, now);
    const quota = thresholds[w.id];
    const spark = wellDailySeries(s, w, now, 7).map((d) => ({ day: d.day, v: d.volume }));
    return { w, used, quota, status: pointStatus(s, w.id, now), spark };
  });

  const daily = useMemo(() => {
    const st = { ...useDemoStore.getState(), manualEntries, alarms, settings };
    const per = own.slice(0, SERIES.length).map((w) => wellDailySeries(st, w, now, 30));
    return (per[0] ?? []).map((d, i) => Object.fromEntries([["day", d.day], ...own.slice(0, SERIES.length).map((w, j) => [w.id, per[j][i].volume])]));
  }, [own, now, manualEntries, alarms, settings]);

  const totalUsed = cards.reduce((a, c) => a + c.used, 0);
  const totalQuota = cards.reduce((a, c) => a + (c.quota ?? 0), 0);
  const over = cards.filter((c) => c.status === "danger").length;

  return (
    <>
      <PageHeader title={`Sumur ${companyName(companyId)}`} description={`${own.length} sumur terdaftar`} />
      {own.length === 0 ? (
        <Panel>
          <EmptyState icon={Droplets} title="Belum ada sumur terdaftar" description="Hubungi administrator untuk mendaftarkan sumur." />
        </Panel>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <MetricCard label="Total Pemakaian Hari Ini" icon={Droplets} value={`${fmtNum(totalUsed)} m³`} sub={`Sampai ${fmtClock(now)} WIB`} />
            <MetricCard label="Total Kuota" icon={Gauge} tone="info" value={`${fmtNum(totalQuota)} m³`} sub="Per hari, sesuai izin" />
            <MetricCard label="Sumur Melewati Ambang" icon={OctagonAlert} tone="danger" value={over} alert={over > 0} sub={`dari ${own.length} sumur`} />
          </div>

          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {cards.map(({ w, used, quota, status, spark }, i) => {
              const pct = quota ? (used / quota) * 100 : 0;
              const scale = Math.max(used, quota ?? 0) || 1;
              return (
                <li
                  key={w.id}
                  className="flex flex-col rounded-2xl bg-white p-5 shadow-card transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-card-hover"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-heading text-h3 tabular-nums text-n-900">{w.id}</p>
                      <p className="text-small text-n-500">
                        {w.kawasan}
                        {w.hasSensor ? "" : " (tanpa sensor, input manual)"}
                      </p>
                    </div>
                    <StatusBadge status={status} />
                  </div>
                  {status === "offline" ? (
                    <p className="mt-3 text-small text-n-700">
                      Data terakhir {latest[w.id] ? fmtDateTimeText(latest[w.id].measuredAt) : "-"}
                    </p>
                  ) : (
                    <p className="mt-3 text-body text-n-900 tabular-nums">
                      {fmtNum(used)} / {quota !== undefined ? fmtNum(quota) : "-"} m³ <span className="text-n-500">({fmtNum(pct)}%)</span>
                    </p>
                  )}
                  <div
                    className="relative mt-2.5 h-2 rounded-full bg-n-100"
                    role="img"
                    aria-label={`Pemakaian ${fmtNum(pct)}% dari kuota harian`}
                  >
                    <span className={cn("absolute inset-y-0 left-0 rounded-full", STATUS_DOT[status])} style={{ width: `${Math.min(100, (used / scale) * 100)}%` }} />
                    {quota !== undefined && <span className="absolute -inset-y-1 w-0.5 rounded-full bg-n-900/65" style={{ left: `${(quota / scale) * 100}%` }} aria-hidden />}
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-caption text-n-500">Volume 7 hari</p>
                      <LineChart width={120} height={32} data={spark}>
                        <Line type="monotone" dataKey="v" stroke={SERIES[i % SERIES.length]} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />
                      </LineChart>
                    </div>
                    <Link href={`/operator/sumur/${w.id}`} className="inline-flex h-9 items-center gap-1 text-small font-semibold text-primary hover:underline">
                      Detail <ArrowRight size={15} aria-hidden />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>

          <Panel title="Volume Harian 30 Hari (m³)">
            <div className="h-[230px] sm:h-[280px]">
              <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 800, height: 280 }}>
                <BarChart data={daily} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="day" tickFormatter={(t: number) => fmtAxis(t, "30d")} tick={AXIS_TICK} stroke="var(--n-300)" minTickGap={16} />
                  <YAxis
                    tick={AXIS_TICK}
                    axisLine={false}
                    tickLine={false}
                    width={56}
                    tickFormatter={(v: number) => fmtNum(v)}
                  />
                  <Tooltip
                    labelFormatter={(t) => fmtAxis(Number(t), "30d")}
                    formatter={(v) => (v === null || v === undefined ? "Tidak ada data" : `${fmtNum(Number(v))} m³`)}
                    contentStyle={{
                      background: "#FFFFFF",
                      border: "none",
                      borderRadius: 12,
                      boxShadow: "0 12px 32px rgb(12 30 51 / 0.14)",
                      fontSize: 13,
                      color: "#0C1E33",
                    }}
                    labelStyle={{ color: "#627D98" }}
                    cursor={{ fill: "rgb(2 132 199 / 0.06)" }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {own.slice(0, SERIES.length).map((w, j) => (
                    <Bar key={w.id} dataKey={w.id} name={w.id} fill={SERIES[j]} maxBarSize={18} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="sr-only">
              Volume harian 30 hari untuk {own.map((w) => w.id).join(", ")}. Pemakaian hari ini total {fmtNum(totalUsed)} m³ dari kuota {fmtNum(totalQuota)} m³.
            </p>
          </Panel>
        </div>
      )}
    </>
  );
}
