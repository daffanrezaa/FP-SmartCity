import type { ReactNode } from "react";
import { CircleCheck, CircleX, Clock, OctagonAlert, WifiOff, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { STATUS_LABEL, STATUS_LABEL_PUBLIC } from "@/lib/status";
import type { ReportStatus, Status } from "@/lib/types";

export type BadgeTone = "ok" | "danger" | "offline" | "warn" | "neutral";

/** Calm matte rounded pills with surface-colored (#ffffff) knockout text, no borders or extra chrome. */
const TONE: Record<BadgeTone, string> = {
  ok: "bg-[#55AC68] text-surface",
  warn: "bg-[#DEA72E] text-surface",
  danger: "bg-[#E26A5C] text-surface",
  offline: "bg-[#8A9BAE] text-surface",
  neutral: "bg-[#94A6B8] text-surface",
};

export const STATUS_DOT: Record<BadgeTone, string> = {
  ok: "bg-[#55AC68]",
  warn: "bg-[#DEA72E]",
  danger: "bg-[#E26A5C]",
  offline: "bg-[#8A9BAE]",
  neutral: "bg-[#94A6B8]",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: BadgeTone;
  /** Kept optional for call-site compatibility; calm pill style renders clean text only. */
  icon?: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center justify-center rounded-full px-3 text-[12px] leading-none font-semibold tracking-[0.01em] whitespace-nowrap",
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export const STATUS_ICON: Record<Status, LucideIcon> = { ok: CircleCheck, danger: OctagonAlert, offline: WifiOff };

/** Status label: calm rounded pill with surface-matched knockout text. */
export function StatusBadge({ status, publicLabel }: { status: Status; publicLabel?: boolean; variant?: "badge" | "dot" }) {
  const label = (publicLabel ? STATUS_LABEL_PUBLIC : STATUS_LABEL)[status];
  return <Badge tone={status}>{label}</Badge>;
}

const REPORT: Record<ReportStatus, { tone: BadgeTone; icon: LucideIcon; label: string }> = {
  pending: { tone: "warn", icon: Clock, label: "Belum diverifikasi" },
  verified: { tone: "ok", icon: CircleCheck, label: "Terverifikasi" },
  rejected: { tone: "danger", icon: CircleX, label: "Ditolak" },
};

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const r = REPORT[status];
  return <Badge tone={r.tone}>{r.label}</Badge>;
}
