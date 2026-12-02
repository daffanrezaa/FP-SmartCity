"use client";
// KF-06 public report form (F8): location on map, time, description, optional photo (local preview).
import { useState } from "react";
import Link from "next/link";
import { CircleCheck, Copy, ImagePlus, Trash2 } from "lucide-react";
import { MapView } from "@/components/map";
import { Button, Field, Input, PageHeader, Select, Textarea, buttonClass } from "@/components/ui";
import { KAWASAN_LIST } from "@/lib/data/points";
import { dateKey } from "@/lib/format";
import { kawasanAt, kawasanCenter } from "@/lib/geo";
import type { Kawasan } from "@/lib/types";
import { useDemoStore } from "@/store/demo-store";
import { useHydrated } from "@/store/hydration";
import { useSimStore } from "@/store/sim-store";
import { useNow } from "@/lib/hooks/useNow";
import { toast } from "@/store/ui-store";

const MAX_PHOTO = 1024 * 1024;
const MAX_DESC = 500;

type Errors = Partial<Record<"pin" | "date" | "time" | "description" | "photo", string>>;

function clockNow() {
  const d = new Date(Date.now() + 7 * 3600_000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/** WIB date + time inputs → epoch ms. */
function toEpoch(date: string, time: string): number | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  return Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]) - 7 * 3600_000;
}

/** Downscale the photo so several reports still fit in localStorage. */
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

export default function LaporPage() {
  const hydrated = useHydrated();
  const submitReport = useDemoStore((s) => s.submitReport);

  const [pin, setPin] = useState<{ lon: number; lat: number } | null>(null);
  const [date, setDate] = useState(() => dateKey(Date.now()));
  const [time, setTime] = useState(clockNow);
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [doneId, setDoneId] = useState<string | null>(null);
  const now = useNow(60_000);

  const kawasan = pin ? kawasanAt(pin.lon, pin.lat) : undefined;

  function validate(): Errors {
    const e: Errors = {};
    if (!pin) e.pin = "Ketuk peta untuk memilih lokasi.";
    const t = toEpoch(date, time);
    if (!date) e.date = "Wajib diisi.";
    if (!time) e.time = "Wajib diisi.";
    if (t !== null && t > Date.now() + 60_000) e.date = "Waktu kejadian tidak boleh melewati saat ini.";
    if (!description.trim()) e.description = "Wajib diisi.";
    else if (description.trim().length < 10) e.description = "Tulis minimal 10 karakter.";
    return e;
  }

  async function onPhoto(file?: File) {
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

  function submit() {
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length || !pin) return;
    const id = submitReport({
      occurredAt: toEpoch(date, time)!,
      lon: pin.lon,
      lat: pin.lat,
      kawasan,
      description: description.trim(),
      photo: photo ?? undefined,
    });
    useSimStore.getState().logEvents([{ at: Date.now(), kind: "report", hops: ["F8"], label: id }]);
    setDoneId(id);
    window.scrollTo({ top: 0 });
  }

  function reset() {
    setPin(null);
    setDate(dateKey(Date.now()));
    setTime(clockNow());
    setDescription("");
    setPhoto(null);
    setErrors({});
    setDoneId(null);
  }

  if (doneId) {
    return (
      <section className="flex flex-col items-center pt-6 text-center">
        <CircleCheck size={40} strokeWidth={1.75} className="text-teal-700" aria-hidden />
        <h1 className="mt-3 font-heading text-display text-n-900">Laporan terkirim</h1>
        <p className="mt-4 text-small text-n-500">Kode laporan</p>
        <p className="font-heading text-[28px] font-semibold tabular-nums text-n-900">{doneId}</p>
        <Button
          variant="secondary"
          size="lg"
          className="mt-3"
          icon={<Copy size={16} />}
          onClick={() =>
            navigator.clipboard
              .writeText(doneId)
              .then(() => toast({ tone: "success", title: "Kode disalin" }))
              .catch(() => toast({ tone: "info", title: "Kode tidak dapat disalin", description: "Catat kode secara manual." }))
          }
        >
          Salin kode
        </Button>
        <p className="mt-4 text-body text-n-700">Simpan kode ini untuk mengecek status. Laporan akan diperiksa petugas sebelum tampil di peta.</p>
        <div className="mt-6 grid w-full gap-3 sm:grid-cols-2">
          <Link href={`/publik/cek?kode=${doneId}`} className={buttonClass("primary", "lg", "w-full")}>
            Cek status
          </Link>
          <Button variant="secondary" size="lg" className="w-full" onClick={reset}>
            Kirim laporan lain
          </Button>
        </div>
      </section>
    );
  }

  return (
    <>
      <PageHeader title="Lapor genangan rob" description="Laporan akan diperiksa petugas sebelum tampil di peta" />
      <form
        noValidate
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-small font-medium text-n-700">
            1. Lokasi<span className="text-danger-700"> *</span>
          </legend>
          {hydrated ? (
            <MapView
              className="h-[280px] rounded-lg border border-n-200"
              onPick={(lon, lat) => {
                setPin({ lon, lat });
                setErrors((p) => ({ ...p, pin: undefined }));
              }}
              pin={pin}
              ariaLabel="Peta pemilihan lokasi laporan"
            />
          ) : (
            <div className="h-[280px] animate-pulse rounded-lg bg-n-100" />
          )}
          <p className={errors.pin ? "text-caption text-danger-700" : "text-small text-n-700 tabular-nums"} role={errors.pin ? "alert" : undefined}>
            {errors.pin ??
              (pin ? `${pin.lat.toFixed(4)}, ${pin.lon.toFixed(4)} · ${kawasan ?? "Di luar kawasan pantauan"}` : "Ketuk peta untuk memilih lokasi.")}
          </p>
          <Field label="Atau pilih kawasan" help="Pin ditaruh di tengah kawasan; ketuk peta untuk memperbaiki.">
            {({ id, describedBy }) => (
              <Select
                id={id}
                large
                aria-describedby={describedBy}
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
        </fieldset>

        <fieldset>
          <legend className="mb-1.5 text-small font-medium text-n-700">2. Waktu kejadian</legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Tanggal" required error={errors.date}>
              {({ id, describedBy, invalid }) => (
                <Input id={id} large type="date" max={dateKey(now)} value={date} onChange={(e) => setDate(e.target.value)} invalid={invalid} aria-describedby={describedBy} aria-required />
              )}
            </Field>
            <Field label="Jam" required error={errors.time}>
              {({ id, describedBy, invalid }) => (
                <Input id={id} large type="time" value={time} onChange={(e) => setTime(e.target.value)} invalid={invalid} aria-describedby={describedBy} aria-required />
              )}
            </Field>
          </div>
        </fieldset>

        <Field label="3. Deskripsi" required error={errors.description} help="Contoh: genangan setinggi mata kaki di jalan depan pasar.">
          {({ id, describedBy, invalid }) => (
            <>
              <Textarea
                id={id}
                large
                rows={4}
                maxLength={MAX_DESC}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onBlur={() => setErrors((p) => ({ ...p, description: validate().description }))}
                invalid={invalid}
                aria-describedby={describedBy}
                aria-required
              />
              <p className="mt-1 text-right text-caption text-n-500 tabular-nums" aria-live="polite">
                {description.length}/{MAX_DESC}
              </p>
            </>
          )}
        </Field>

        <div>
          <p className="mb-1.5 text-small font-medium text-n-700">4. Foto (opsional)</p>
          {photo ? (
            <div className="flex items-end gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- local data URL preview */}
              <img src={photo} alt="Pratinjau foto laporan" className="h-[120px] w-[160px] rounded-md border border-n-200 object-cover" />
              <Button variant="secondary" size="lg" icon={<Trash2 size={16} />} onClick={() => setPhoto(null)}>
                Hapus
              </Button>
            </div>
          ) : (
            <label className={buttonClass("secondary", "lg", "cursor-pointer focus-within:ring-2 focus-within:ring-teal-500/25")}>
              <ImagePlus size={16} aria-hidden /> Pilih foto
              <input
                type="file"
                accept="image/jpeg,image/png"
                className="sr-only"
                aria-describedby="photo-help"
                onChange={(e) => {
                  void onPhoto(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          )}
          <p id="photo-help" className={errors.photo ? "mt-1 text-caption text-danger-700" : "mt-1 text-caption text-n-500"}>
            {errors.photo ?? "Maks. 1 foto, JPG atau PNG, maksimal 1 MB."}
          </p>
        </div>

        <p className="text-small text-n-500">Laporan akan diperiksa petugas sebelum tampil di peta.</p>

        <div className="sticky bottom-16 -mx-4 border-t border-n-200 bg-n-0 px-4 py-3 md:static md:m-0 md:border-0 md:p-0">
          <Button type="submit" size="lg" className="w-full" disabled={!hydrated}>
            Kirim laporan
          </Button>
        </div>
      </form>
    </>
  );
}
