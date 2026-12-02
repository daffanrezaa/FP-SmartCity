"use client";

import { useState } from "react";
import { CircleCheck, Copy, ImagePlus, MapPin, Search, Trash2 } from "lucide-react";
import { MapView, useMapData, type MapSelection } from "@/components/map";
import { SimulatorRunner } from "@/components/sim/SimulatorRunner";
import { Button, Field, Input, ReportStatusBadge, Select, Skeleton, StatusBadge, Textarea, buttonClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { KAWASAN_LIST, ROB_SENSORS } from "@/lib/data/points";
import { dateKey, fmtClock, fmtDateTimeText, fmtNum } from "@/lib/format";
import { kawasanAt, kawasanCenter } from "@/lib/geo";
import { useNow } from "@/lib/hooks/useNow";
import { STATUS_RANK } from "@/lib/status";
import type { Kawasan, Status } from "@/lib/types";
import { useDemoStore } from "@/store/demo-store";
import { useHydrated } from "@/store/hydration";
import { pointStatus } from "@/store/selectors";
import { useSimStore } from "@/store/sim-store";
import { toast } from "@/store/ui-store";
import { RevealSection } from "./RevealSection";

type PublicTab = "pantau" | "lapor" | "cek";
type ReportErrors = Partial<Record<"pin" | "date" | "time" | "description" | "photo", string>>;

const MAX_PHOTO = 1024 * 1024;
const MAX_DESC = 500;
const CODE_RE = /^LP-\d{6}-\d{3}$/;

function clockNow() {
  const d = new Date(Date.now() + 7 * 3600_000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

function toEpoch(date: string, time: string): number | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  return Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]) - 7 * 3600_000;
}

async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.8);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Unified no-login public monitoring section on "/":
 * Live rob status per kawasan + public map + report flood + check report code.
 */
export function PublicMonitorSection() {
  const hydrated = useHydrated();
  const now = useNow();
  const [tab, setTab] = useState<PublicTab>("pantau");
  const [selectedFeature, setSelectedFeature] = useState<MapSelection>(null);

  // Live store slices
  const latest = useDemoStore((s) => s.telemetry.latest);
  const reports = useDemoStore((s) => s.reports);
  const submitReport = useDemoStore((s) => s.submitReport);
  useDemoStore((s) => s.alarms);
  useDemoStore((s) => s.settings.thresholds);
  const storeState = useDemoStore.getState();

  // Map data for public view (rob sensors, rob areas, verified citizen reports only — no wells/company data)
  const { points, robAreas, verifiedReports: mapReports } = useMapData(now);
  const robPoints = points.filter((p) => p.kind === "rob");

  const kawasanRows = KAWASAN_LIST.map((k) => {
    const sensors = ROB_SENSORS.filter((r) => r.kawasan === k).map((r) => ({
      id: r.id,
      status: pointStatus(storeState, r.id, now),
      level: latest[r.id]?.value,
      threshold: storeState.settings.thresholds[r.id],
      at: latest[r.id]?.measuredAt,
    }));
    const active = sensors.filter((x) => x.status !== "offline" && x.level !== undefined);
    const top = active.sort((a, b) => (b.level ?? 0) - (a.level ?? 0))[0];
    const status: Status = !top ? "offline" : sensors.some((x) => x.status === "danger") ? "danger" : "ok";
    const lastAt = Math.max(0, ...sensors.map((x) => x.at ?? 0));
    return { kawasan: k, sensors, top, status, lastAt };
  })
    .filter((r) => r.sensors.length > 0)
    .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status]);

  // Report form state
  const [pin, setPin] = useState<{ lon: number; lat: number } | null>(null);
  const [date, setDate] = useState(() => dateKey(Date.now()));
  const [time, setTime] = useState(clockNow);
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [errors, setErrors] = useState<ReportErrors>({});
  const [doneId, setDoneId] = useState<string | null>(null);

  // Check report state
  const [codeInput, setCodeInput] = useState("");
  const [checkedCode, setCheckedCode] = useState("");
  const [checkError, setCheckError] = useState<string>();

  const pinKawasan = pin ? kawasanAt(pin.lon, pin.lat) : undefined;
  const foundReport = checkedCode ? reports.find((r) => r.id === checkedCode) : undefined;

  const selectedLabel = (() => {
    if (!selectedFeature) return null;
    if (selectedFeature.type === "point") {
      const p = robPoints.find((x) => x.id === selectedFeature.id);
      return p ? p.tooltip : null;
    }
    if (selectedFeature.type === "report") {
      const r = reports.find((x) => x.id === selectedFeature.id);
      return r ? `${r.id} (${r.kawasan ?? "Pesisir Semarang"}), terverifikasi petugas` : null;
    }
    return null;
  })();

  function validateReport(): ReportErrors {
    const e: ReportErrors = {};
    if (!pin) e.pin = "Ketuk peta untuk memilih lokasi genangan.";
    const t = toEpoch(date, time);
    if (!date) e.date = "Wajib diisi.";
    if (!time) e.time = "Wajib diisi.";
    if (t !== null && t > Date.now() + 60_000) e.date = "Waktu kejadian tidak boleh melewati saat ini.";
    if (!description.trim()) e.description = "Wajib diisi.";
    else if (description.trim().length < 10) e.description = "Tulis minimal 10 karakter.";
    return e;
  }

  async function handlePhoto(file?: File) {
    if (!file) return;
    if (file.size > MAX_PHOTO || !["image/jpeg", "image/png"].includes(file.type)) {
      setErrors((p) => ({ ...p, photo: "Foto maksimal 1 MB dalam format JPG atau PNG." }));
      return;
    }
    try {
      setPhoto(await shrinkPhoto(file));
      setErrors((p) => ({ ...p, photo: undefined }));
    } catch {
      setErrors((p) => ({ ...p, photo: "Foto maksimal 1 MB dalam format JPG atau PNG." }));
    }
  }

  function handleSubmitReport() {
    const e = validateReport();
    setErrors(e);
    if (Object.keys(e).length || !pin) return;
    const id = submitReport({
      occurredAt: toEpoch(date, time)!,
      lon: pin.lon,
      lat: pin.lat,
      kawasan: pinKawasan,
      description: description.trim(),
      photo: photo ?? undefined,
    });
    useSimStore.getState().logEvents([{ at: Date.now(), kind: "report", hops: ["F8"], label: id }]);
    setDoneId(id);
  }

  function resetReportForm() {
    setPin(null);
    setDate(dateKey(Date.now()));
    setTime(clockNow());
    setDescription("");
    setPhoto(null);
    setErrors({});
    setDoneId(null);
  }

  function handleCheckCode() {
    const c = codeInput.trim().toUpperCase();
    setCodeInput(c);
    if (!c) return setCheckError("Masukkan kode laporan terlebih dahulu.");
    if (!CODE_RE.test(c)) return setCheckError("Format kode yang benar adalah LP-yymmdd-nnn.");
    setCheckError(undefined);
    setCheckedCode(c);
  }

  return (
    <RevealSection id="pantau" ariaLabelledBy="pantau-heading" className="mx-auto max-w-[1680px] scroll-mt-24 px-4 py-16 sm:px-6 sm:py-22 lg:px-10">
      <SimulatorRunner toasts={false} />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="pantau-heading" className="font-heading text-[26px] leading-8 font-bold tracking-[-0.02em] text-n-900 sm:text-[36px] sm:leading-[42px]">
            Pantau Rob Semarang
          </h2>
          <p className="mt-1.5 text-small text-n-500 sm:text-body">
            Akses terbuka untuk warga tanpa login. Data level diukur sensor rob, laporan warga diverifikasi petugas.
          </p>
        </div>

        {/* Clean shadow-elevated tab switcher without harsh outer borders */}
        <div role="tablist" aria-label="Layanan publik" className="inline-flex w-full overflow-x-auto rounded-xl bg-white/85 p-1 shadow-card [scrollbar-width:none] sm:w-auto">
          {(
            [
              { key: "pantau", label: "Status & Peta" },
              { key: "lapor", label: "Lapor Genangan" },
              { key: "cek", label: "Cek Laporan" },
            ] as const
          ).map((item) => {
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.key)}
                className={cn(
                  "h-10 flex-1 shrink-0 rounded-lg px-2 text-[12px] font-semibold whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 sm:flex-initial sm:px-3.5 sm:text-small",
                  active ? "bg-primary text-white shadow-btn" : "text-n-500 hover:text-n-900",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab 1: Live Status per Kawasan + Public OpenLayers Map */}
      {tab === "pantau" && (
        <div key="pantau" className="mt-7 grid animate-fade-up gap-6 lg:grid-cols-12">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            {!hydrated
              ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[116px] w-full rounded-2xl bg-white/80" />)
              : kawasanRows.map((row) => {
                  const pct = row.top && row.top.threshold ? Math.min(100, Math.round(((row.top.level ?? 0) / row.top.threshold) * 100)) : 0;
                  return (
                    <div
                      key={row.kawasan}
                      className="rounded-2xl bg-white p-5 shadow-card transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-card-hover"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-heading text-[16px] leading-5 font-semibold text-n-900">{row.kawasan}</h3>
                          <p className="mt-0.5 text-caption text-n-500">
                            {row.sensors.map((s) => s.id).join(", ")}
                            {row.lastAt ? ` pukul ${fmtClock(row.lastAt)} WIB` : ""}
                          </p>
                        </div>
                        <StatusBadge status={row.status} publicLabel variant="dot" />
                      </div>

                      {row.top ? (
                        <div className="mt-4">
                          <div className="flex items-baseline justify-between gap-2 tabular-nums">
                            <p className="font-heading text-[26px] leading-8 font-bold text-n-900">
                              {fmtNum(row.top.level ?? 0)} <span className="text-small font-medium text-n-500">cm</span>
                            </p>
                            {row.top.threshold !== undefined && (
                              <span className="text-caption text-n-500">Ambang {fmtNum(row.top.threshold)} cm</span>
                            )}
                          </div>
                          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-n-100">
                            <div
                              className={cn(
                                "h-full rounded-full transition-[width] duration-300",
                                row.status === "danger" ? "bg-danger-600" : "bg-primary",
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <p className="mt-3 text-small text-n-500">Data sensor belum tersedia.</p>
                      )}
                    </div>
                  );
                })}
          </div>

          <div className="relative overflow-hidden rounded-2xl bg-white shadow-float lg:col-span-7">
            {hydrated ? (
              <MapView
                className="h-[360px] w-full sm:h-[460px] lg:h-full lg:min-h-[520px]"
                points={robPoints}
                robAreas={robAreas}
                reports={mapReports}
                selectedId={selectedFeature?.id ?? null}
                onSelect={setSelectedFeature}
                ariaLabel="Peta pantau rob publik Kota Semarang"
              />
            ) : (
              <div className="h-[360px] animate-pulse bg-n-100 lg:h-full lg:min-h-[520px]" />
            )}
            {selectedLabel && (
              <div className="absolute right-14 bottom-4 left-3 z-10 flex items-center justify-between gap-3 rounded-xl bg-white/95 px-3.5 py-2.5 text-small text-n-900 shadow-pop sm:right-4 sm:left-auto sm:max-w-sm sm:px-4 sm:py-3">
                <span className="font-medium">{selectedLabel}</span>
                <button
                  type="button"
                  onClick={() => setSelectedFeature(null)}
                  className="text-caption font-semibold text-n-500 hover:text-n-900"
                >
                  Tutup
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Citizen Flood Report Form directly on "/" */}
      {tab === "lapor" && (
        <div key="lapor" className="mt-7 animate-fade-up rounded-2xl bg-white p-5 shadow-float sm:p-8">
          {doneId ? (
            <div className="mx-auto flex max-w-md flex-col items-center py-6 text-center">
              <CircleCheck size={42} strokeWidth={1.75} className="text-ok-600" aria-hidden />
              <h3 className="mt-3 font-heading text-h2 font-bold text-n-900">Laporan Terkirim</h3>
              <p className="mt-3 text-caption text-n-500">Simpan kode berikut untuk memantau status verifikasi</p>
              <p className="mt-1 font-heading text-[28px] font-bold tracking-tight text-primary tabular-nums">{doneId}</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Button
                  variant="secondary"
                  icon={<Copy size={15} />}
                  onClick={() =>
                    navigator.clipboard
                      .writeText(doneId)
                      .then(() => toast({ tone: "success", title: "Kode disalin" }))
                      .catch(() => toast({ tone: "info", title: "Salin manual kode laporan Anda" }))
                  }
                >
                  Salin kode
                </Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    setCodeInput(doneId);
                    setCheckedCode(doneId);
                    setCheckError(undefined);
                    setTab("cek");
                  }}
                >
                  Cek Status Sekarang
                </Button>
                <Button variant="ghost" onClick={resetReportForm}>
                  Kirim laporan lain
                </Button>
              </div>
            </div>
          ) : (
            <form
              noValidate
              className="grid gap-6 lg:grid-cols-12"
              onSubmit={(e) => {
                e.preventDefault();
                handleSubmitReport();
              }}
            >
              <div className="space-y-3 lg:col-span-6">
                <p className="text-small font-semibold text-n-900">Pilih Lokasi Genangan di Peta</p>
                {hydrated ? (
                  <MapView
                    className="h-[280px] overflow-hidden rounded-xl sm:h-[340px]"
                    onPick={(lon, lat) => {
                      setPin({ lon, lat });
                      setErrors((p) => ({ ...p, pin: undefined }));
                    }}
                    pin={pin}
                    ariaLabel="Peta pilih lokasi laporan"
                  />
                ) : (
                  <div className="h-[280px] animate-pulse rounded-xl bg-n-100" />
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 text-small">
                  <span className={cn("inline-flex items-center gap-1.5 tabular-nums", errors.pin ? "text-danger-700" : "text-n-700")}>
                    <MapPin size={15} className="shrink-0 text-primary" aria-hidden />
                    {errors.pin ??
                      (pin ? `${pin.lat.toFixed(4)}, ${pin.lon.toFixed(4)} (${pinKawasan ?? "Luar kawasan pantauan"})` : "Ketuk peta untuk menaruh pin lokasi")}
                  </span>
                </div>
                <Field label="Atau pilih cepat kawasan">
                  {({ id }) => (
                    <Select
                      id={id}
                      value=""
                      onChange={(e) => {
                        if (!e.target.value) return;
                        setPin(kawasanCenter(e.target.value as Kawasan));
                        setErrors((p) => ({ ...p, pin: undefined }));
                      }}
                    >
                      <option value="">Pilih kawasan</option>
                      {KAWASAN_LIST.map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </div>

              <div className="space-y-4 lg:col-span-6">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field label="Tanggal kejadian" required error={errors.date}>
                    {({ id, describedBy, invalid }) => (
                      <Input id={id} type="date" max={dateKey(now)} value={date} onChange={(e) => setDate(e.target.value)} invalid={invalid} aria-describedby={describedBy} />
                    )}
                  </Field>
                  <Field label="Jam kejadian" required error={errors.time}>
                    {({ id, describedBy, invalid }) => (
                      <Input id={id} type="time" value={time} onChange={(e) => setTime(e.target.value)} invalid={invalid} aria-describedby={describedBy} />
                    )}
                  </Field>
                </div>

                <Field label="Deskripsi genangan" required error={errors.description} help="Contoh: genangan setinggi mata kaki di akses jalan utama.">
                  {({ id, describedBy, invalid }) => (
                    <>
                      <Textarea
                        id={id}
                        rows={4}
                        maxLength={MAX_DESC}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        invalid={invalid}
                        aria-describedby={describedBy}
                      />
                      <p className="mt-1 text-right text-caption text-n-400 tabular-nums">
                        {description.length}/{MAX_DESC}
                      </p>
                    </>
                  )}
                </Field>

                <div>
                  <p className="mb-1.5 text-small font-medium text-n-700">Foto lokasi (opsional)</p>
                  {photo ? (
                    <div className="flex items-end gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
                      <img src={photo} alt="Pratinjau foto laporan" className="h-24 w-32 rounded-lg object-cover shadow-card" />
                      <Button variant="secondary" size="sm" icon={<Trash2 size={15} />} onClick={() => setPhoto(null)}>
                        Hapus
                      </Button>
                    </div>
                  ) : (
                    <label className={buttonClass("secondary", "md", "cursor-pointer")}>
                      <ImagePlus size={15} aria-hidden /> Pilih foto
                      <input
                        type="file"
                        accept="image/jpeg,image/png"
                        className="sr-only"
                        onChange={(e) => {
                          void handlePhoto(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                  {errors.photo && <p className="mt-1 text-caption text-danger-700">{errors.photo}</p>}
                </div>

                <div className="pt-2">
                  <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={!hydrated}>
                    Kirim Laporan Warga
                  </Button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Tab 3: Check Report Status by Code directly on "/" */}
      {tab === "cek" && (
        <div key="cek" className="mt-7 animate-fade-up rounded-2xl bg-white p-5 shadow-float sm:p-8">
          <div className="mx-auto max-w-xl">
            <form
              noValidate
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                handleCheckCode();
              }}
            >
              <Field label="Kode Laporan" required error={checkError} className="flex-1">
                {({ id, describedBy, invalid }) => (
                  <Input
                    id={id}
                    large
                    placeholder="Contoh: LP-261201-002"
                    autoCapitalize="characters"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    invalid={invalid}
                    aria-describedby={describedBy}
                  />
                )}
              </Field>
              <Button type="submit" size="lg" icon={<Search size={16} />} className="w-full sm:w-auto">
                Cek Status
              </Button>
            </form>

            {checkedCode && !foundReport && (
              <p role="alert" className="mt-5 rounded-xl bg-danger-50 px-4 py-3 text-small text-danger-700">
                Kode {checkedCode} tidak ditemukan. Periksa kembali penulisan kode laporan Anda.
              </p>
            )}

            {foundReport && (
              <article className="mt-6 rounded-xl bg-n-50 p-5" aria-live="polite">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-heading text-h3 font-bold text-n-900 tabular-nums">{foundReport.id}</h3>
                    <p className="text-caption text-n-500">
                      {foundReport.kawasan ?? "Pesisir Semarang"}, dikirim {fmtDateTimeText(foundReport.submittedAt)}
                    </p>
                  </div>
                  <ReportStatusBadge status={foundReport.status} />
                </div>
                <p className="mt-3 text-body text-n-700">{foundReport.description}</p>
                <p className="mt-3 text-small text-n-700">
                  {foundReport.status === "pending"
                    ? "Menunggu pemeriksaan petugas."
                    : `Catatan petugas: ${foundReport.note || "Tanpa catatan tambahan."}`}
                </p>
                <p className="mt-2 text-caption text-n-500 tabular-nums">
                  Diterima pukul {fmtClock(foundReport.submittedAt)} WIB
                  {foundReport.reviewedAt ? `, diperiksa pukul ${fmtClock(foundReport.reviewedAt)} WIB` : ""}
                </p>
              </article>
            )}
          </div>
        </div>
      )}
    </RevealSection>
  );
}
