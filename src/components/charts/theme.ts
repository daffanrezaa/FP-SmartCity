// Chart colors as hex (Recharts writes SVG attributes) — bright ocean-blue & sun-yellow daylight palette.
export const C = {
  teal500: "#0284C7", // --primary: bright ocean blue
  navy700: "#0EA5E9", // --info: sky sea blue
  slate: "#64748B", // harbor slate
  danger600: "#DC2626",
  danger700: "#B91C1C", // threshold line + label
  n200: "#D8E4F0", // grid (--border)
  n300: "#BACDE0", // axis line (--border-strong)
  n500: "#4A607A", // --text-muted
  faint: "#6C829B", // --text-faint: axis ticks
  off50: "#EFF5FB", // outage band / cursor
  subs: "#F59E0B", // warm sun yellow/amber
  ok: "#10B981",
  offline: "#64748B",
  bg: "#F3F8FC",
  surface: "#FFFFFF",
} as const;

export const AXIS_TICK = { fontSize: 11, fill: C.faint } as const;
/** Subtle dashed horizontal grid. */
export const GRID = { vertical: false, stroke: C.n200, strokeDasharray: "2 4" } as const;
