// Formatting helpers (design.md §0). All times are WIB (UTC+7, no DST).

export const TZ = "Asia/Jakarta";
export const WIB_OFFSET_MS = 7 * 3600_000;

const nf = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

/** 1240.5 -> "1.240,5" */
export function fmtNum(n: number, decimals: 1 | 2 = 1): string {
  return (decimals === 2 ? nf2 : nf).format(n);
}

/** fmtUnit(12.4, "m³/jam") -> "12,4 m³/jam" */
export function fmtUnit(n: number, unit: string, decimals: 1 | 2 = 1): string {
  return `${fmtNum(n, decimals)} ${unit}`;
}

function parts(t: number) {
  const d = new Date(t + WIB_OFFSET_MS);
  return {
    y: d.getUTCFullYear(),
    m: d.getUTCMonth(),
    d: d.getUTCDate(),
    hh: String(d.getUTCHours()).padStart(2, "0"),
    mm: String(d.getUTCMinutes()).padStart(2, "0"),
  };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

/** "14.32" */
export function fmtClock(t: number): string {
  const p = parts(t);
  return `${p.hh}.${p.mm}`;
}

/** Table format: "01/12/2026 14.32" */
export function fmtDateTime(t: number): string {
  const p = parts(t);
  return `${String(p.d).padStart(2, "0")}/${String(p.m + 1).padStart(2, "0")}/${p.y} ${p.hh}.${p.mm}`;
}

/** Text format: "1 Des 2026, 14.32 WIB" */
export function fmtDateTimeText(t: number): string {
  const p = parts(t);
  return `${p.d} ${MONTHS[p.m]} ${p.y}, ${p.hh}.${p.mm} WIB`;
}

/** Axis formats (design.md §5.5). */
export function fmtAxis(t: number, range: "24h" | "7d" | "30d"): string {
  const p = parts(t);
  if (range === "24h") return `${p.hh}.${p.mm}`;
  if (range === "7d") return `${DAYS[new Date(t + WIB_OFFSET_MS).getUTCDay()]} ${String(p.d).padStart(2, "0")}`;
  return `${String(p.d).padStart(2, "0")}/${String(p.m + 1).padStart(2, "0")}`;
}

/** "3 menit lalu" for < 60 min, otherwise clock time. */
export function fmtRelative(t: number, now: number): string {
  const min = Math.floor((now - t) / 60_000);
  if (min < 1) return "baru saja";
  if (min < 60) return `${min} menit lalu`;
  return `${fmtClock(t)} WIB`;
}

/** WIB calendar date key "yyyy-MM-dd". */
export function dateKey(t: number): string {
  const p = parts(t);
  return `${p.y}-${String(p.m + 1).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

/** Epoch ms of WIB midnight for the day containing t. */
export function startOfDayWib(t: number): number {
  return Math.floor((t + WIB_OFFSET_MS) / 86_400_000) * 86_400_000 - WIB_OFFSET_MS;
}

/** "yymmdd" for report IDs. */
export function yymmdd(t: number): string {
  const p = parts(t);
  return `${String(p.y).slice(2)}${String(p.m + 1).padStart(2, "0")}${String(p.d).padStart(2, "0")}`;
}
