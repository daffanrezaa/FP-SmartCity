"use client";
// Shared export page body (KF-08): /ekspor (all data) and /operator/ekspor (own wells only).
import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Banner, Button, DataTable, Field, Input, Panel, Segmented, Select } from "@/components/ui";
import { DISTRICT_LIST, KAWASAN_DISTRICT, KAWASAN_LIST, WELLS, companyName } from "@/lib/data/points";
import { ROLE_LABEL } from "@/lib/data/users";
import {
  type Cell,
  EXPORT_KIND_LABEL,
  type ExportKind,
  buildExport,
  cellText,
  downloadBlob,
  exportFileName,
  toCsv,
  toPdf,
} from "@/lib/export";
import { dateKey, startOfDayWib } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import type { District, Kawasan } from "@/lib/types";
import { useDemoStore } from "@/store/demo-store";
import { useSessionStore } from "@/store/session-store";
import { toast } from "@/store/ui-store";

const DAY = 86_400_000;
type Period = "24h" | "7d" | "30d" | "custom";
const PERIODS: { key: Period; label: string }[] = [
  { key: "24h", label: "24 jam" },
  { key: "7d", label: "7 hari" },
  { key: "30d", label: "30 hari" },
  { key: "custom", label: "Rentang khusus" },
];

/** "yyyy-MM-dd" (WIB) → epoch of WIB midnight. */
function parseDay(v: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) - 7 * 3600_000 : null;
}

const fmtDay = (t: number) => dateKey(t).split("-").reverse().join("/");

export function ExportView({ operatorCompanyId }: { operatorCompanyId?: string }) {
  const now = useNow(60_000);
  const isOperator = operatorCompanyId !== undefined;
  const ownWells = useMemo(() => WELLS.filter((w) => w.companyId === operatorCompanyId), [operatorCompanyId]);

  const [kind, setKind] = useState<ExportKind>("wells");
  const [district, setDistrict] = useState<District | "">("");
  const [kawasan, setKawasan] = useState<Kawasan | "">("");
  const [wellId, setWellId] = useState("");
  const [period, setPeriod] = useState<Period>("7d");
  const [fromStr, setFromStr] = useState(() => dateKey(Date.now() - 6 * DAY));
  const [toStr, setToStr] = useState(() => dateKey(Date.now()));
  const [format, setFormat] = useState<"csv" | "pdf">("csv");
  const [busy, setBusy] = useState(false);

  const manualEntries = useDemoStore((s) => s.manualEntries);
  const alarms = useDemoStore((s) => s.alarms);
  const reports = useDemoStore((s) => s.reports);
  const settings = useDemoStore((s) => s.settings);
  const session = useSessionStore((s) => s.session);

  // Resolve period → [from, to] and validate custom range.
  const range = useMemo((): { from: number; to: number; error?: string } => {
    if (period !== "custom") {
      const span = period === "24h" ? DAY : period === "7d" ? 7 * DAY : 30 * DAY;
      return { from: now - span, to: now };
    }
    const f = parseDay(fromStr);
    const t = parseDay(toStr);
    if (f === null || t === null) return { from: 0, to: 0, error: "Wajib diisi." };
    if (t < f) return { from: f, to: t, error: "Tanggal akhir harus setelah tanggal awal." };
    if (f > startOfDayWib(now)) return { from: f, to: t, error: "Tanggal tidak boleh melewati hari ini." };
    if (t - f > 89 * DAY) return { from: f, to: t, error: "Rentang maksimal 90 hari." };
    return { from: f, to: Math.min(t + DAY - 1, now) };
  }, [period, fromStr, toStr, now]);

  const effectiveKind: ExportKind = isOperator ? "wells" : kind;

  const table = useMemo(() => {
    if (range.error) return null;
    const s = { ...useDemoStore.getState(), manualEntries, alarms, reports, settings };
    return buildExport(
      s,
      {
        kind: effectiveKind,
        district: isOperator ? "" : district,
        kawasan: isOperator ? "" : kawasan,
        wellIds: isOperator ? (wellId ? [wellId] : ownWells.map((w) => w.id)) : undefined,
        from: range.from,
        to: range.to,
      },
      now,
    );
  },[range, effectiveKind, district, kawasan, wellId, isOperator, ownWells, now, manualEntries, alarms, reports, settings]);

  const rowCount = table?.rows.length ?? 0;
  const kawasanOptions = district ? KAWASAN_LIST.filter((k) => KAWASAN_DISTRICT[k] === district) : KAWASAN_LIST;

  const filterLine = isOperator
    ? `Perusahaan: ${companyName(operatorCompanyId)}, Sumur: ${wellId || "semua sumur milik perusahaan"}, Periode: ${fmtDay(range.from)} s.d. ${fmtDay(range.to)}`
    : `Wilayah: ${district || "semua kecamatan"}, Kawasan: ${kawasan || "semua kawasan"}, Periode: ${fmtDay(range.from)} s.d. ${fmtDay(range.to)}`;

  const exporter = session
    ? `${session.userName} (${ROLE_LABEL[session.role]}${session.companyId ? `, ${companyName(session.companyId)}` : ""})`
    : undefined;

  async function download() {
    if (!table || rowCount === 0) return;
    const name = exportFileName(effectiveKind, range.from, range.to, format);
    setBusy(true);
    try {
      const blob =
        format === "csv"
          ? new Blob([toCsv(table)], { type: "text/csv;charset=utf-8" })
          : await toPdf(table, EXPORT_KIND_LABEL[effectiveKind], filterLine, Date.now(), exporter);
      downloadBlob(blob, name);
      toast({ tone: "success", title: "Berkas diunduh", description: name });
    } catch {
      toast({ tone: "danger", title: "Berkas gagal dibuat", description: "Coba lagi atau pilih rentang yang lebih pendek." });
    } finally {
      setBusy(false);
    }
  }

  const preview = (table?.rows ?? []).slice(0, 10).map((cells, i) => ({ i, cells }));

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <Panel title="Filter" className="lg:col-span-4 self-start">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void download();
          }}
        >
          {isOperator ? (
            <>
              <Field label="Jenis data">{({ id }) => <Input id={id} value={EXPORT_KIND_LABEL.wells} disabled readOnly />}</Field>
              <Field label="Sumur">
                {({ id }) => (
                  <Select id={id} value={wellId} onChange={(e) => setWellId(e.target.value)}>
                    <option value="">Semua sumur milik {companyName(operatorCompanyId)}</option>
                    {ownWells.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.id} ({w.kawasan})
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </>
          ) : (
            <>
              <Field label="Jenis data" required>
                {({ id }) => (
                  <Select id={id} value={kind} onChange={(e) => setKind(e.target.value as ExportKind)} aria-required>
                    {(Object.keys(EXPORT_KIND_LABEL) as ExportKind[]).map((k) => (
                      <option key={k} value={k}>
                        {EXPORT_KIND_LABEL[k]}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Wilayah">
                {({ id }) => (
                  <Select
                    id={id}
                    value={district}
                    onChange={(e) => {
                      const d = e.target.value as District | "";
                      setDistrict(d);
                      if (kawasan && d && KAWASAN_DISTRICT[kawasan] !== d) setKawasan("");
                    }}
                  >
                    <option value="">Semua kecamatan</option>
                    {DISTRICT_LIST.map((d) => (
                      <option key={d} value={d}>
                        Kec. {d}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Kawasan">
                {({ id }) => (
                  <Select id={id} value={kawasan} onChange={(e) => setKawasan(e.target.value as Kawasan | "")}>
                    <option value="">Semua kawasan</option>
                    {kawasanOptions.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </>
          )}

          <div>
            <p className="mb-1.5 text-small font-medium text-n-700">Periode</p>
            <div className="overflow-x-auto [&_button]:whitespace-nowrap">
              <Segmented items={PERIODS} value={period} onChange={setPeriod} label="Periode" />
            </div>
          </div>
          {period === "custom" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Dari" required>
                {({ id }) => <Input id={id} type="date" value={fromStr} max={dateKey(now)} onChange={(e) => setFromStr(e.target.value)} aria-required />}
              </Field>
              <Field label="Sampai" required error={range.error}>
                {({ id, describedBy, invalid }) => (
                  <Input
                    id={id}
                    type="date"
                    value={toStr}
                    max={dateKey(now)}
                    onChange={(e) => setToStr(e.target.value)}
                    invalid={invalid}
                    aria-describedby={describedBy}
                    aria-required
                  />
                )}
              </Field>
            </div>
          )}

          <div>
            <p className="mb-1.5 text-small font-medium text-n-700">Format</p>
            <Segmented
              items={[
                { key: "csv", label: "CSV" },
                { key: "pdf", label: "PDF" },
              ]}
              value={format}
              onChange={setFormat}
              label="Format berkas"
            />
          </div>

          <Button type="submit" icon={<Download size={16} />} disabled={rowCount === 0} loading={busy} loadingLabel="Menyiapkan…" className="w-full">
            Unduh {format.toUpperCase()}
          </Button>
          {rowCount === 0 && !range.error && <p className="text-caption text-n-500">Tidak ada data untuk filter ini.</p>}
        </form>
      </Panel>

      <Panel
        title="Pratinjau"
        flush
        className="lg:col-span-8 min-w-0"
        actions={<span className="text-small text-n-500 tabular-nums">{range.error ? "-" : `${rowCount.toLocaleString("id-ID")} baris akan diekspor`}</span>}
      >
        {range.error ? (
          <div className="p-4">
            <Banner tone="error">{range.error}</Banner>
          </div>
        ) : (
          <DataTable
            caption={`Pratinjau ekspor ${EXPORT_KIND_LABEL[effectiveKind]}, 10 baris pertama`}
            columns={(table?.columns ?? []).map((c, ci) => ({
              key: String(ci),
              header: c.header,
              numeric: c.numeric,
              className: c.header === "Deskripsi" || c.header === "Catatan petugas" ? "max-w-[280px] truncate" : undefined,
              render: (r: { cells: Cell[] }) => cellText(r.cells[ci]),
            }))}
            rows={preview}
            rowKey={(r) => String(r.i)}
            empty={{ title: "Tidak ada data untuk filter ini", description: "Ubah wilayah atau periode." }}
          />
        )}
        {rowCount > 10 && <p className="border-t border-n-100 px-5 py-2.5 text-caption text-n-500">Menampilkan 10 baris pertama.</p>}
      </Panel>
    </div>
  );
}
