"use client";
import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";
import { C } from "./theme";

/** Sparkline without axes/tooltip (design.md §5.5). Nulls break the line. */
export function Sparkline({ data, color = C.teal500, label }: { data: { t: number; value: number | null }[]; color?: string; label: string }) {
  return (
    <div className="h-10 w-full" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 2, bottom: 4, left: 2 }}>
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Line type="monotone" dataKey="value" stroke={color} strokeWidth={1.5} dot={false} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
