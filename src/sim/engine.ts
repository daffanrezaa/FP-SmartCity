// Simulator engine. One base tick = 5 simulated minutes (see BASE_TICK_MS).
// Per tick, each node may wake, measure (F1), uplink via gateway (F2) → ChirpStack (F3)
// → Mosquitto (F4) → ThingsBoard/DB (F5); the platform checks thresholds and raises
// alarms + notification previews (F6); stored data is then served via API to dashboard/portal (F7). Inactive detection: no data > 2 × interval.
import { NODE_IDS, WELLS, getPoint } from "@/lib/data/points";
import { robLevel, wellDebit } from "@/lib/data/synthetic";
import { fmtClock, fmtNum } from "@/lib/format";
import type { Alarm, AlarmType, MonitoringPoint, NodeRuntime, Reading } from "@/lib/types";
import { type DemoData, RECENT_READINGS_CAP, useDemoStore } from "@/store/demo-store";
import { currentValue, todayVolume } from "@/store/selectors";
import { type Hop, type PacketEvent, SIM_MINUTES_PER_TICK, useSimStore } from "@/store/sim-store";
import type { Toast } from "@/store/ui-store";

const UPLINK_HOPS: Hop[] = ["F1", "F2", "F3", "F4", "F5"];

export interface TickResult {
  events: Omit<PacketEvent, "seq">[];
  /** Alarm/info toasts; the runner shows them only to internal roles. */
  toasts: Omit<Toast, "id">[];
}

export function intervalTicks(s: DemoData, nodeId: string): number {
  return Math.max(1, Math.round((s.settings.intervals[nodeId] ?? 15) / SIM_MINUTES_PER_TICK));
}

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

/** Working copy so a tick is applied as a single store update. */
function cloneWorking(s: DemoData): DemoData {
  return {
    ...s,
    telemetry: { latest: { ...s.telemetry.latest }, recent: [...s.telemetry.recent] },
    outages: [...s.outages],
    nodes: Object.fromEntries(Object.entries(s.nodes).map(([k, v]) => [k, { ...v, queue: [...v.queue] }])),
    alarms: [...s.alarms],
    notifications: [...s.notifications],
    settings: { ...s.settings, intervals: { ...s.settings.intervals }, downlinks: { ...s.settings.downlinks } },
  };
}

function hasOpen(w: DemoData, pointId: string, type: AlarmType) {
  return w.alarms.some((a) => a.pointId === pointId && a.type === type && a.status !== "resolved");
}

function openAlarm(w: DemoData, fields: Omit<Alarm, "id" | "status">): Alarm {
  const alarm: Alarm = { ...fields, id: `ALM-${String(w.nextAlarmNo).padStart(4, "0")}`, status: "active" };
  w.nextAlarmNo += 1;
  w.alarms = [alarm, ...w.alarms];
  w.notifications = [{ id: `NT-${alarm.id}`, alarmId: alarm.id, createdAt: alarm.startedAt, channels: ["telegram", "email"] }, ...w.notifications];
  return alarm;
}

function resolveAlarms(w: DemoData, pointId: string, type: AlarmType, now: number) {
  w.alarms = w.alarms.map((a) => (a.pointId === pointId && a.type === type && a.status !== "resolved" ? { ...a, status: "resolved", resolvedAt: now } : a));
}

function storeReading(w: DemoData, r: Reading) {
  const prev = w.telemetry.latest[r.pointId];
  if (!prev || prev.measuredAt <= r.measuredAt) w.telemetry.latest[r.pointId] = r;
  w.telemetry.recent = [r, ...w.telemetry.recent].slice(0, RECENT_READINGS_CAP);
}

export function thresholdToast(p: MonitoringPoint, value: number, threshold: number, alarmId: string): Omit<Toast, "id"> {
  const description =
    p.kind === "well"
      ? `${p.id} melewati kuota harian (${fmtNum(value)} / ${fmtNum(threshold)} m³).`
      : `${p.id} mencapai ${fmtNum(value)} cm (ambang ${fmtNum(threshold)} cm).`;
  return { tone: "danger", title: "Melewati ambang", description, action: { label: "Lihat alarm", href: `/alarm?id=${alarmId}` } };
}

/** Compare current value against the admin threshold; open/resolve threshold alarms. */
export function evaluateThreshold(w: DemoData, pointId: string, now: number, toasts: TickResult["toasts"]): Alarm | undefined {
  const p = getPoint(pointId);
  const threshold = w.settings.thresholds[pointId];
  const value = currentValue(w, pointId, now);
  if (!p || threshold === undefined || value === undefined) return;
  if (value > threshold) {
    if (hasOpen(w, pointId, "threshold")) return;
    const alarm = openAlarm(w, { pointId, type: "threshold", startedAt: now, value: round1(value), threshold });
    toasts.push(thresholdToast(p, value, threshold, alarm.id));
    return alarm;
  }
  resolveAlarms(w, pointId, "threshold", now);
}

function measure(w: DemoData, p: MonitoringPoint, rt: NodeRuntime, now: number): Reading {
  rt.battery = Math.max(5, rt.battery - (Math.random() < 0.02 ? 1 : 0));
  return {
    pointId: p.id,
    measuredAt: now,
    receivedAt: now,
    value: round1(p.kind === "well" ? wellDebit(p, now) : robLevel(p, now)),
    todayVolume: p.kind === "well" ? round1(todayVolume(w, p, now)) : undefined,
    battery: rt.battery,
    rssi: Math.round(-96 - Math.random() * 20),
    snr: round1(3 + Math.random() * 6),
    source: "sensor",
  };
}

/** Pure-ish tick over a working copy; returns the new data plus events/toasts. */
export function computeTick(s: DemoData, now: number): { next: DemoData } & TickResult {
  const w = cloneWorking(s);
  const events: TickResult["events"] = [];
  const toasts: TickResult["toasts"] = [];

  for (const id of NODE_IDS) {
    const p = getPoint(id)!;
    const rt = w.nodes[id];
    if (!rt) continue;
    const gatewayId = p.gatewayId;
    const every = intervalTicks(w, id);
    rt.ticksSinceSeen += 1;
    rt.ticksToNext -= 1;

    if (rt.ticksToNext <= 0) {
      if (rt.stopped) {
        rt.ticksToNext = every;
        const dl = w.settings.downlinks[id];
        if (dl?.status === "queued") w.settings.downlinks[id] = { ...dl, status: "failed", doneAt: now };
      } else {
        const reading = measure(w, p, rt, now);
        const base = { nodeId: id, gatewayId, battery: reading.battery, rssi: reading.rssi, snr: reading.snr };

        if (rt.failRemaining > 0) {
          // Uplink lost at F2 — keep reading in node buffer, retry next base tick.
          rt.failRemaining -= 1;
          rt.queue.push(reading);
          rt.ticksToNext = 1;
          events.push({ ...base, at: now, kind: "failed", hops: ["F1", "F2"], measuredAt: reading.measuredAt, value: reading.value });
        } else {
          if (rt.queue.length) {
            for (const q of rt.queue) {
              storeReading(w, { ...q, receivedAt: now, source: "resent" });
              events.push({ ...base, at: now, kind: "resent", hops: ["F2", "F3", "F4", "F5", "F7"], measuredAt: q.measuredAt, value: q.value });
            }
            toasts.push({ tone: "success", title: "Data terkirim ulang", description: `${id} mengirim ${rt.queue.length} paket tersimpan.` });
            rt.queue = [];
          }
          storeReading(w, reading);
          rt.lastSeenAt = now;
          rt.ticksSinceSeen = 0;
          rt.ticksToNext = every;

          if (hasOpen(w, id, "offline")) {
            resolveAlarms(w, id, "offline", now);
            w.outages = w.outages.map((o) => (o.pointId === id && o.to === undefined ? { ...o, to: now } : o));
          }

          const ev: Omit<PacketEvent, "seq"> = { ...base, at: now, kind: "uplink", hops: [...UPLINK_HOPS], measuredAt: now, value: reading.value };
          const alarm = evaluateThreshold(w, id, now, toasts);
          if (alarm) {
            ev.alarmId = alarm.id;
            ev.hops.push("F6");
          }
          // F7: stored data is served to dashboard/portal via the API (HTTPS).
          ev.hops.push("F7");
          events.push(ev);

          // Class A downlink: delivered in the receive window after an uplink (F9).
          const dl = w.settings.downlinks[id];
          if (dl?.status === "queued") {
            w.settings.intervals[id] = dl.interval;
            w.settings.downlinks[id] = { ...dl, status: "sent", doneAt: now };
            rt.ticksToNext = intervalTicks(w, id);
            events.push({ at: now, kind: "downlink", hops: ["F9"], nodeId: id, gatewayId, label: `Interval ${dl.interval} menit` });
          }
        }
      }
    }

    if (rt.ticksSinceSeen > 2 * intervalTicks(w, id) && !hasOpen(w, id, "offline")) {
      const alarm = openAlarm(w, { pointId: id, type: "offline", startedAt: now, lastSeenAt: rt.lastSeenAt });
      w.outages = [...w.outages, { pointId: id, from: rt.lastSeenAt }];
      events.push({ at: now, kind: "alarm", hops: ["F6"], nodeId: id, alarmId: alarm.id, label: "Sensor tidak aktif" });
      toasts.push({
        tone: "offline",
        title: "Sensor tidak aktif",
        description: `${id} tidak mengirim data sejak ${fmtClock(rt.lastSeenAt)} WIB.`,
        action: { label: "Lihat alarm", href: `/alarm?id=${alarm.id}` },
      });
    }
  }

  // Manual-only wells have no node: re-check against manual entries every tick.
  for (const wl of WELLS.filter((x) => !x.hasSensor)) evaluateThreshold(w, wl.id, now, toasts);

  return { next: w, events, toasts };
}

/** Run one tick against the live stores. */
export function runTick(now = Date.now()): TickResult {
  const s = useDemoStore.getState();
  const { next, events, toasts } = computeTick(s, now);
  useDemoStore.setState({
    telemetry: next.telemetry,
    outages: next.outages,
    nodes: next.nodes,
    alarms: next.alarms,
    notifications: next.notifications,
    nextAlarmNo: next.nextAlarmNo,
    settings: next.settings,
  });
  const sim = useSimStore.getState();
  if (events.length) sim.logEvents(events);
  useSimStore.setState({ tickCount: sim.tickCount + 1 });
  return { events, toasts };
}
