"use client";
// KF-06: officers verify or reject citizen reports. Verified reports appear on /peta?focus=<id>.
import { Suspense, useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ClipboardCheck, MapPin } from "lucide-react";
import { MapView, useMapData } from "@/components/map";
import { Button, EmptyState, Field, Modal, PageHeader, Panel, ReportStatusBadge, Tabs, Textarea, buttonClass } from "@/components/ui";
import { cn } from "@/lib/cn";
import { fmtClock, fmtDateTimeText, fmtNum } from "@/lib/format";
import { nearestRobSensor } from "@/lib/geo";
import { useNow } from "@/lib/hooks/useNow";
import type { CitizenReport, ReportStatus } from "@/lib/types";
import { useDemoStore } from "@/store/demo-store";
import { useSessionStore } from "@/store/session-store";
import { toast } from "@/store/ui-store";

const TAB_LABEL: Record<ReportStatus, string> = { pending: "Belum diverifikasi", verified: "Terverifikasi", rejected: "Ditolak" };
const EMPTY: Record<ReportStatus, { title: string; description: string }> = {
  pending: { title: "Tidak ada laporan menunggu", description: "Laporan baru dari portal publik akan muncul di sini." },
  verified: { title: "Belum ada laporan terverifikasi", description: "Laporan yang diverifikasi akan tampil di sini." },
  rejected: { title: "Belum ada laporan ditolak", description: "Laporan yang ditolak akan tampil di sini." },
};

export default function VerifikasiPage() {
  return (
    <>
      <PageHeader title="Verifikasi laporan warga" description="Laporan warga bukan data resmi sampai diverifikasi" />
      <Suspense>
        <Verifikasi />
      </Suspense>
    </>
  );
}

function Verifikasi() {
  const params = useSearchParams();
  const reports = useDemoStore((s) => s.reports);
  const initial = reports.find((r) => r.id === params.get("id"));
  const [tab, setTab] = useState<ReportStatus>(initial?.status ?? "pending");
  const [selectedId, setSelectedId] = useState<string | null>(initial?.id ?? null);
  const detailRef = useRef<HTMLDivElement>(null);

  const list = useMemo(() => reports.filter((r) => r.status === tab).sort((a, b) => b.submittedAt - a.submittedAt), [reports, tab]);
  const selected = list.find((r) => r.id === selectedId) ?? list[0];
  const counts = { pending: 0, verified: 0, rejected: 0 };
  reports.forEach((r) => counts[r.status]++);

  const selectReport = (id: string) => {
    setSelectedId(id);
    if (window.innerWidth < 1024) requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  return (
    <div className="space-y-4">
      <Tabs
        label="Status laporan"
        value={tab}
        onChange={(k) => {
          setTab(k);
          setSelectedId(null);
        }}
        items={(["pending", "verified", "rejected"] as ReportStatus[]).map((k) => ({ key: k, label: TAB_LABEL[k], count: counts[k] }))}
      />
      {list.length === 0 ? (
        <Panel>
          <EmptyState icon={ClipboardCheck} title={EMPTY[tab].title} description={EMPTY[tab].description} />
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Panel flush className="min-w-0 self-start overflow-hidden lg:col-span-5">
            <ul aria-label={`Daftar laporan ${TAB_LABEL[tab].toLowerCase()}`} className="max-h-[280px] divide-y divide-n-100 overflow-y-auto lg:max-h-[640px]">
              {list.map((r) => {
                const active = r.id === selected?.id;
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => selectReport(r.id)}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "w-full border-l-[3px] px-4 py-3 text-left transition-colors sm:px-5 sm:py-3.5",
                        active ? "border-primary bg-teal-50/75" : "border-transparent hover:bg-n-50",
                      )}
                    >
                      <span className="block text-small font-semibold tabular-nums text-n-900">{r.id}</span>
                      <span className="block text-caption text-n-500">
                        {r.kawasan ?? "Di luar kawasan pantauan"}, {fmtClock(r.submittedAt)} WIB
                      </span>
                      <span className="mt-1 block truncate text-small text-n-700">{r.description}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Panel>
          {selected && (
            <div ref={detailRef} className="min-w-0 scroll-mt-20 lg:col-span-7">
              <ReportDetail
                key={selected.id}
                report={selected}
                onDone={() => {
                  const next = list.find((r) => r.id !== selected.id);
                  setSelectedId(next?.id ?? null);
                }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ReportDetail({ report: r, onDone }: { report: CitizenReport; onDone: () => void }) {
  const now = useNow();
  const { points } = useMapData(now);
  const latest = useDemoStore((s) => s.telemetry.latest);
  const reviewReport = useDemoStore((s) => s.reviewReport);
  const officer = useSessionStore((s) => s.session?.userName ?? "Petugas");
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string>();
  const [photoOpen, setPhotoOpen] = useState(false);
  const closePhoto = useCallback(() => setPhotoOpen(false), []);

  const near = nearestRobSensor(r.lon, r.lat);
  const nearValue = latest[near.sensor.id]?.value;
  const mapReports = useMemo(() => [{ id: r.id, lon: r.lon, lat: r.lat, tooltip: r.id }], [r.id, r.lon, r.lat]);
  const robPoints = useMemo(() => points.filter((p) => p.kind === "rob"), [points]);

  function decide(decision: "verified" | "rejected") {
    if (decision === "rejected" && !note.trim()) {
      setNoteError("Tulis alasan penolakan.");
      return;
    }
    reviewReport(r.id, decision, note.trim(), officer);
    if (decision === "verified") {
      toast({ tone: "success", title: "Laporan terverifikasi", description: `${r.id} tampil di peta.`, action: { label: "Lihat di peta", href: `/peta?focus=${r.id}` } });
    } else {
      toast({ tone: "success", title: "Laporan ditolak", description: "Catatan disimpan dan dapat dilihat pelapor." });
    }
    onDone();
  }

  return (
    <Panel
      className="min-w-0"
      title={<span className="tabular-nums">{r.id}</span>}
      actions={<ReportStatusBadge status={r.status} />}
    >
      <div className="space-y-4">
        <dl className="grid gap-x-4 gap-y-1 text-small sm:grid-cols-2">
          <div>
            <dt className="inline text-n-500">Dikirim </dt>
            <dd className="inline text-n-900">{fmtDateTimeText(r.submittedAt)}</dd>
          </div>
          <div>
            <dt className="inline text-n-500">Waktu kejadian </dt>
            <dd className="inline text-n-900">{fmtDateTimeText(r.occurredAt)}</dd>
          </div>
        </dl>

        <div className="grid gap-4 sm:grid-cols-[1fr_190px]">
          <MapView className="h-[220px] overflow-hidden rounded-xl shadow-card" points={robPoints} reports={mapReports} focusId={r.id} ariaLabel={`Lokasi laporan ${r.id}`} />
          <div className="space-y-2.5 text-small">
            <p className="flex items-start gap-1.5 text-n-700">
              <MapPin size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden />
              <span className="tabular-nums">
                {r.lat.toFixed(4)}, {r.lon.toFixed(4)}
              </span>
            </p>
            <p>
              <span className="text-n-500">Kawasan </span>
              <span className="font-medium text-n-900">{r.kawasan ?? "Di luar kawasan pantauan"}</span>
            </p>
            <p>
              <span className="text-n-500">Sensor rob terdekat </span>
              <span className="font-medium text-n-900 tabular-nums">
                {near.sensor.id}: {nearValue !== undefined ? `${fmtNum(nearValue)} cm` : "-"} ({fmtNum(near.km, 2)} km)
              </span>
            </p>
          </div>
        </div>

        <div>
          <h3 className="text-small font-semibold text-n-900">Deskripsi</h3>
          <p className="mt-1 text-body whitespace-pre-line text-n-700">{r.description}</p>
        </div>

        <div>
          <h3 className="text-small font-semibold text-n-900">Foto</h3>
          {r.photo ? (
            <button type="button" onClick={() => setPhotoOpen(true)} className="mt-1.5 block overflow-hidden rounded-xl shadow-card transition-shadow hover:shadow-card-hover" aria-label="Perbesar foto laporan">
              {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
              <img src={r.photo} alt={`Foto laporan ${r.id}`} className="h-[120px] w-[160px] object-cover" />
            </button>
          ) : (
            <p className="mt-1 text-small text-n-500">Tidak ada foto.</p>
          )}
        </div>

        {r.status === "pending" ? (
          <div className="space-y-3 border-t border-n-100 pt-4">
            <Field label="Catatan petugas" help="Wajib bila menolak." error={noteError}>
              {({ id, describedBy, invalid }) => (
                <Textarea
                  id={id}
                  rows={3}
                  maxLength={300}
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value);
                    if (noteError && e.target.value.trim()) setNoteError(undefined);
                  }}
                  invalid={invalid}
                  aria-describedby={describedBy}
                />
              )}
            </Field>
            <div className="flex justify-end gap-2">
              <Button variant="danger-outline" onClick={() => decide("rejected")}>
                Tolak
              </Button>
              <Button onClick={() => decide("verified")}>Verifikasi</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-2 border-t border-n-100 pt-4 text-small">
            <p className="text-n-700">
              {r.status === "verified" ? "Diverifikasi" : "Ditolak"} oleh {r.reviewedBy ?? "-"} pada {r.reviewedAt ? fmtDateTimeText(r.reviewedAt) : "-"}
            </p>
            <p>
              <span className="text-n-500">Catatan </span>
              <span className="text-n-900">{r.note || "-"}</span>
            </p>
            {r.status === "verified" && (
              <Link href={`/peta?focus=${r.id}`} className={buttonClass("secondary", "sm")}>
                <MapPin size={16} aria-hidden /> Lihat di peta
              </Link>
            )}
          </div>
        )}
      </div>

      <Modal
        open={photoOpen}
        onClose={closePhoto}
        title={`Foto laporan ${r.id}`}
        actions={
          <Button variant="secondary" onClick={() => setPhotoOpen(false)}>
            Tutup
          </Button>
        }
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
        {r.photo && <img src={r.photo} alt={`Foto laporan ${r.id}`} className="max-h-[60vh] w-full rounded-md object-contain" />}
      </Modal>
    </Panel>
  );
}
