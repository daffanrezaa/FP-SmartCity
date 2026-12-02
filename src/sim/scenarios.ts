// Demo scenario triggers (spec §5). Call from /simulasi (admin only).
import { WELLS } from "@/lib/data/points";
import { wellVolumeToday } from "@/lib/data/synthetic";
import { dateKey } from "@/lib/format";
import type { NodeRuntime } from "@/lib/types";
import { useDemoStore } from "@/store/demo-store";
import { useSimStore } from "@/store/sim-store";

function patchNode(nodeId: string, fn: (rt: NodeRuntime) => Partial<NodeRuntime>) {
  useDemoStore.getState().patch((s) => {
    const rt = s.nodes[nodeId];
    if (!rt) return {};
    return { nodes: { ...s.nodes, [nodeId]: { ...rt, ...fn(rt) } } };
  });
}

/** (a) Push a well's volume today to ~110 % of its quota; alarm fires on its next uplink (next tick). */
export function triggerWellExceed(wellId: string, ratio = 1.1) {
  const well = WELLS.find((w) => w.id === wellId && w.hasSensor);
  if (!well) return;
  const now = Date.now();
  useDemoStore.getState().patch((s) => {
    const quota = s.settings.thresholds[wellId];
    const extra = Math.max(0, quota * ratio - wellVolumeToday(well, now));
    return { volumeBoost: { ...s.volumeBoost, [wellId]: { date: dateKey(now), extra } } };
  });
  patchNode(wellId, () => ({ ticksToNext: 1, stopped: false }));
}

/** (b) Node stops sending. "Tidak aktif" alarm after > 2 × interval. */
export function stopNode(nodeId: string) {
  patchNode(nodeId, () => ({ stopped: true }));
}

/** (b) Bring a stopped node back; it sends on the next tick and the alarm resolves. */
export function reactivateNode(nodeId: string) {
  patchNode(nodeId, () => ({ stopped: false, ticksToNext: 1 }));
}

/** (c) Next `attempts` uplinks fail at F2 (retry each base tick), then store-and-forward resends. */
export function failNodeUplinks(nodeId: string, attempts = 3) {
  patchNode(nodeId, () => ({ failRemaining: attempts, ticksToNext: 1, stopped: false }));
}

/** Reset all demo data + packet log. Session is kept. */
export function resetDemo() {
  useDemoStore.getState().resetDemo();
  useSimStore.getState().clearLog();
}
