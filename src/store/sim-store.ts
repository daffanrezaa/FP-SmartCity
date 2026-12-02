"use client";
// Simulator runtime state (not persisted): running/speed and the packet event log
// that /simulasi animates (F1–F9).
import { create } from "zustand";

export type Hop = "F1" | "F2" | "F3" | "F4" | "F5" | "F6" | "F7" | "F8" | "F9";

export type PacketKind =
  /** Normal uplink delivered and stored. */
  | "uplink"
  /** Uplink failed at F2; reading kept in the node queue. */
  | "failed"
  /** Store-and-forward: buffered reading delivered later. */
  | "resent"
  /** F9 downlink (interval change) delivered to node. */
  | "downlink"
  /** F8 citizen report submitted via portal. */
  | "report"
  /** F6 only: platform raised an alarm without a packet (sensor inactive). */
  | "alarm";

export interface PacketEvent {
  seq: number;
  /** Real time the event happened. */
  at: number;
  kind: PacketKind;
  /** Hops this packet travels, in order. Failed packets stop at F2. */
  hops: Hop[];
  nodeId?: string;
  gatewayId?: string;
  measuredAt?: number;
  value?: number;
  battery?: number;
  rssi?: number;
  snr?: number;
  /** Set when this packet triggered a new alarm (F6 notification). */
  alarmId?: string;
  /** Free label, e.g. report ID or downlink interval. */
  label?: string;
}

export const PACKET_LOG_CAP = 200;
/** One base tick = 5 simulated minutes. 15-min nodes send every 3 ticks (≈ 5 s at 1×). */
export const BASE_TICK_MS = 5000 / 3;
export const SIM_MINUTES_PER_TICK = 5;

export type SimSpeed = 1 | 2 | 4;

interface SimState {
  running: boolean;
  speed: SimSpeed;
  tickCount: number;
  /** Newest first. */
  log: PacketEvent[];
  setRunning: (running: boolean) => void;
  setSpeed: (speed: SimSpeed) => void;
  logEvents: (events: Omit<PacketEvent, "seq">[]) => void;
  clearLog: () => void;
}

let seq = 0;

export const useSimStore = create<SimState>()((set) => ({
  running: true,
  speed: 1,
  tickCount: 0,
  log: [],
  setRunning: (running) => set({ running }),
  setSpeed: (speed) => set({ speed }),
  logEvents: (events) =>
    set((s) => ({
      log: [...events.map((e) => ({ ...e, seq: ++seq })).reverse(), ...s.log].slice(0, PACKET_LOG_CAP),
    })),
  clearLog: () => set({ log: [], tickCount: 0 }),
}));
