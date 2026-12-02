"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { STATUS_LABEL } from "@/lib/status";
import type { Status } from "@/lib/types";
import type { LayerKey } from "./MapView";
import { LayerSymbol, StatusSymbol } from "./symbols";

const SHAPE_LABEL: Record<LayerKey, string> = {
  wells: "Sumur air tanah",
  rob: "Sensor rob",
  reports: "Laporan warga terverifikasi",
  robAreas: "Radius area rob",
  subsidence: "Radius rawan subsidence",
};

const STATUSES: Status[] = ["ok", "danger", "offline"];
const SHAPES: LayerKey[] = ["wells", "rob", "reports"];
const AREAS: LayerKey[] = ["robAreas", "subsidence"];

/** Shadow-first legend card; displays all legend items by default (unchecked layers dim subtly). */
export function MapLegend({ layers, className }: { layers: Partial<Record<LayerKey, boolean>>; className?: string }) {
  const [open, setOpen] = useState(true);
  const on = (k: LayerKey) => layers[k] !== false;

  return (
    <div className={cn("w-56 rounded-2xl bg-white/95 p-3.5 text-caption text-n-700 shadow-pop backdrop-blur-md", className)}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between text-small font-semibold text-n-900">
        Legenda
        <ChevronDown size={15} className={cn("text-n-500 transition-transform duration-150", !open && "-rotate-90")} aria-hidden />
      </button>
      {open && (
        <div className="mt-2.5 space-y-2.5 border-t border-n-100 pt-2.5">
          <ul className="space-y-1.5">
            {STATUSES.map((s) => (
              <li key={s} className="flex items-center gap-2">
                <StatusSymbol status={s} /> {STATUS_LABEL[s]}
              </li>
            ))}
          </ul>
          <ul className="space-y-1.5">
            {SHAPES.map((k) => (
              <li key={k} className={cn("flex items-center gap-2 transition-opacity", !on(k) && "opacity-45")}>
                <LayerSymbol layer={k} /> {SHAPE_LABEL[k]}
              </li>
            ))}
          </ul>
          <ul className="space-y-1.5">
            {AREAS.map((k) => (
              <li key={k} className={cn("flex items-center gap-2 transition-opacity", !on(k) && "opacity-45")}>
                <LayerSymbol layer={k} /> {SHAPE_LABEL[k]}
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-n-400">Data ilustrasi</p>
        </div>
      )}
    </div>
  );
}
