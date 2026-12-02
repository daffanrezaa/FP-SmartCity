import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export type MetricTone = "primary" | "info" | "ok" | "danger" | "warn" | "offline";

export interface MetricDelta {
  /** e.g. "+3 dari kemarin" */
  text: string;
  dir: "up" | "down" | "flat";
  /** Color meaning of the change (more alarms = danger). */
  tone: "ok" | "danger" | "neutral";
}

interface MetricCardProps {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: LucideIcon;
  /** Kept for compatibility; restrained telemetry styling only highlights alert states. */
  tone?: MetricTone;
  /** Value in danger color (e.g. active alarms > 0). */
  alert?: boolean;
  href?: string;
  /** Bottom row, left: change vs. yesterday — only when an honest comparison exists. */
  delta?: MetricDelta;
  /** Bottom row: neutral note (right of delta, or subtle footer). */
  note?: ReactNode;
  /** Extra content under the value (e.g. stacked status bar). */
  children?: ReactNode;
}

const DELTA_TONE = { ok: "text-ok-700", danger: "text-danger-700", neutral: "text-n-500" } as const;
const DELTA_ICON = { up: ArrowUpRight, down: ArrowDownRight, flat: Minus } as const;

/** Shadow-first telemetry metric card: clean label + monochrome icon, big tabular value, honest delta. */
export function MetricCard({ label, value, sub, icon: Icon, alert, href, delta, note, children }: MetricCardProps) {
  const DeltaIcon = delta ? DELTA_ICON[delta.dir] : null;
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-small font-medium text-n-500">
          {Icon && <Icon size={15} strokeWidth={1.75} className={cn("shrink-0", alert ? "text-danger-700" : "text-primary/80")} aria-hidden />}
          <span className="truncate">{label}</span>
        </span>
        {href && <ArrowUpRight size={14} className="shrink-0 text-n-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary" aria-hidden />}
      </div>
      <div className={cn("mt-2.5 text-metric tracking-[-0.02em] tabular-nums", alert ? "text-danger-700" : "text-n-900")}>{value}</div>
      {sub && <div className="mt-1 truncate text-small text-n-500">{sub}</div>}
      {children}
      {(delta || note) && (
        <div className="mt-auto pt-3">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-caption">
            {delta && DeltaIcon && (
              <span className={cn("inline-flex items-center gap-0.5 font-semibold whitespace-nowrap", DELTA_TONE[delta.tone])}>
                <DeltaIcon size={13} strokeWidth={2.25} aria-hidden />
                {delta.text}
              </span>
            )}
            {note && <span className="text-n-400">{note}</span>}
          </div>
        </div>
      )}
    </>
  );
  const cls = "group flex flex-col rounded-2xl bg-white p-5 shadow-card";
  return href ? (
    <Link href={href} className={cn(cls, "transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 hover:shadow-card-hover")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Stacked status bar for telemetry proportions. */
export function StackedBar({ parts, showLegend = true }: { parts: { value: number; className: string; label: string }[]; showLegend?: boolean }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div className="mt-3">
      <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-n-100">
        {parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <span key={p.label} className={cn("rounded-full transition-[width] duration-300 ease-out", p.className)} style={{ width: `${(p.value / total) * 100}%` }} />
          ))}
      </div>
      {showLegend && (
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-caption text-n-500">
          {parts.map((p) => (
            <li key={p.label} className="flex items-center gap-1.5">
              <span className={cn("h-1.5 w-1.5 rounded-full", p.className)} aria-hidden />
              {p.label} <span className="tabular-nums text-n-700">{p.value}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
