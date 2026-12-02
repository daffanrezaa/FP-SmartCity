"use client";
// KF-06 public: rob status per kawasan from rob sensors only (no wells/company data).
import Link from "next/link";
import { Banner, PageHeader, Skeleton, StatusBadge, buttonClass } from "@/components/ui";
import { KAWASAN_LIST, ROB_SENSORS } from "@/lib/data/points";
import { fmtClock, fmtNum } from "@/lib/format";
import { useNow } from "@/lib/hooks/useNow";
import { STATUS_RANK } from "@/lib/status";
import type { Status } from "@/lib/types";
import { useDemoStore } from "@/store/demo-store";
import { pointStatus } from "@/store/selectors";
import { useHydrated } from "@/store/hydration";

export default function PublikPage() {
  const hydrated = useHydrated();
  const now = useNow();
  const latest = useDemoStore((s) => s.telemetry.latest);
  useDemoStore((s) => s.alarms);
  useDemoStore((s) => s.settings.thresholds);
  const s = useDemoStore.getState();

  const rows = KAWASAN_LIST.map((k) => {
    const sensors = ROB_SENSORS.filter((r) => r.kawasan === k).map((r) => ({
      id: r.id,
      status: pointStatus(s, r.id, now),
      level: latest[r.id]?.value,
      threshold: s.settings.thresholds[r.id],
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

  const updated = Math.max(0, ...rows.map((r) => r.lastAt));

  return (
    <>
      <PageHeader title="Status rob per kawasan" description={hydrated && updated ? `Diperbarui ${fmtClock(updated)} WIB` : undefined} />
      <Banner>Level diukur sensor rob. Laporan warga bukan data resmi.</Banner>
      <ul className="mt-4 space-y-3">
        {!hydrated
          ? [0, 1, 2, 3].map((i) => (
              <li key={i}>
                <Skeleton className="h-[92px] w-full" />
              </li>
            ))
          : rows.map((r) => (
              <li key={r.kawasan} className="rounded-xl border border-n-200 bg-n-0 p-4 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-heading text-[15px] leading-5 font-semibold text-n-900">{r.kawasan}</h2>
                  <StatusBadge status={r.status} publicLabel variant="dot" />
                </div>
                {r.top ? (
                  <p className="mt-1 text-body text-n-700 tabular-nums">
                    <span className="text-metric text-n-900">{fmtNum(r.top.level ?? 0)}</span> cm
                    {r.top.threshold !== undefined && <span className="text-n-500"> (ambang {fmtNum(r.top.threshold)} cm)</span>}
                  </p>
                ) : (
                  <p className="mt-1 text-body text-n-500">Data sensor belum tersedia.</p>
                )}
                <p className="mt-1 text-caption text-n-500 tabular-nums">
                  {r.sensors.map((x) => x.id).join(", ")}
                  {r.lastAt ? ` · ${fmtClock(r.lastAt)} WIB` : ""}
                </p>
              </li>
            ))}
      </ul>
      <Link href="/publik/lapor" className={buttonClass("primary", "lg", "mt-4 w-full")}>
        Lapor genangan
      </Link>
    </>
  );
}
