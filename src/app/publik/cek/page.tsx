"use client";
// KF-06 public: check report status by code (?kode= prefills and checks).
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Button, EmptyState, Field, Input, PageHeader, ReportStatusBadge, Skeleton } from "@/components/ui";
import { fmtClock, fmtDateTimeText } from "@/lib/format";
import { useDemoStore } from "@/store/demo-store";
import { useHydrated } from "@/store/hydration";

const CODE = /^LP-\d{6}-\d{3}$/;

export default function CekPage() {
  return (
    <>
      <PageHeader title="Cek status laporan" description="Masukkan kode laporan yang diterima setelah mengirim" />
      <Suspense>
        <Cek />
      </Suspense>
    </>
  );
}

function Cek() {
  const params = useSearchParams();
  const hydrated = useHydrated();
  const reports = useDemoStore((s) => s.reports);
  const initial = (params.get("kode") ?? "").trim().toUpperCase();
  const [code, setCode] = useState(initial);
  const [checked, setChecked] = useState(CODE.test(initial) ? initial : "");
  const [error, setError] = useState<string>();

  const report = checked ? reports.find((r) => r.id === checked) : undefined;

  function check() {
    const c = code.trim().toUpperCase();
    setCode(c);
    if (!c) return setError("Wajib diisi.");
    if (!CODE.test(c)) return setError("Format kode: LP-yymmdd-nnn.");
    setError(undefined);
    setChecked(c);
  }

  return (
    <div className="space-y-4">
      <form
        noValidate
        className="flex items-start gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
      >
        <Field label="Kode laporan" required error={error} className="flex-1">
          {({ id, describedBy, invalid }) => (
            <Input
              id={id}
              large
              placeholder="LP-261201-007"
              autoCapitalize="characters"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              invalid={invalid}
              aria-describedby={describedBy}
              aria-required
            />
          )}
        </Field>
        <Button type="submit" size="lg" className="mt-6" icon={<Search size={16} />}>
          Cek
        </Button>
      </form>

      {!checked ? (
        <div className="rounded-lg border border-n-200 bg-n-0">
          <EmptyState icon={Search} title="Masukkan kode laporan" description="Kode diberikan setelah laporan terkirim." />
        </div>
      ) : !hydrated ? (
        <Skeleton className="h-40 w-full" />
      ) : !report ? (
        <p role="alert" className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-small text-danger-700">
          Kode tidak ditemukan. Periksa kembali penulisan kode.
        </p>
      ) : (
        <article className="space-y-3 rounded-lg border border-n-200 bg-n-0 p-4" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-heading text-h3 tabular-nums text-n-900">{report.id}</h2>
            <ReportStatusBadge status={report.status} />
          </div>
          <p className="text-small text-n-700">
            Dikirim {fmtDateTimeText(report.submittedAt)} · {report.kawasan ?? "Di luar kawasan pantauan"}
          </p>
          {report.status !== "pending" ? (
            <p className="text-small">
              <span className="text-n-500">Catatan petugas: </span>
              <span className="text-n-900">{report.note ? `"${report.note}"` : "-"}</span>
            </p>
          ) : (
            <p className="text-small text-n-500">Laporan sedang menunggu pemeriksaan petugas.</p>
          )}
          <ol className="flex flex-wrap items-center gap-2 text-caption text-n-700 tabular-nums" aria-label="Riwayat status">
            <li>Diterima {fmtClock(report.submittedAt)}</li>
            {report.reviewedAt && (
              <>
                <li aria-hidden>→</li>
                <li>
                  {report.status === "verified" ? "Terverifikasi" : "Ditolak"} {fmtClock(report.reviewedAt)}
                </li>
              </>
            )}
          </ol>
          {report.status === "verified" && <p className="text-small text-n-700">Laporan tampil di peta portal warga.</p>}
        </article>
      )}
    </div>
  );
}
