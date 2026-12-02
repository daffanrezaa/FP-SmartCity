// Initial demo state (reports, manual entries, alarms, node runtime).
// Built relative to `now` so the demo always looks current; values are deterministic.
import { dateKey, startOfDayWib, yymmdd } from "../format";
import { noise } from "../random";
import type { Alarm, CitizenReport, ManualEntry, NodeRuntime, NotificationEntry } from "../types";
import { INITIAL_INTERVALS, NODE_IDS, WELLS } from "./points";

const HOUR = 3600_000;
const DAY = 24 * HOUR;

export interface Outage {
  pointId: string;
  from: number;
  to?: number;
}

export function seedReports(now: number): CitizenReport[] {
  const today = startOfDayWib(now);
  const at = (dayOffset: number, hour: number, min = 0) => today - dayOffset * DAY + hour * HOUR + min * 60_000;
  const id = (t: number, n: number) => `LP-${yymmdd(t)}-${String(n).padStart(3, "0")}`;
  const r = (
    submittedAt: number,
    n: number,
    rest: Omit<CitizenReport, "id" | "submittedAt">,
  ): CitizenReport => ({ id: id(submittedAt, n), submittedAt, ...rest });

  return [
    r(at(3, 17, 20), 1, {
      occurredAt: at(3, 16, 50), lon: 110.4389, lat: -6.9489, kawasan: "Tambak Lorok",
      description: "Air masuk ke jalan kampung setinggi mata kaki saat pasang sore.",
      status: "verified", reviewedAt: at(3, 18, 5), reviewedBy: "Petugas ESDM", note: "Sesuai data sensor ROB-01.",
    }),
    r(at(2, 7, 45), 1, {
      occurredAt: at(2, 6, 30), lon: 110.4185, lat: -6.9572, kawasan: "Bandarharjo",
      description: "Genangan di depan pasar, kendaraan roda dua sulit lewat.",
      status: "verified", reviewedAt: at(2, 9, 10), reviewedBy: "Petugas Pemkot", note: "Dicek lapangan, genangan sekitar 20 cm.",
    }),
    r(at(1, 18, 2), 1, {
      occurredAt: at(1, 17, 30), lon: 110.4631, lat: -6.9563, kawasan: "Terboyo/Genuk",
      description: "Jalan akses kawasan industri tergenang di dua titik.",
      status: "verified", reviewedAt: at(1, 19, 0), reviewedBy: "Petugas ESDM", note: "Sesuai data sensor ROB-05.",
    }),
    r(at(1, 20, 15), 2, {
      occurredAt: at(1, 19, 40), lon: 110.4218, lat: -6.9418, kawasan: "Tanjung Emas",
      description: "Ada genangan di area dalam pelabuhan.",
      status: "rejected", reviewedAt: at(1, 21, 0), reviewedBy: "Petugas ESDM", note: "Lokasi berada di area tertutup, tidak dapat dikonfirmasi.",
    }),
    r(Math.min(now - 40 * 60_000, at(0, 13, 5)), 1, {
      occurredAt: Math.min(now - 70 * 60_000, at(0, 12, 40)), lon: 110.4412, lat: -6.9505, kawasan: "Tambak Lorok",
      description: "Air laut naik ke halaman rumah warga di gang dekat dermaga perahu.",
      status: "pending",
    }),
    r(Math.min(now - 12 * 60_000, at(0, 14, 0)), 2, {
      occurredAt: Math.min(now - 30 * 60_000, at(0, 13, 30)), lon: 110.4206, lat: -6.9553, kawasan: "Bandarharjo",
      description: "Saluran meluap, air menggenang di jalan depan sekolah.",
      status: "pending",
    }),
  ];
}

/** Manual entries for wells without sensor (SMR-11, SMR-12), last 7 days. */
export function seedManualEntries(now: number): ManualEntry[] {
  const out: ManualEntry[] = [];
  const today = startOfDayWib(now);
  for (const w of WELLS.filter((x) => !x.hasSensor)) {
    for (let d = 7; d >= 1; d--) {
      const day = today - d * DAY;
      const volume = Math.round(w.baseDebit * 18 * (0.85 + 0.3 * noise(`${w.id}:manual`, d)));
      out.push({
        id: `MI-${w.id}-${dateKey(day)}`,
        wellId: w.id,
        date: dateKey(day),
        time: "16.00",
        volume,
        note: "",
        officer: "Petugas ESDM",
        createdAt: day + 16 * HOUR + 15 * 60_000,
      });
    }
  }
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

export interface SeedAlarms {
  alarms: Alarm[];
  notifications: NotificationEntry[];
  outages: Outage[];
  nextAlarmNo: number;
}

/** A few past alarms plus SMR-09 inactive since 3 hours ago. */
export function seedAlarms(now: number): SeedAlarms {
  const today = startOfDayWib(now);
  const smr09Last = now - 3 * HOUR;
  const alarms: Alarm[] = [
    { id: "ALM-0001", pointId: "SMR-04", type: "threshold", status: "resolved", startedAt: today - 3 * DAY + 19 * HOUR, value: 1012, threshold: 1000, acknowledgedAt: today - 3 * DAY + 19.5 * HOUR, acknowledgedBy: "Petugas ESDM", resolvedAt: today - 2 * DAY },
    { id: "ALM-0002", pointId: "ROB-01", type: "threshold", status: "resolved", startedAt: today - DAY + 17 * HOUR, value: 124, threshold: 120, acknowledgedAt: today - DAY + 17.2 * HOUR, acknowledgedBy: "Petugas Pemkot", resolvedAt: today - DAY + 18.5 * HOUR },
    { id: "ALM-0003", pointId: "SMR-09", type: "offline", status: "active", startedAt: smr09Last + 60 * 60_000, lastSeenAt: smr09Last },
  ];
  return {
    alarms,
    notifications: alarms.map((a, i) => ({ id: `NT-${i + 1}`, alarmId: a.id, createdAt: a.startedAt, channels: ["telegram", "email"] })),
    outages: [{ pointId: "SMR-09", from: smr09Last }],
    nextAlarmNo: 4,
  };
}

/** Initial runtime for every node; SMR-09 starts stopped (inactive). */
export function seedNodeRuntime(now: number): Record<string, NodeRuntime> {
  const out: Record<string, NodeRuntime> = {};
  NODE_IDS.forEach((id, i) => {
    const ticks = INITIAL_INTERVALS[id] / 5;
    const stopped = id === "SMR-09";
    out[id] = {
      lastSeenAt: stopped ? now - 3 * HOUR : now,
      ticksSinceSeen: 0,
      // Stagger first transmissions so packets do not arrive all at once.
      ticksToNext: 1 + (i % ticks),
      battery: Math.round(70 + 28 * noise(`${id}:batt`, 0)),
      stopped,
      failRemaining: 0,
      queue: [],
    };
  });
  return out;
}
