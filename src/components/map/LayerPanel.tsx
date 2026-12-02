"use client";
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import type { LayerKey } from "./MapView";
import { LayerSymbol } from "./symbols";

export const LAYER_LABEL: Record<LayerKey, string> = {
  wells: "Titik sumur",
  rob: "Sensor rob",
  subsidence: "Area rawan subsidence",
  robAreas: "Area rob",
  reports: "Laporan warga terverifikasi",
};

const ALL_LAYERS: LayerKey[] = ["wells", "rob", "subsidence", "robAreas", "reports"];

/** Floating shadow-first layer toggle card. */
export function LayerPanel({
  layers,
  onChange,
  counts = {},
  keys = ALL_LAYERS,
  className,
  defaultOpen = true,
  children,
}: {
  layers: Partial<Record<LayerKey, boolean>>;
  onChange: (key: LayerKey, visible: boolean) => void;
  counts?: Partial<Record<LayerKey, number>>;
  keys?: LayerKey[];
  className?: string;
  /** Initial expanded state (e.g. collapsed on phones so the map stays visible). */
  defaultOpen?: boolean;
  /** Extra controls under the list (e.g. status filter). */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={cn("w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white/95 shadow-pop backdrop-blur-md", className)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="flex h-11 w-full items-center justify-between px-4 text-small font-semibold text-n-900"
      >
        Lapisan Peta
        <ChevronDown size={16} className={cn("text-n-500 transition-transform duration-150", !open && "-rotate-90")} aria-hidden />
      </button>
      {open && (
        <div className="border-t border-n-100 px-3 py-2">
          {keys.map((k) => {
            const on = layers[k] !== false;
            return (
              <label key={k} className="flex h-9 cursor-pointer items-center gap-2.5 rounded-xl px-1.5 transition-colors hover:bg-n-50">
                <input type="checkbox" checked={on} onChange={(e) => onChange(k, e.target.checked)} className="h-4 w-4 rounded accent-[#0284C7]" />
                <span className={cn("flex flex-1 items-center gap-2", !on && "opacity-45")}>
                  <LayerSymbol layer={k} />
                  <span className="text-small text-n-900">{LAYER_LABEL[k]}</span>
                </span>
                {counts[k] !== undefined && <span className="text-caption font-medium tabular-nums text-n-500">{counts[k]}</span>}
              </label>
            );
          })}
          {children}
        </div>
      )}
    </div>
  );
}
