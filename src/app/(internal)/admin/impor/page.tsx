"use client";
// Admin: import official data (GeoJSON rob / subsidence areas, tide CSV). Validate + preview before applying.
import { useState } from "react";
import { FileUp } from "lucide-react";
import { MapView } from "@/components/map";
import { Banner, Button, DataTable, Field, Input, PageHeader, Panel, Select } from "@/components/ui";
import { dateKey, fmtDateTime, fmtNum } from "@/lib/format";
import { CSV_ERROR, GEOJSON_ERROR, parseAreaGeoJSON, parseTideCsv } from "@/lib/import";
import type { AreaCollection, ImportRecord, TidePoint } from "@/lib/types";
import { useDemoStore } from "@/store/demo-store";
import { toast } from "@/store/ui-store";
import { useNow } from "@/lib/hooks/useNow";

type Kind = ImportRecord["kind"];
const KIND_LABEL: Record<Kind, string> = { "area-subsidence": "Area rawan subsidence", "area-rob": "Area rob", "tide-csv": "Pasang surut (CSV)" };

type Preview = { kind: "area"; fc: AreaCollection } | { kind: "tide"; points: TidePoint[] };
type Errors = Partial<Record<"agency" | "dataDate" | "file", string>>;

export default function ImporPage() {
  const history = useDemoStore((s) => s.imports.history);
  const applyAreaImport = useDemoStore((s) => s.applyAreaImport);
  const applyTideImport = useDemoStore((s) => s.applyTideImport);

  const [kind, setKind] = useState<Kind>("area-subsidence");
  const [agency, setAgency] = useState("");
  const [dataDate, setDataDate] = useState("");
  const [file, setFile] = useState<{ name: string; text: string } | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [inputKey, setInputKey] = useState(0);
  const now = useNow(60_000);

  const isTide = kind === "tide-csv";

  function parse(text: string, k: Kind, ag: string): Preview | string {
    if (k === "tide-csv") {
      const r = parseTideCsv(text);
      return r.ok ? { kind: "tide", points: r.data } : r.error;
    }
    const r = parseAreaGeoJSON(text, k === "area-rob" ? "rob" : "subsidence", ag.trim() || "Instansi resmi");
    return r.ok ? { kind: "area", fc: r.data } : r.error;
  }

  async function onFile(f?: File) {
    setPreview(null);
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) {
      setFile(null);
      setErrors((e) => ({ ...e, file: "Berkas maksimal 5 MB." }));
      return;
    }
    const text = await f.text();
    setFile({ name: f.name, text });
    const res = parse(text, kind, agency);
    if (typeof res === "string") setErrors((e) => ({ ...e, file: res }));
    else {
      setErrors((e) => ({ ...e, file: undefined }));
      setPreview(res);
    }
  }

  function reset() {
    setFile(null);
    setPreview(null);
    setErrors({});
    setInputKey((k) => k + 1);
  }

  function apply() {
    const e: Errors = {};
    if (!agency.trim()) e.agency = "Wajib diisi.";
    if (!dataDate) e.dataDate = "Wajib diisi.";
    else if (dataDate > dateKey(Date.now())) e.dataDate = "Tanggal data tidak boleh melewati hari ini.";
    if (!file) e.file = "Wajib diisi.";
    else if (!preview) e.file = errors.file ?? (isTide ? CSV_ERROR : GEOJSON_ERROR);
    setErrors(e);
    if (Object.keys(e).length || !file) return;
    // Re-parse so the agency name is stored on each area.
    const res = parse(file.text, kind, agency);
    if (typeof res === "string") return setErrors({ file: res });
    const meta = { agency: agency.trim(), dataDate, fileName: file.name };
    if (res.kind === "tide") applyTideImport(res.points, meta);
    else applyAreaImport(kind as "area-rob" | "area-subsidence", res.fc, meta);
    toast({ tone: "success", title: "Data impor diterapkan", description: `${KIND_LABEL[kind]} dari ${meta.agency}.` });
    reset();
  }

  return (
    <>
      <PageHeader title="Impor data resmi" description="GeoJSON area rob dan rawan subsidence, CSV pasang surut" />
      <Banner>Subsidence dan pasang surut tidak diukur sistem ini; datanya diimpor dari instansi resmi.</Banner>
      <div className="mt-4 grid gap-4 xl:grid-cols-12">
        <Panel title="Impor berkas" className="self-start xl:col-span-5">
          <form
            noValidate
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              apply();
            }}
          >
            <Field label="Jenis data" required>
              {({ id }) => (
                <Select
                  id={id}
                  value={kind}
                  onChange={(e) => {
                    setKind(e.target.value as Kind);
                    reset();
                  }}
                >
                  {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
                    <option key={k} value={k}>
                      {KIND_LABEL[k]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Instansi sumber" required error={errors.agency}>
                {({ id, describedBy, invalid }) => (
                  <Input id={id} value={agency} onChange={(e) => setAgency(e.target.value)} invalid={invalid} aria-describedby={describedBy} aria-required />
                )}
              </Field>
              <Field label="Tanggal data" required error={errors.dataDate}>
                {({ id, describedBy, invalid }) => (
                  <Input
                    id={id}
                    type="date"
                    max={dateKey(now)}
                    value={dataDate}
                    onChange={(e) => setDataDate(e.target.value)}
                    invalid={invalid}
                    aria-describedby={describedBy}
                    aria-required
                  />
                )}
              </Field>
            </div>
            <Field
              label="Berkas"
              required
              error={errors.file}
              help={isTide ? "CSV dengan kolom waktu (yyyy-MM-dd HH:mm, WIB) dan level_cm." : "GeoJSON FeatureCollection berisi Polygon atau MultiPolygon (EPSG:4326)."}
            >
              {({ id, describedBy }) => (
                <label
                  htmlFor={id}
                  className="flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed border-n-200 bg-n-50/70 px-4 py-6 text-center text-small text-n-700 transition-colors focus-within:border-primary/50 hover:border-primary/40 hover:bg-teal-50/40"
                >
                  <FileUp size={20} className="text-primary" aria-hidden />
                  {file ? <span className="font-semibold text-n-900">{file.name}</span> : <span>Pilih berkas {isTide ? ".csv" : ".geojson / .json"}</span>}
                  <input
                    key={inputKey}
                    id={id}
                    type="file"
                    accept={isTide ? ".csv,text/csv" : ".geojson,.json,application/geo+json,application/json"}
                    className="sr-only"
                    aria-describedby={describedBy}
                    onChange={(e) => void onFile(e.target.files?.[0])}
                  />
                </label>
              )}
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={reset}>
                Batal
              </Button>
              <Button type="submit" disabled={!preview}>
                Terapkan
              </Button>
            </div>
          </form>
        </Panel>

        <Panel title="Pratinjau" className="min-w-0 xl:col-span-7">
          {!preview ? (
            <p className="text-small text-n-500">Pilih berkas untuk melihat pratinjau sebelum data disimpan.</p>
          ) : preview.kind === "area" ? (
            <div className="space-y-3">
              <p className="text-small text-n-700">
                {preview.fc.features.length} area ({KIND_LABEL[kind]})
              </p>
              <ul className="flex flex-wrap gap-2 text-caption">
                {preview.fc.features.map((f) => (
                  <li key={f.properties.id} className="rounded-full bg-teal-50 px-3 py-1 font-medium text-primary">
                    {f.properties.name}, Kec. {f.properties.district}
                    {f.properties.rateClass ? ` (${f.properties.rateClass})` : ""}
                  </li>
                ))}
              </ul>
              <MapView
                className="h-[260px] overflow-hidden rounded-xl shadow-card"
                robAreas={kind === "area-rob" ? preview.fc : undefined}
                subsidenceAreas={kind === "area-subsidence" ? preview.fc : undefined}
                focusId={preview.fc.features[0]?.properties.id}
                ariaLabel="Pratinjau area impor"
              />
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-small text-n-700 tabular-nums">
                {preview.points.length} baris ({fmtDateTime(preview.points[0].t)} – {fmtDateTime(preview.points[preview.points.length - 1].t)}, level{" "}
                {fmtNum(Math.min(...preview.points.map((p) => p.levelCm)))}–{fmtNum(Math.max(...preview.points.map((p) => p.levelCm)))} cm)
              </p>
              <DataTable<TidePoint & { i: number }>
                caption="Pratinjau pasang surut, 8 baris pertama"
                rows={preview.points.slice(0, 8).map((p, i) => ({ ...p, i }))}
                rowKey={(p) => String(p.i)}
                columns={[
                  { key: "t", header: "Waktu (WIB)", render: (p) => <span className="tabular-nums">{fmtDateTime(p.t)}</span> },
                  { key: "l", header: "Level (cm)", numeric: true, render: (p) => fmtNum(p.levelCm) },
                ]}
              />
            </div>
          )}
        </Panel>

        <Panel title="Riwayat impor" flush className="min-w-0 xl:col-span-12">
          <DataTable<ImportRecord>
            caption="Riwayat impor"
            rows={history}
            rowKey={(h) => h.id}
            empty={{ title: "Belum ada data impor", description: "Impor GeoJSON dari instansi untuk menampilkan area di peta." }}
            columns={[
              { key: "at", header: "Waktu", render: (h) => <span className="tabular-nums">{fmtDateTime(h.at)}</span> },
              { key: "kind", header: "Jenis", render: (h) => KIND_LABEL[h.kind] },
              { key: "agency", header: "Instansi", render: (h) => h.agency },
              { key: "date", header: "Tanggal data", render: (h) => h.dataDate.split("-").reverse().join("/") },
              { key: "count", header: "Jumlah", numeric: true, render: (h) => `${h.count} ${h.kind === "tide-csv" ? "baris" : "area"}` },
              { key: "file", header: "Berkas", render: (h) => h.fileName },
              { key: "st", header: "Status", render: () => "Diterapkan" },
            ]}
          />
        </Panel>
      </div>
    </>
  );
}
