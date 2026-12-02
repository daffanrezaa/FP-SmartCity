"use client";
// KF-01: manual volume input per well (mainly wells without sensor: SMR-11, SMR-12).
// Entries go to the store; manual-only wells use them for today's volume, status, and threshold alarms.
import { useEffect, useState } from "react";
import { Badge, Button, DataTable, Field, Input, PageHeader, Panel, Select, StatusBadge, Textarea } from "@/components/ui";
import { WELLS, companyName, getPoint } from "@/lib/data/points";
import { dateKey, fmtDateTime, fmtNum } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import type { ManualEntry } from "@/lib/types";
import { useDemoStore } from "@/store/demo-store";
import { pointStatus, todayVolume } from "@/store/selectors";
import { useSessionStore } from "@/store/session-store";
import { toast } from "@/store/ui-store";

type Errors = Partial<Record<"wellId" | "date" | "time" | "volume", string>>;

function clockNow() {
  const d = new Date(Date.now() + 7 * 3600_000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

const emptyForm = () => ({ date: dateKey(Date.now()), time: clockNow(), volume: "", note: "" });

function validate(f: { wellId: string; date: string; time: string; volume: string }): Errors {
  const e: Errors = {};
  if (!f.wellId) e.wellId = "Pilih sumur.";
  if (!f.date) e.date = "Wajib diisi.";
  else if (f.date > dateKey(Date.now())) e.date = "Tanggal data tidak boleh melewati hari ini.";
  if (!f.time) e.time = "Wajib diisi.";
  if (f.volume.trim() === "") e.volume = "Wajib diisi.";
  else if (!/^\d+([.,]\d{1,2})?$/.test(f.volume.trim())) e.volume = "Masukkan angka 0 atau lebih (maks. 2 desimal).";
  return e;
}

export default function InputManualPage() {
  const now = useNow();
  const entries = useDemoStore((s) => s.manualEntries);
  const addManualEntry = useDemoStore((s) => s.addManualEntry);
  // Subscribing to these keeps the status card current.
  useDemoStore((s) => s.alarms);
  useDemoStore((s) => s.settings.thresholds);
  const officer = useSessionStore((s) => s.session?.userName ?? "Petugas");

  const [wellId, setWellId] = useState("SMR-11");
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<Errors>({});
  const [highlight, setHighlight] = useState<string | null>(null);

  useEffect(() => {
    if (!highlight) return;
    const t = setTimeout(() => setHighlight(null), 2000);
    return () => clearTimeout(t);
  }, [highlight]);

  const well = getPoint(wellId);
  const s = useDemoStore.getState();
  const quota = s.settings.thresholds[wellId];
  const today = well?.kind === "well" ? todayVolume(s, well, now) : 0;

  const values = { wellId, ...form };
  const blur = (k: keyof Errors) => setErrors((prev) => ({ ...prev, [k]: validate(values)[k] }));

  function submit() {
    const e = validate(values);
    setErrors(e);
    if (Object.keys(e).length) return;
    const entry = addManualEntry({
      wellId,
      date: form.date,
      time: form.time.replace(":", "."),
      volume: Number(form.volume.replace(",", ".")),
      note: form.note.trim(),
      officer,
    });
    setHighlight(entry.id);
    setForm(emptyForm());
    setErrors({});
    toast({ tone: "success", title: "Data disimpan", description: `Data manual ${wellId} disimpan.` });
  }

  return (
    <>
      <PageHeader title="Input manual" description="Catat volume pengambilan untuk sumur tanpa sensor atau saat sensor bermasalah" />
      <div className="grid gap-4 lg:grid-cols-12">
        <Panel title="Catat volume" className="self-start lg:col-span-5">
          <form
            noValidate
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <Field label="Sumur" required error={errors.wellId}>
              {({ id, describedBy, invalid }) => (
                <Select id={id} value={wellId} onChange={(e) => setWellId(e.target.value)} invalid={invalid} aria-describedby={describedBy} aria-required>
                  {WELLS.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.id} — {companyName(w.companyId)}
                      {w.hasSensor ? "" : " (tanpa sensor)"}
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            {well?.kind === "well" && (
              <div className="rounded-xl bg-teal-50/65 p-3.5 text-small text-n-700">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-n-900">
                    {well.kawasan}, Kec. {well.district}
                  </span>
                  <StatusBadge status={pointStatus(s, wellId, now)} />
                </div>
                <p className="mt-1.5">{well.hasSensor ? "Sensor aktif — data manual akan ditandai Manual." : "Sumur tanpa sensor. Volume hari ini dihitung dari input manual."}</p>
                <p className="mt-1 tabular-nums">
                  Pemakaian hari ini <strong className="font-semibold text-n-900">{fmtNum(today)} m³</strong> dari kuota {quota !== undefined ? `${fmtNum(quota)} m³/hari` : "-"}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field label="Tanggal data" required error={errors.date}>
                {({ id, describedBy, invalid }) => (
                  <Input
                    id={id}
                    type="date"
                    max={dateKey(now)}
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    onBlur={() => blur("date")}
                    invalid={invalid}
                    aria-describedby={describedBy}
                    aria-required
                  />
                )}
              </Field>
              <Field label="Jam baca" required error={errors.time}>
                {({ id, describedBy, invalid }) => (
                  <Input
                    id={id}
                    type="time"
                    value={form.time}
                    onChange={(e) => setForm({ ...form, time: e.target.value })}
                    onBlur={() => blur("time")}
                    invalid={invalid}
                    aria-describedby={describedBy}
                    aria-required
                  />
                )}
              </Field>
            </div>

            <Field label="Volume" required error={errors.volume}>
              {({ id, describedBy, invalid }) => (
                <Input
                  id={id}
                  inputMode="decimal"
                  suffix="m³"
                  placeholder="0"
                  value={form.volume}
                  onChange={(e) => setForm({ ...form, volume: e.target.value })}
                  onBlur={() => blur("volume")}
                  invalid={invalid}
                  aria-describedby={describedBy}
                  aria-required
                />
              )}
            </Field>

            <Field label="Catatan">
              {({ id }) => <Textarea id={id} rows={3} value={form.note} maxLength={300} onChange={(e) => setForm({ ...form, note: e.target.value })} />}
            </Field>

            <div className="flex items-center gap-2 text-small text-n-700">
              Sumber data: <Badge>Manual</Badge>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => {
                  setForm(emptyForm());
                  setErrors({});
                }}
              >
                Batal
              </Button>
              <Button type="submit">Simpan</Button>
            </div>
          </form>
        </Panel>

        <Panel title="Riwayat input manual" flush className="min-w-0 lg:col-span-7">
          <DataTable<ManualEntry>
            caption="Riwayat input manual"
            pageSize={15}
            rows={entries}
            rowKey={(e) => e.id}
            selectedKey={highlight ?? undefined}
            empty={{ title: "Belum ada input manual", description: "Data yang disimpan dari form akan tampil di sini." }}
            columns={[
              { key: "created", header: "Waktu input", render: (e) => <span className="tabular-nums">{fmtDateTime(e.createdAt)}</span> },
              { key: "well", header: "Sumur", render: (e) => <span className="font-medium tabular-nums text-n-700">{e.wellId}</span> },
              { key: "date", header: "Tanggal data", render: (e) => <span className="tabular-nums">{`${e.date.split("-").reverse().join("/")} ${e.time}`}</span> },
              { key: "vol", header: "Volume (m³)", numeric: true, render: (e) => fmtNum(e.volume, 2) },
              { key: "officer", header: "Petugas", render: (e) => e.officer },
              { key: "note", header: "Catatan", className: "max-w-[220px] truncate", render: (e) => e.note || "-" },
            ]}
          />
        </Panel>
      </div>
    </>
  );
}
