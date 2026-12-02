"use client";
// Animated F1–F9 data-flow diagram (design.md §3.6). Each new PacketEvent travels its `hops`.
import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Bell, Braces, Cpu, Database, Gauge, Monitor, RadioTower, Server, User, UserCog } from "lucide-react";
import { C } from "@/components/charts/theme";
import { NODE_IDS } from "@/lib/data/points";
import { useDemoStore } from "@/store/demo-store";
import { type Hop, type PacketEvent, type PacketKind, useSimStore } from "@/store/sim-store";

type Pt = [number, number];
const W = 130;
const H = 48;

interface Box {
  key: string;
  x: number;
  y: number;
  title: string;
  sub?: string;
  icon: LucideIcon;
}

const BOXES: Box[] = [
  { key: "sensor", x: 20, y: 30, title: "Sensor", sub: "Flow meter / level", icon: Gauge },
  { key: "node", x: 260, y: 30, title: "Node", icon: Cpu },
  { key: "gw", x: 500, y: 30, title: "Gateway", sub: "LoRaWAN", icon: RadioTower },
  { key: "cs", x: 740, y: 30, title: "ChirpStack", sub: "Network server", icon: Server },
  { key: "mq", x: 980, y: 30, title: "Mosquitto", sub: "Broker MQTT", icon: Server },
  { key: "admin", x: 20, y: 160, title: "Admin", icon: UserCog },
  { key: "portal", x: 500, y: 160, title: "Dashboard/Portal", icon: Monitor },
  { key: "api", x: 740, y: 160, title: "API", icon: Braces },
  { key: "tb", x: 980, y: 160, title: "ThingsBoard", sub: "TimescaleDB/PostGIS", icon: Database },
  { key: "warga", x: 20, y: 290, title: "Warga", icon: User },
  { key: "notif", x: 980, y: 290, title: "Notifikasi", sub: "Telegram / email", icon: Bell },
];

/** Polylines per hop (direction of travel) + label position + protocol text. */
const EDGES: Record<Hop, { paths: Pt[][]; at: Pt; proto: string[] }> = {
  F1: { paths: [[[150, 54], [260, 54]]], at: [205, 54], proto: ["RS485/pulse"] },
  F2: { paths: [[[390, 54], [500, 54]]], at: [445, 54], proto: ["LoRa 920–923 MHz", "AES-128"] },
  F3: { paths: [[[630, 54], [740, 54]]], at: [685, 54], proto: ["MQTT/TLS"] },
  F4: { paths: [[[870, 54], [980, 54]]], at: [925, 54], proto: ["MQTT"] },
  F5: { paths: [[[1045, 78], [1045, 160]]], at: [1045, 119], proto: [] },
  F6: { paths: [[[1045, 208], [1045, 290]]], at: [1045, 249], proto: [] },
  F7: { paths: [[[980, 184], [870, 184]], [[740, 184], [630, 184]]], at: [685, 184], proto: ["HTTPS"] },
  F8: { paths: [[[150, 314], [565, 314], [565, 208]]], at: [360, 314], proto: ["HTTPS"] },
  F9: { paths: [[[85, 160], [85, 120], [325, 120], [325, 78]]], at: [205, 120], proto: ["Downlink via API ke ChirpStack"] },
};
const ALL_HOPS = Object.keys(EDGES) as Hop[];

function len(a: Pt, b: Pt) {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

/** Point at fraction f (0..1) along a hop's polylines, traversed in order. */
function pointAt(hop: Hop, f: number): Pt {
  const segs: [Pt, Pt][] = EDGES[hop].paths.flatMap((p) => p.slice(1).map((b, i) => [p[i], b] as [Pt, Pt]));
  const total = segs.reduce((s, [a, b]) => s + len(a, b), 0);
  let d = Math.min(1, Math.max(0, f)) * total;
  for (const [a, b] of segs) {
    const l = len(a, b);
    if (d <= l) return [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l];
    d -= l;
  }
  return segs[segs.length - 1][1];
}

interface Anim {
  key: number;
  kind: PacketKind;
  hops: Hop[];
  start: number;
  seg: number;
  label: string;
}

function duration(a: Anim) {
  return a.kind === "failed" ? a.seg * 2.5 : a.hops.length * a.seg;
}

/** Current hop + position, or "x" marker for a failed packet stopped mid-F2. */
function stateAt(a: Anim, t: number): { hop: Hop; pos: Pt; failed?: boolean } | null {
  const e = t - a.start;
  if (e < 0 || e >= duration(a)) return null;
  if (a.kind === "failed") {
    if (e < a.seg) return { hop: "F1", pos: pointAt("F1", e / a.seg) };
    if (e < a.seg * 1.5) return { hop: "F2", pos: pointAt("F2", (e - a.seg) / a.seg) };
    return { hop: "F2", pos: pointAt("F2", 0.5), failed: true };
  }
  const i = Math.floor(e / a.seg);
  const hop = a.hops[i];
  return { hop, pos: pointAt(hop, (e - i * a.seg) / a.seg) };
}

const pathD = (p: Pt[]) => p.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");

export function FlowDiagram() {
  const log = useSimStore((s) => s.log);
  const speed = useSimStore((s) => s.speed);
  const nodes = useDemoStore((s) => s.nodes);

  const anims = useRef<Anim[]>([]);
  const lastSeq = useRef<number | null>(null);
  const raf = useRef<number | null>(null);
  // prefers-reduced-motion: packets are not drawn; active segments only change color.
  const [reduced] = useState(() => (typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : false));
  const [frame, setFrame] = useState<{ t: number; anims: Anim[] }>({ t: 0, anims: [] });
  const [lastNode, setLastNode] = useState<string | null>(null);

  useEffect(
    () => () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    },
    [],
  );

  // Queue animations for events newer than the last one seen (ignore the backlog at mount).
  useEffect(() => {
    const newest = log[0]?.seq ?? 0;
    if (lastSeq.current === null) {
      lastSeq.current = newest;
      return;
    }
    const fresh = log.filter((e) => e.seq > (lastSeq.current ?? 0)).reverse();
    lastSeq.current = Math.max(lastSeq.current, newest);
    if (!fresh.length) return;
    const now = performance.now();
    const seg = 600 / speed;
    fresh.forEach((e: PacketEvent, i) => {
      anims.current.push({
        key: e.seq,
        kind: e.kind,
        hops: e.hops,
        start: now + (i * (e.kind === "resent" ? 300 : 350)) / speed,
        seg,
        label: e.kind === "report" ? (e.label ?? "Laporan") : `${e.nodeId ?? ""}${e.kind === "resent" ? " ulang" : ""}`,
      });
    });
    const lastWithNode = [...fresh].reverse().find((e) => e.nodeId && e.kind !== "alarm");
    if (lastWithNode?.nodeId) setLastNode(lastWithNode.nodeId);
    if (raf.current === null) {
      const loop = () => {
        const tt = performance.now();
        anims.current = anims.current.filter((a) => tt < a.start + duration(a));
        setFrame({ t: tt, anims: [...anims.current] });
        raf.current = anims.current.length ? requestAnimationFrame(loop) : null;
      };
      raf.current = requestAnimationFrame(loop);
    }
  }, [log, speed]);

  const live = frame.anims.map((a) => ({ a, st: stateAt(a, frame.t) })).filter((x) => x.st);
  const activeHops = new Set(live.map((x) => x.st!.hop));
  const alarmFlash = activeHops.has("F6");

  const stopped = NODE_IDS.filter((id) => nodes[id]?.stopped);
  const queued = NODE_IDS.filter((id) => nodes[id]?.queue.length);
  const queueTotal = queued.reduce((n, id) => n + nodes[id].queue.length, 0);
  const nodeSub = queued.length
    ? `Antrean: ${queueTotal} paket`
    : stopped.length
      ? `${stopped.length} tidak mengirim`
      : lastNode
        ? `Terakhir ${lastNode}`
        : `${NODE_IDS.length} node`;
  const nodeTone = queued.length ? "#F2BC66" : stopped.length ? "#A9B3BF" : C.n500;

  return (
    <div className="overflow-x-auto">
      <svg viewBox="0 0 1150 360" className="h-auto w-full min-w-[820px]" role="img" aria-label="Diagram alur data F1 sampai F9">
        <defs>
          <filter id="ppBoxShadow" x="-12%" y="-18%" width="124%" height="145%">
            <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#0C1E33" floodOpacity="0.08" />
          </filter>
        </defs>
        {ALL_HOPS.map((hop) => {
          const e = EDGES[hop];
          const on = activeHops.has(hop);
          const stroke = on ? (hop === "F6" ? C.danger600 : C.teal500) : "#CBD8E6";
          return (
            <g key={hop}>
              {e.paths.map((p, i) => (
                <path
                  key={i}
                  d={pathD(p)}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={on ? 2.2 : 1.5}
                  strokeDasharray={hop === "F9" ? "4 4" : undefined}
                  style={{ transition: "stroke 150ms ease-out" }}
                />
              ))}
              <rect x={e.at[0] - 14} y={e.at[1] - 9} width={28} height={18} rx={9} fill={on ? "#E0F2FE" : "#F1F5F9"} />
              <text x={e.at[0]} y={e.at[1] + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill={on ? "#0284C7" : "#334E68"}>
                {hop}
              </text>
              {e.proto.map((line, i) => (
                <text key={i} x={e.at[0]} y={e.at[1] + 24 + i * 13} textAnchor="middle" fontSize={11} fill={C.n500}>
                  {line}
                </text>
              ))}
            </g>
          );
        })}

        {BOXES.map((b) => {
          const Icon = b.icon;
          const flash = b.key === "notif" && alarmFlash;
          const sub = b.key === "node" ? nodeSub : b.sub;
          return (
            <g key={b.key}>
              <rect
                x={b.x}
                y={b.y}
                width={W}
                height={H}
                rx={12}
                fill={b.key === "node" && stopped.length && !queued.length ? "#F1F5F9" : "#FFFFFF"}
                stroke={flash ? C.danger600 : "transparent"}
                strokeWidth={flash ? 2 : 0}
                filter="url(#ppBoxShadow)"
              />
              <Icon x={b.x + 11} y={b.y + 15} width={18} height={18} color={C.teal500} strokeWidth={1.8} aria-hidden />
              <text x={b.x + 36} y={b.y + (sub ? 21 : 29)} fontSize={13} fontWeight={600} fill="#0C1E33">
                {b.title}
              </text>
              {sub && (
                <text x={b.x + 36} y={b.y + 37} fontSize={10.5} fill={b.key === "node" ? nodeTone : C.n500}>
                  {sub}
                </text>
              )}
            </g>
          );
        })}

        {!reduced &&
          live.map(({ a, st }) => {
            const [x, y] = st!.pos;
            if (st!.failed) {
              return (
                <g key={a.key} stroke={C.danger600} strokeWidth={2.5} strokeLinecap="round">
                  <line x1={x - 6} y1={y - 6} x2={x + 6} y2={y + 6} />
                  <line x1={x - 6} y1={y + 6} x2={x + 6} y2={y - 6} />
                </g>
              );
            }
            const down = a.kind === "downlink";
            return (
              <g key={a.key}>
                <circle cx={x} cy={y} r={5} fill={down ? "#FFFFFF" : C.teal500} stroke={down ? C.teal500 : "#FFFFFF"} strokeWidth={down ? 2 : 1.5} />
                {a.label && (
                  <text x={x + 8} y={y - 8} fontSize={10.5} fontWeight={600} fill="#0C1E33">
                    {a.label}
                  </text>
                )}
              </g>
            );
          })}
      </svg>
      {(stopped.length > 0 || queued.length > 0) && (
        <p className="mt-2 text-caption text-n-700">
          {stopped.length > 0 && <>Node tidak mengirim: {stopped.join(", ")}. </>}
          {queued.length > 0 && <>Antrean store-and-forward: {queued.map((id) => `${id} (${nodes[id].queue.length} paket)`).join(", ")}.</>}
        </p>
      )}
    </div>
  );
}
