import { cn } from "@/lib/cn";
import type { Status } from "@/lib/types";

export interface TrendSample {
  value: number | null;
  /** null = no data for this sample. */
  status: Status | null;
}

const TICK: Record<Status, string> = { ok: "bg-[#55AC68]", danger: "bg-[#E26A5C]", offline: "bg-[#8A9BAE]" };

/** Mini bar ticks: one thin bar per sample, colored by calm matte status palette. */
export function TrendTicks({ samples, label, max }: { samples: TrendSample[]; label: string; max?: number }) {
  const top = Math.max(max ?? 0, ...samples.map((s) => s.value ?? 0)) || 1;
  return (
    <span role="img" aria-label={label} title={label} className="inline-flex h-5 items-end gap-[2px] align-middle">
      {samples.map((s, i) => (
        <span
          key={i}
          className={cn("w-[3px] rounded-full", s.status ? TICK[s.status] : "bg-n-200")}
          style={{ height: `${s.value === null ? 20 : Math.max(25, Math.min(100, (s.value / top) * 100))}%` }}
        />
      ))}
    </span>
  );
}
