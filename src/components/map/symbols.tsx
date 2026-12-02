import { cn } from "@/lib/cn";
import type { Status } from "@/lib/types";
import type { LayerKey } from "./MapView";

const WELL_OUTER =
  "M18 5.4L28.4 13.2Q29.2 13.9 28.2 14.5L26.2 14.5L26.2 19.6L27.2 19.6Q28.2 19.6 28.2 20.8L27.6 27.6Q27.3 30.8 24 30.8L12 30.8Q8.7 30.8 8.4 27.6L7.8 20.8Q7.8 19.6 8.8 19.6L9.8 19.6L9.8 14.5L7.8 14.5Q6.8 13.9 7.6 13.2Z";

const ROB_OUTER =
  "M6.8 24.4C6.8 14.8 13.6 7.8 21.4 7.8C25.3 7.8 28.2 10 28.8 12.9C27 12.1 24.4 12.5 23.1 14.5C21.8 16.5 23.1 19.1 25.8 19.5C27.2 19.7 28.4 19.4 29.2 18.9C29.2 25.2 24.6 29.2 18 29.2C11.6 29.2 6.8 27.4 6.8 24.4Z";
const ROB_INNER =
  "M11.3 24.5C11.3 18.9 15.2 13.8 20.5 12.8C18.2 15.3 17.8 19 20.1 21.5C21.8 23.3 24.1 23.6 25.8 23.1C24.7 25.4 21.6 26.6 17.8 26.6C14 26.6 11.3 25.7 11.3 24.5Z";

const PIN_OUTER =
  "M18 5.4C12.4 5.4 8 9.8 8 15.4C8 22.5 18 30.8 18 30.8C18 30.8 28 22.5 28 15.4C28 9.8 23.6 5.4 18 5.4Z";

/** 20px legend symbols mirroring the exact die-cut sticker markers on the map. */
export function LayerSymbol({ layer, className }: { layer: LayerKey; className?: string }) {
  const common = cn("shrink-0 drop-shadow-[0_1px_2px_rgba(12,30,51,0.18)]", className);
  switch (layer) {
    case "wells":
      return (
        <svg width="20" height="20" viewBox="0 0 36 36" className={common} aria-hidden>
          <path d={WELL_OUTER} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="5.4" strokeLinejoin="round" strokeLinecap="round" />
          <rect x="10.4" y="13.8" width="15.2" height="6.2" fill="#FFFFFF" />
          <rect x="10.4" y="13.8" width="2.8" height="6.2" fill="#9E6334" />
          <rect x="22.8" y="13.8" width="2.8" height="6.2" fill="#9E6334" />
          <rect x="12.6" y="15.2" width="10.8" height="1.5" rx="0.7" fill="#7A4722" opacity="0.75" />
          <ellipse cx="18" cy="19.6" rx="5.2" ry="1.6" fill="#38BDF8" />
          <path d="M8.4 20.6Q8.4 19.6 9.4 19.6L26.6 19.6Q27.6 19.6 27.6 20.6L27 27.5Q26.7 30.6 23.8 30.6L12.2 30.6Q9.3 30.6 9 27.5Z" fill="#A66A38" />
          <rect x="8.1" y="19.4" width="19.8" height="3.2" rx="1.4" fill="#CFA070" />
          <path d="M18 5.4L28.4 13.2Q29 13.8 28.1 14.3L7.9 14.3Q7 13.8 7.6 13.2Z" fill="#7A4722" />
        </svg>
      );
    case "rob":
      return (
        <svg width="20" height="20" viewBox="0 0 36 36" className={common} aria-hidden>
          <path d={ROB_OUTER} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="5.4" strokeLinejoin="round" strokeLinecap="round" />
          <path d={ROB_OUTER} fill="#0284C7" />
          <path d={ROB_INNER} fill="#56C2F6" />
        </svg>
      );
    case "reports":
      return (
        <svg width="20" height="20" viewBox="0 0 36 36" className={common} aria-hidden>
          <path d={PIN_OUTER} fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="5.4" strokeLinejoin="round" strokeLinecap="round" />
          <path d={PIN_OUTER} fill="#F5B82E" />
          <circle cx="18" cy="15.2" r="4.2" fill="#FFFFFF" />
        </svg>
      );
    case "robAreas":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" className={cn("shrink-0", className)} aria-hidden>
          <circle cx="12" cy="12" r="8.5" fill="rgba(56, 189, 248, 0.28)" stroke="#0284C7" strokeWidth="1.6" />
        </svg>
      );
    case "subsidence":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" className={cn("shrink-0", className)} aria-hidden>
          <circle cx="12" cy="12" r="8.5" fill="rgba(245, 184, 46, 0.22)" stroke="#F5B82E" strokeWidth="1.6" strokeDasharray="3.5 2.5" />
          <path d="M7.5 16.5 16.5 7.5M11.5 18 18 11.5" stroke="rgba(217, 119, 6, 0.55)" strokeWidth="1.1" />
        </svg>
      );
  }
}

/** Calm matte status indicator for map legends. */
export function StatusSymbol({ status }: { status: Status }) {
  const fill = status === "ok" ? "#55AC68" : status === "danger" ? "#E26A5C" : "#8A9BAE";
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden className="shrink-0 drop-shadow-[0_1px_1.5px_rgba(12,30,51,0.16)]">
      <circle cx="7" cy="7" r="5" fill={fill} stroke="#FFFFFF" strokeWidth="1.8" />
    </svg>
  );
}
