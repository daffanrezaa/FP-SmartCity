// Export (KF-08): build rows from the demo store, then write CSV or PDF (jsPDF) in the browser.
import { KAWASAN_DISTRICT, ROB_SENSORS, WELLS, companyName, getPoint } from "@/lib/data/points";
import { dateKey, fmtClock, fmtDateTime, fmtDateTimeText, fmtNum, startOfDayWib } from "@/lib/format";
import type { DemoData } from "@/store/demo-store";
import { robLevelBetween, wellDayVolume } from "@/store/selectors";
import type { District, Kawasan, MonitoringPoint } from "@/lib/types";

const HOUR = 3600_000;
const DAY = 24 * HOUR;

export type ExportKind = "wells" | "rob" | "alarms" | "reports";

export const EXPORT_KIND_LABEL: Record<ExportKind, string> = {
  wells: "Pengambilan air tanah",
  rob: "Level rob",
  alarms: "Alarm",
  reports: "Laporan warga",
};

const SLUG: Record<ExportKind, string> = { wells: "pengambilan-air", rob: "level-rob", alarms: "alarm", reports: "laporan-warga" };

/** Cell: text, number (formatted per output), a time, or a WIB day. */
export type Cell = string | number | { time: number } | { day: number };

export interface Column {
  header: string;
  numeric?: boolean;
  /** Relative width in the PDF. */
  w: number;
}

export interface ExportTable {
  columns: Column[];
  rows: Cell[][];
}

export interface ExportFilter {
  kind: ExportKind;
  district?: District | "";
  kawasan?: Kawasan | "";
  /** Operator: restrict to these wells. */
  wellIds?: string[];
  from: number;
  to: number;
}

const ALARM_TYPE = { threshold: "Melewati ambang", offline: "Sensor tidak aktif" } as const;
const ALARM_STATUS = { active: "Aktif", acknowledged: "Diakui", resolved: "Selesai" } as const;
const REPORT_STATUS = { pending: "Belum diverifikasi", verified: "Terverifikasi", rejected: "Ditolak" } as const;

function inRegion(p: { district: District; kawasan?: Kawasan }, f: ExportFilter) {
  if (f.district && p.district !== f.district) return false;
  if (f.kawasan && p.kawasan !== f.kawasan) return false;
  return true;
}

function pointAllowed(p: MonitoringPoint, f: ExportFilter) {
  if (f.wellIds && !f.wellIds.includes(p.id)) return false;
  return inRegion(p, f);
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export function buildExport(s: DemoData, f: ExportFilter, now: number): ExportTable {
  const to = Math.min(f.to, now);
  if (f.kind === "wells") {
    const wells = WELLS.filter((w) => pointAllowed(w, f));
    const ids = new Set(wells.map((w) => w.id));
    const days: number[] = [];
    for (let d = startOfDayWib(f.from); d <= startOfDayWib(to); d += DAY) days.push(d);
    const dayKeys = new Set(days.map(dateKey));
    const rows: { sort: number; cells: Cell[] }[] = [];
    for (const w of wells.filter((x) => x.hasSensor)) {
      for (const d of days) {
        const today = d === startOfDayWib(now);
        rows.push({
          sort: d + DAY - 1,
          cells: [{ day: d }, today ? fmtClock(now) : "24.00", w.id, companyName(w.companyId), w.kawasan, r1(wellDayVolume(s, w, d, now)), s.settings.thresholds[w.id] ?? "", "Sensor"],
        });
      }
    }
    for (const e of s.manualEntries) {
      if (!ids.has(e.wellId) || !dayKeys.has(e.date)) continue;
      const w = getPoint(e.wellId)!;
      const day = days.find((d) => dateKey(d) === e.date)!;
      rows.push({
        sort: e.createdAt,
        cells: [{ day }, e.time, e.wellId, companyName(w.kind === "well" ? w.companyId : undefined), w.kawasan, e.volume, s.settings.thresholds[e.wellId] ?? "", "Manual"],
      });
    }
    rows.sort((a, b) => b.sort - a.sort || String(a.cells[2]).localeCompare(String(b.cells[2])));
    return {
      columns: [
        { header: "Tanggal", w: 1.1 },
        { header: "Jam baca", w: 0.8 },
        { header: "Sumur", w: 0.9 },
        { header: "Perusahaan", w: 1.3 },
        { header: "Kawasan", w: 1.3 },
        { header: "Volume (m³)", numeric: true, w: 1 },
        { header: "Kuota (m³/hari)", numeric: true, w: 1.1 },
        { header: "Sumber", w: 0.8 },
      ],
      rows: rows.map((r) => r.cells),
    };
  }

  if (f.kind === "rob") {
    const step = to - f.from <= DAY ? 15 * 60_000 : HOUR;
    const rows: Cell[][] = [];
    for (const r of ROB_SENSORS.filter((x) => pointAllowed(x, f))) {
      for (const p of robLevelBetween(s, r.id, f.from, to, step)) {
        if (p.value === null) continue;
        rows.push([{ time: p.t }, r.id, r.kawasan, r.district, r1(p.value), s.settings.thresholds[r.id] ?? ""]);
      }
    }
    rows.sort((a, b) => (b[0] as { time: number }).time - (a[0] as { time: number }).time || String(a[1]).localeCompare(String(b[1])));
    return {
      columns: [
        { header: "Waktu (WIB)", w: 1.3 },
        { header: "Sensor", w: 0.9 },
        { header: "Kawasan", w: 1.3 },
        { header: "Kecamatan", w: 1.2 },
        { header: "Level (cm)", numeric: true, w: 0.9 },
        { header: "Ambang (cm)", numeric: true, w: 0.9 },
      ],
      rows,
    };
  }

  if (f.kind === "alarms") {
    const rows = s.alarms
      .filter((a) => a.startedAt >= f.from && a.startedAt <= to)
      .filter((a) => {
        const p = getPoint(a.pointId);
        return p ? pointAllowed(p, f) : false;
      })
      .sort((a, b) => b.startedAt - a.startedAt)
      .map((a): Cell[] => {
        const p = getPoint(a.pointId)!;
        const unit = p.kind === "well" ? "m³" : "cm";
        return [
          a.id,
          { time: a.startedAt },
          a.pointId,
          p.kawasan,
          ALARM_TYPE[a.type],
          a.value !== undefined ? `${fmtNum(a.value)} ${unit}` : "",
          a.threshold !== undefined ? `${fmtNum(a.threshold)} ${unit}` : "",
          ALARM_STATUS[a.status],
          a.resolvedAt ? { time: a.resolvedAt } : "",
        ];
      });
    return {
      columns: [
        { header: "ID alarm", w: 0.9 },
        { header: "Mulai (WIB)", w: 1.2 },
        { header: "Titik", w: 0.8 },
        { header: "Kawasan", w: 1.1 },
        { header: "Jenis", w: 1.2 },
        { header: "Nilai", w: 0.9 },
        { header: "Ambang", w: 0.9 },
        { header: "Status", w: 0.8 },
        { header: "Selesai (WIB)", w: 1.2 },
      ],
      rows,
    };
  }

  const rows = s.reports
    .filter((r) => r.submittedAt >= f.from && r.submittedAt <= to)
    .filter((r) => {
      if (!f.district && !f.kawasan) return true;
      return r.kawasan ? inRegion({ kawasan: r.kawasan, district: KAWASAN_DISTRICT[r.kawasan] }, f) : false;
    })
    .sort((a, b) => b.submittedAt - a.submittedAt)
    .map((r): Cell[] => [
      r.id,
      { time: r.submittedAt },
      { time: r.occurredAt },
      r.kawasan ?? "-",
      r.lat.toFixed(5),
      r.lon.toFixed(5),
      REPORT_STATUS[r.status],
      r.description,
      r.note ?? "",
    ]);
  return {
    columns: [
      { header: "ID laporan", w: 1.1 },
      { header: "Dikirim (WIB)", w: 1.1 },
      { header: "Kejadian (WIB)", w: 1.1 },
      { header: "Kawasan", w: 1 },
      { header: "Lintang", w: 0.8 },
      { header: "Bujur", w: 0.8 },
      { header: "Status", w: 1 },
      { header: "Deskripsi", w: 2.6 },
      { header: "Catatan petugas", w: 1.8 },
    ],
    rows,
  };
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/** Display text (table preview, PDF): id-ID numbers, dd/MM/yyyy HH.mm. */
export function cellText(c: Cell): string {
  if (typeof c === "number") return fmtNum(c);
  if (typeof c === "string") return c;
  if ("time" in c) return fmtDateTime(c.time);
  const [y, m, d] = dateKey(c.day).split("-");
  return `${d}/${m}/${y}`;
}

/** Machine-friendly CSV text: dot decimals, ISO-like WIB times. */
function cellCsv(c: Cell): string {
  if (typeof c === "number") return String(c);
  if (typeof c === "string") return c;
  if ("time" in c) {
    const d = new Date(c.time + 7 * HOUR);
    return `${dateKey(c.time)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  }
  return dateKey(c.day);
}

const csvEscape = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function toCsv(t: ExportTable): string {
  const lines = [t.columns.map((c) => csvEscape(c.header)), ...t.rows.map((r) => r.map((c) => csvEscape(cellCsv(c))))];
  return "﻿" + lines.map((l) => l.join(",")).join("\r\n") + "\r\n";
}

export function exportFileName(kind: ExportKind, from: number, to: number, ext: "csv" | "pdf") {
  const k = (t: number) => dateKey(t).replace(/-/g, "");
  return `pantau-pesisir_${SLUG[kind]}_${k(from)}-${k(to)}.${ext}`;
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

interface LogoAsset {
  dataUrl: string;
  ratio: number;
}

let cachedLogo: Promise<LogoAsset | null> | null = null;

function loadLogoAsset(): Promise<LogoAsset | null> {
  if (cachedLogo) return cachedLogo;
  cachedLogo = (async () => {
    try {
      const res = await fetch("/images/logo-pantau-pesisir-a.png");
      if (!res.ok) return null;
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
      const ratio = await new Promise<number>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1);
        img.onerror = () => resolve(1);
        img.src = dataUrl;
      });
      return { dataUrl, ratio };
    } catch {
      return null;
    }
  })();
  return cachedLogo;
}

/** Branded coastal PDF report (jsPDF loaded on demand). */
export async function toPdf(
  t: ExportTable,
  title: string,
  filterLine: string,
  now: number,
  exporter?: string,
): Promise<Blob> {
  const [{ jsPDF }, logo] = await Promise.all([import("jspdf"), loadLogoAsset()]);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 14;
  const tableW = W - 2 * M;
  const totalW = t.columns.reduce((s, c) => s + c.w, 0);
  const widths = t.columns.map((c) => (c.w / totalW) * tableW);
  const lineH = 3.8;
  const footerY = H - 8;

  // Header brand block: transparent logo + system name left, report title right.
  const logoH = 11.5;
  let brandX = M;
  if (logo) {
    const logoW = logoH * logo.ratio;
    doc.addImage(logo.dataUrl, "PNG", M, M - 0.5, logoW, logoH);
    brandX = M + logoW + 3.5;
  }

  doc.setTextColor(12, 30, 51);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("Pantau Pesisir", brandX, M + 4.5);
  doc.setTextColor(72, 101, 129);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Sistem Pemantauan Air Tanah dan Banjir Rob Pesisir Kota Semarang", brandX, M + 9.5);

  doc.setTextColor(2, 132, 199);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text(`Laporan ${title}`, W - M, M + 4.5, { align: "right" });
  doc.setTextColor(98, 125, 152);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(`Dicetak ${fmtDateTimeText(now)}`, W - M, M + 9.5, { align: "right" });

  // Double coastal divider line separating kop header from report body.
  const ruleY = M + 13.5;
  doc.setDrawColor(2, 132, 199);
  doc.setLineWidth(0.75);
  doc.line(M, ruleY, W - M, ruleY);
  doc.setDrawColor(203, 216, 230);
  doc.setLineWidth(0.25);
  doc.line(M, ruleY + 1.3, W - M, ruleY + 1.3);

  // Clean metadata bar with filter, exporter name, and row count.
  const metaY = ruleY + 4.5;
  const metaLines = doc.splitTextToSize(filterLine, tableW - 76) as string[];
  const metaH = Math.max(12, metaLines.length * 4 + (exporter ? 7 : 3));
  doc.setFillColor(244, 249, 253);
  doc.setDrawColor(220, 232, 242);
  doc.setLineWidth(0.2);
  doc.roundedRect(M, metaY, tableW, metaH, 2, 2, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(51, 78, 104);
  doc.text("Filter:", M + 3.5, metaY + 4.8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(12, 30, 51);
  metaLines.forEach((ln, idx) => {
    doc.text(ln, M + 15.5, metaY + 4.8 + idx * 3.8);
  });

  if (exporter) {
    const expY = metaY + 4.8 + metaLines.length * 3.8 + 0.8;
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 78, 104);
    doc.text("Diekspor oleh:", M + 3.5, expY);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(12, 30, 51);
    doc.text(exporter, M + 26, expY);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(12, 30, 51);
  doc.text(`${t.rows.length.toLocaleString("id-ID")} baris data`, W - M - 3.5, metaY + 5, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(98, 125, 152);
  doc.text("Format dokumen A4 lanskap", W - M - 3.5, metaY + 9.2, { align: "right" });

  let y = metaY + metaH + 5;
  let rowIndex = 0;

  const drawContinuationHeader = () => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(12, 30, 51);
    doc.text("Pantau Pesisir", M, M + 2.5);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(98, 125, 152);
    doc.text(`Laporan ${title}`, W - M, M + 2.5, { align: "right" });
    doc.setDrawColor(2, 132, 199);
    doc.setLineWidth(0.5);
    doc.line(M, M + 4.8, W - M, M + 4.8);
    y = M + 8;
  };

  const drawRow = (cells: string[], header: boolean) => {
    doc.setFont("helvetica", header ? "bold" : "normal");
    doc.setFontSize(header ? 8.2 : 8);
    const wrapped = cells.map((c, i) => doc.splitTextToSize(c, widths[i] - 3) as string[]);
    const h = Math.max(...wrapped.map((l) => l.length)) * lineH + (header ? 3.2 : 2.6);
    if (y + h > footerY - 6) {
      doc.addPage();
      drawContinuationHeader();
      if (!header) drawRow(t.columns.map((c) => c.header), true);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
    }

    if (header) {
      doc.setFillColor(2, 132, 199);
      doc.rect(M, y, tableW, h, "F");
      doc.setTextColor(255, 255, 255);
    } else {
      if (rowIndex % 2 === 1) {
        doc.setFillColor(246, 250, 254);
        doc.rect(M, y, tableW, h, "F");
      }
      doc.setTextColor(15, 34, 56);
    }

    let x = M;
    wrapped.forEach((lines, i) => {
      const numeric = t.columns[i].numeric;
      lines.forEach((ln, j) => {
        const ty = y + (header ? 1.6 : 1.3) + lineH * (j + 0.78);
        if (numeric) doc.text(ln, x + widths[i] - 1.5, ty, { align: "right" });
        else doc.text(ln, x + 1.5, ty);
      });
      x += widths[i];
    });

    if (!header) {
      doc.setDrawColor(224, 234, 243);
      doc.setLineWidth(0.2);
      doc.line(M, y + h, W - M, y + h);
      rowIndex += 1;
    }
    y += h;
  };

  drawRow(t.columns.map((c) => c.header), true);
  for (const r of t.rows) drawRow(r.map(cellText), false);

  // Subtle bottom closing rule under the table.
  doc.setDrawColor(186, 204, 222);
  doc.setLineWidth(0.35);
  doc.line(M, y, W - M, y);

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(220, 232, 242);
    doc.setLineWidth(0.25);
    doc.line(M, footerY - 4, W - M, footerY - 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(98, 125, 152);
    doc.text("Data simulasi prototipe Pantau Pesisir. Koordinat dan area pada peta merupakan data ilustrasi.", M, footerY);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(51, 78, 104);
    doc.text(`Halaman ${p} dari ${pages}`, W - M, footerY, { align: "right" });
  }
  return doc.output("blob");
}
