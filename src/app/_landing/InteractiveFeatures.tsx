"use client";

import { useState } from "react";
import { PointChart } from "@/components/point/PointChart";
import { Badge, ReportStatusBadge, Segmented, Skeleton, StatusBadge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ROB_SENSORS, WELLS, getPoint } from "@/lib/data/points";
import { fmtClock, fmtNum } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { useDemoStore } from "@/store/demo-store";
import { useHydrated } from "@/store/hydration";
import { pointStatus } from "@/store/selectors";
import { useSimStore } from "@/store/sim-store";
import { RevealSection } from "./RevealSection";

type FeatureKey = "air-tanah" | "rob" | "lorawan" | "warga";

const TABS: { key: FeatureKey; label: string }[] = [
  { key: "air-tanah", label: "Air Tanah" },
  { key: "rob", label: "Level Rob" },
  { key: "lorawan", label: "LoRaWAN" },
  { key: "warga", label: "Laporan Warga" },
];

const SHOWCASE_WELLS = WELLS.filter((w) => ["SMR-01", "SMR-04", "SMR-07"].includes(w.id));
const SHOWCASE_ROBS = ROB_SENSORS.filter((r) => ["ROB-01", "ROB-03", "ROB-05"].includes(r.id));
const FEED_KINDS = new Set(["uplink", "failed", "resent"]);

function WellPreview() {
  const hydrated = useHydrated();
  const now = useNow(30_000);
  const state = useDemoStore();
  const [wellId, setWellId] = useState(SHOWCASE_WELLS[0].id);

  const point = SHOWCASE_WELLS.find((w) => w.id === wellId) ?? SHOWCASE_WELLS[0];
  const status = pointStatus(state, point.id, now);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="font-heading text-[18px] leading-6 font-bold text-n-900 sm:text-[20px]">Kuota Air Tanah Harian</h3>
            {hydrated && <StatusBadge status={status} />}
          </div>
          <p className="mt-1 text-small text-n-500">Volume pengambilan 7 hari terakhir terhadap batas kuota izin.</p>
        </div>
        <Segmented
          label="Pilih sumur"
          value={wellId}
          onChange={setWellId}
          items={SHOWCASE_WELLS.map((w) => ({ key: w.id, label: w.id }))}
        />
      </div>

      {hydrated ? (
        <PointChart state={state} point={point} range="7d" now={now} height={240} />
      ) : (
        <Skeleton className="h-[240px] w-full" />
      )}
    </div>
  );
}

function RobPreview() {
  const hydrated = useHydrated();
  const now = useNow(30_000);
  const state = useDemoStore();
  const [robId, setRobId] = useState(SHOWCASE_ROBS[0].id);

  const point = SHOWCASE_ROBS.find((r) => r.id === robId) ?? SHOWCASE_ROBS[0];
  const status = pointStatus(state, point.id, now);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="font-heading text-[18px] leading-6 font-bold text-n-900 sm:text-[20px]">Level Genangan Rob</h3>
            {hydrated && <StatusBadge status={status} />}
          </div>
          <p className="mt-1 text-small text-n-500">Pemantauan tinggi muka air 24 jam di {point.kawasan}.</p>
        </div>
        <Segmented
          label="Pilih sensor rob"
          value={robId}
          onChange={setRobId}
          items={SHOWCASE_ROBS.map((r) => ({ key: r.id, label: r.id }))}
        />
      </div>

      {hydrated ? (
        <PointChart state={state} point={point} range="24h" now={now} height={240} />
      ) : (
        <Skeleton className="h-[240px] w-full" />
      )}
    </div>
  );
}

function LoraPreview() {
  const hydrated = useHydrated();
  const log = useSimStore((s) => s.log);
  const latest = useDemoStore((s) => s.telemetry.latest);

  const liveFeed = log.filter((e) => FEED_KINDS.has(e.kind) && e.nodeId).slice(0, 4);
  const fallback = Object.values(latest)
    .sort((a, b) => b.receivedAt - a.receivedAt)
    .slice(0, 4);

  return (
    <div className="space-y-5">
      <div>
        <h3 className="font-heading text-[18px] leading-6 font-bold text-n-900 sm:text-[20px]">Transmisi LoRaWAN Langsung</h3>
        <p className="mt-1 text-small text-n-500">Data dikirim berkala via LoRaWAN dan disimpan lokal di node bila sinyal terputus.</p>
      </div>

      {!hydrated ? (
        <Skeleton className="h-[200px] w-full" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-small">
            <thead>
              <tr className="border-b border-n-100 text-caption font-semibold text-n-500">
                <th className="py-2.5 pr-4 text-left">Waktu</th>
                <th className="px-4 py-2.5 text-left">Node</th>
                <th className="px-4 py-2.5 text-right">Bacaan</th>
                <th className="py-2.5 pl-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-n-100">
              {liveFeed.length > 0
                ? liveFeed.map((e) => {
                    const pt = getPoint(e.nodeId ?? "");
                    const unit = pt?.kind === "rob" ? "cm" : "m³/jam";
                    return (
                      <tr key={e.seq} className="h-11 text-n-700">
                        <td className="pr-4 whitespace-nowrap tabular-nums text-n-500">{fmtClock(e.measuredAt ?? e.at)} WIB</td>
                        <td className="px-4 font-semibold whitespace-nowrap text-n-900">{e.nodeId}</td>
                        <td className="px-4 text-right whitespace-nowrap tabular-nums">
                          {e.value !== undefined ? `${fmtNum(e.value)} ${unit}` : "-"}
                        </td>
                        <td className="pl-4 text-right whitespace-nowrap">
                          {e.kind === "failed" ? (
                            <Badge tone="warn">Buffer lokal</Badge>
                          ) : e.kind === "resent" ? (
                            <Badge>Kirim ulang</Badge>
                          ) : (
                            <Badge tone="ok">Terkirim</Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })
                : fallback.map((r) => {
                    const pt = getPoint(r.pointId);
                    const unit = pt?.kind === "rob" ? "cm" : "m³/jam";
                    return (
                      <tr key={r.pointId} className="h-11 text-n-700">
                        <td className="pr-4 whitespace-nowrap tabular-nums text-n-500">{fmtClock(r.measuredAt)} WIB</td>
                        <td className="px-4 font-semibold whitespace-nowrap text-n-900">{r.pointId}</td>
                        <td className="px-4 text-right whitespace-nowrap tabular-nums">{`${fmtNum(r.value)} ${unit}`}</td>
                        <td className="pl-4 text-right whitespace-nowrap">
                          <Badge tone="ok">Terkirim</Badge>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function CitizenPreview() {
  const hydrated = useHydrated();
  const reports = useDemoStore((s) => s.reports);
  const [filter, setFilter] = useState<"pending" | "verified">("verified");

  const active = reports.filter((r) => r.status === filter).sort((a, b) => b.submittedAt - a.submittedAt)[0] ?? reports[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-heading text-[18px] leading-6 font-bold text-n-900 sm:text-[20px]">Verifikasi Laporan Warga</h3>
          <p className="mt-1 text-small text-n-500">Laporan genangan warga tampil di peta setelah diperiksa petugas.</p>
        </div>
        <Segmented<"pending" | "verified">
          label="Status laporan"
          value={filter}
          onChange={setFilter}
          items={[
            { key: "pending", label: "Menunggu" },
            { key: "verified", label: "Terverifikasi" },
          ]}
        />
      </div>

      {!hydrated ? (
        <Skeleton className="h-[140px] w-full" />
      ) : active ? (
        <div className="border-t border-n-100 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-heading text-[16px] font-semibold text-n-900 tabular-nums">
              {active.id} <span className="font-normal text-n-500">({active.kawasan ?? "Pesisir Semarang"})</span>
            </p>
            <ReportStatusBadge status={active.status} />
          </div>
          <p className="mt-3 max-w-2xl text-body leading-7 text-n-700">{active.description}</p>
        </div>
      ) : (
        <p className="text-small text-n-500">Belum ada laporan pada status ini.</p>
      )}
    </div>
  );
}

export function InteractiveFeatures() {
  const [active, setActive] = useState<FeatureKey>("air-tanah");

  return (
    <RevealSection id="fitur" ariaLabelledBy="fitur-heading" className="mx-auto max-w-[1680px] scroll-mt-24 px-4 py-14 sm:px-6 sm:py-20 lg:px-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h2 id="fitur-heading" className="font-heading text-[26px] leading-8 font-bold tracking-[-0.02em] text-n-900 sm:text-[36px] sm:leading-[42px]">
          Fitur Utama
        </h2>

        <div role="tablist" aria-label="Fitur Utama Pantau Pesisir" className="inline-flex w-full overflow-x-auto rounded-xl bg-white/85 p-1 shadow-card [scrollbar-width:none] sm:w-auto">
          {TABS.map((t) => {
            const isSelected = active === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActive(t.key)}
                className={cn(
                  "h-10 flex-1 shrink-0 rounded-lg px-2.5 text-[12px] font-semibold whitespace-nowrap transition-[background-color,color,box-shadow] duration-150 sm:flex-initial sm:px-4 sm:text-small",
                  isSelected ? "bg-primary text-white shadow-btn" : "text-n-500 hover:text-n-900",
                )}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div role="tabpanel" className="mt-6 rounded-2xl bg-white p-5 shadow-float sm:p-8">
        <div key={active} className="animate-fade-up">
          {active === "air-tanah" && <WellPreview />}
          {active === "rob" && <RobPreview />}
          {active === "lorawan" && <LoraPreview />}
          {active === "warga" && <CitizenPreview />}
        </div>
      </div>
    </RevealSection>
  );
}
