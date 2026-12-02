import { Info } from "lucide-react";

/** "Data ilustrasi" chip — required on every map (spec §1, design.md §5.1). */
export function IllustrativeChip() {
  return (
    <span className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-white/95 px-2.5 text-[11.5px] font-semibold text-n-700 shadow-card">
      <Info size={12} className="text-primary" aria-hidden />
      Data ilustrasi
    </span>
  );
}
