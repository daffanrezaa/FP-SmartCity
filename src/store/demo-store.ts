"use client";
// Persisted demo state (localStorage "pp-demo"). Everything that must survive a reload
// during a demo lives here: telemetry, alarms, reports, manual input, settings, imports.
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { INITIAL_ROB_AREAS, INITIAL_SUBSIDENCE_AREAS } from "@/lib/data/areas";
import { INITIAL_INTERVALS, INITIAL_THRESHOLDS, NODE_IDS, getPoint } from "@/lib/data/points";
import { type Outage, seedAlarms, seedManualEntries, seedNodeRuntime, seedReports } from "@/lib/data/seed";
import { robLevel, wellDebit, wellVolumeToday } from "@/lib/data/synthetic";
import { INITIAL_USERS } from "@/lib/data/users";
import { yymmdd } from "@/lib/format";
import type {
  Alarm,
  AreaCollection,
  CitizenReport,
  DemoUser,
  Downlink,
  ImportRecord,
  IntervalMinutes,
  ManualEntry,
  NodeRuntime,
  NotificationEntry,
  Reading,
  TidePoint,
} from "@/lib/types";

export const RECENT_READINGS_CAP = 300;

export interface DemoData {
  /** Epoch ms when this demo dataset was created (reset). */
  createdAt: number;
  telemetry: {
    /** Last stored reading per point. */
    latest: Record<string, Reading>;
    /** Most recent stored readings, newest first (capped). */
    recent: Reading[];
  };
  /** Data gaps per point (node inactive) — used to break chart lines. */
  outages: Outage[];
  /** Scenario (a): extra volume added to a well for a given WIB date. */
  volumeBoost: Record<string, { date: string; extra: number }>;
  nodes: Record<string, NodeRuntime>;
  alarms: Alarm[];
  notifications: NotificationEntry[];
  nextAlarmNo: number;
  reports: CitizenReport[];
  manualEntries: ManualEntry[];
  settings: {
    thresholds: Record<string, number>;
    intervals: Record<string, IntervalMinutes>;
    downlinks: Record<string, Downlink>;
  };
  imports: {
    robAreas: AreaCollection;
    subsidenceAreas: AreaCollection;
    /** null = use the built-in illustrative series. */
    tide: TidePoint[] | null;
    history: ImportRecord[];
  };
  users: DemoUser[];
}

export function createInitialDemoData(now: number): DemoData {
  const seeded = seedAlarms(now);
  const nodes = seedNodeRuntime(now);
  const latest: Record<string, Reading> = {};
  for (const id of NODE_IDS) {
    const p = getPoint(id)!;
    const rt = nodes[id];
    const t = rt.lastSeenAt;
    latest[id] = {
      pointId: id,
      measuredAt: t,
      receivedAt: t,
      value: p.kind === "well" ? wellDebit(p, t) : robLevel(p, t),
      todayVolume: p.kind === "well" ? wellVolumeToday(p, t) : undefined,
      battery: rt.battery,
      rssi: -104,
      snr: 6.5,
      source: "sensor",
    };
  }
  return {
    createdAt: now,
    telemetry: { latest, recent: [] },
    outages: seeded.outages,
    volumeBoost: {},
    nodes,
    alarms: seeded.alarms,
    notifications: seeded.notifications,
    nextAlarmNo: seeded.nextAlarmNo,
    reports: seedReports(now),
    manualEntries: seedManualEntries(now),
    settings: { thresholds: { ...INITIAL_THRESHOLDS }, intervals: { ...INITIAL_INTERVALS }, downlinks: {} },
    imports: { robAreas: INITIAL_ROB_AREAS, subsidenceAreas: INITIAL_SUBSIDENCE_AREAS, tide: null, history: [] },
    users: INITIAL_USERS,
  };
}

export interface DemoActions {
  /** Low-level patch used by the simulator engine. */
  patch: (fn: (s: DemoData) => Partial<DemoData>) => void;
  resetDemo: () => void;

  acknowledgeAlarm: (alarmId: string, by: string) => void;

  /** Returns the new report ID (LP-yymmdd-nnn). */
  submitReport: (r: Omit<CitizenReport, "id" | "submittedAt" | "status">) => string;
  reviewReport: (id: string, decision: "verified" | "rejected", note: string, by: string) => void;

  addManualEntry: (e: Omit<ManualEntry, "id" | "createdAt">) => ManualEntry;

  setThresholds: (values: Record<string, number>) => void;
  queueDownlink: (nodeId: string, interval: IntervalMinutes) => void;

  applyAreaImport: (kind: "area-rob" | "area-subsidence", areas: AreaCollection, meta: Omit<ImportRecord, "id" | "at" | "kind" | "count">) => void;
  applyTideImport: (tide: TidePoint[], meta: Omit<ImportRecord, "id" | "at" | "kind" | "count">) => void;

  upsertUser: (u: DemoUser) => void;
}

export type DemoState = DemoData & DemoActions;

export const useDemoStore = create<DemoState>()(
  persist(
    (set, get) => ({
      ...createInitialDemoData(Date.now()),

      patch: (fn) => set((s) => fn(s)),

      resetDemo: () => set(createInitialDemoData(Date.now())),

      acknowledgeAlarm: (alarmId, by) =>
        set((s) => ({
          alarms: s.alarms.map((a) =>
            a.id === alarmId && a.status === "active" ? { ...a, status: "acknowledged", acknowledgedAt: Date.now(), acknowledgedBy: by } : a,
          ),
        })),

      submitReport: (r) => {
        const now = Date.now();
        const prefix = `LP-${yymmdd(now)}-`;
        const n = get().reports.filter((x) => x.id.startsWith(prefix)).length + 1;
        const id = `${prefix}${String(n).padStart(3, "0")}`;
        set((s) => ({ reports: [{ ...r, id, submittedAt: now, status: "pending" }, ...s.reports] }));
        return id;
      },

      reviewReport: (id, decision, note, by) =>
        set((s) => ({
          reports: s.reports.map((r) =>
            r.id === id && r.status === "pending" ? { ...r, status: decision, note, reviewedBy: by, reviewedAt: Date.now() } : r,
          ),
        })),

      addManualEntry: (e) => {
        const entry: ManualEntry = { ...e, id: `MI-${Date.now()}`, createdAt: Date.now() };
        set((s) => ({ manualEntries: [entry, ...s.manualEntries] }));
        return entry;
      },

      setThresholds: (values) => set((s) => ({ settings: { ...s.settings, thresholds: { ...s.settings.thresholds, ...values } } })),

      queueDownlink: (nodeId, interval) =>
        set((s) => ({
          settings: {
            ...s.settings,
            downlinks: { ...s.settings.downlinks, [nodeId]: { nodeId, interval, status: "queued", requestedAt: Date.now() } },
          },
        })),

      applyAreaImport: (kind, areas, meta) =>
        set((s) => ({
          imports: {
            ...s.imports,
            ...(kind === "area-rob" ? { robAreas: areas } : { subsidenceAreas: areas }),
            history: [{ ...meta, id: `IMP-${Date.now()}`, at: Date.now(), kind, count: areas.features.length }, ...s.imports.history],
          },
        })),

      applyTideImport: (tide, meta) =>
        set((s) => ({
          imports: {
            ...s.imports,
            tide,
            history: [{ ...meta, id: `IMP-${Date.now()}`, at: Date.now(), kind: "tide-csv", count: tide.length }, ...s.imports.history],
          },
        })),

      upsertUser: (u) =>
        set((s) => ({ users: s.users.some((x) => x.id === u.id) ? s.users.map((x) => (x.id === u.id ? u : x)) : [...s.users, u] })),
    }),
    {
      name: "pp-demo",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      migrate: (persisted, version) => {
        const st = persisted as (DemoData & DemoActions) | undefined;
        if (!st) return st as unknown as DemoData & DemoActions;
        // Upgrade old boxy 4-corner default polygons to smooth circular radius zones unless custom GeoJSON was imported.
        if (version < 2 && st.imports && (!st.imports.history || st.imports.history.length === 0)) {
          return {
            ...st,
            imports: {
              ...st.imports,
              robAreas: INITIAL_ROB_AREAS,
              subsidenceAreas: INITIAL_SUBSIDENCE_AREAS,
            },
          };
        }
        return st;
      },
    },
  ),
);

