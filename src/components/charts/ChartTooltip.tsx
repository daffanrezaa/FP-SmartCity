"use client";
import { fmtNum } from "@/lib/format";

interface Row {
  value?: unknown;
  dataKey?: unknown;
  payload?: Record<string, unknown>;
}

/**
 * Shadow-first tooltip card: time line + value with unit; adds "Melewati ambang" when value > threshold.
 */
export function ChartTooltip({
  active,
  payload,
  label,
  unit,
  threshold,
  formatLabel,
  valueKey = "value",
}: {
  active?: boolean;
  payload?: readonly Row[];
  label?: unknown;
  unit: string;
  threshold?: number;
  formatLabel: (label: unknown, row?: Record<string, unknown>) => string;
  valueKey?: string;
}) {
  if (!active || !payload?.length) return null;
  const row = payload.find((p) => p.dataKey === valueKey) ?? payload[0];
  const v = typeof row.value === "number" ? row.value : null;
  return (
    <div className="rounded-xl bg-white p-2.5 shadow-pop">
      <p className="text-caption text-n-500">{formatLabel(label, row.payload)}</p>
      <p className="mt-0.5 text-small font-semibold tabular-nums text-n-900">{v === null ? "Tidak ada data" : `${fmtNum(v)} ${unit}`}</p>
      {v !== null && threshold !== undefined && v > threshold && <p className="mt-0.5 text-caption font-semibold text-danger-700">Melewati ambang</p>}
    </div>
  );
}
