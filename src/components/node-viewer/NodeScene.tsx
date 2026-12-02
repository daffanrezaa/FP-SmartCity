"use client";

import { createContext, useContext, useEffect, useMemo, useRef, type ComponentRef, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame, useThree, type ThreeElements, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Edges, OrbitControls } from "@react-three/drei";
import { Color, DoubleSide, Spherical, Vector3, type Group, type Mesh, type MeshStandardMaterial } from "three";
import { PARTS, type PartId } from "./parts";
import { DEMO_STEPS, type DemoFx } from "./steps";

export interface NodeSceneProps {
  exploded: boolean;
  selected: PartId | null;
  hovered: PartId | null;
  reducedMotion: boolean;
  compactLabels: boolean;
  resetKey: number;
  /** "hero" = manual-only rotation, zoom disabled (keeps page scroll smooth), no labels. */
  mode?: "anatomy" | "hero";
  onHover: (id: PartId | null) => void;
  onPartClick: (id: PartId) => void;
  onMiss: () => void;
  onInteract?: () => void;
  /** Fires once WebGL Canvas finishes mounting its initial frame. */
  onReady?: () => void;
  /** Index into DEMO_STEPS while the "Cara kerja" walkthrough runs; null/undefined otherwise. */
  demoStep?: number | null;
}

type Vec3 = [number, number, number];
type PartState = "normal" | "hover" | "selected" | "dim" | "muted";

const ACCENT = "#0284c7";
const BEAM_CYAN = "#0ea5e9";
const EDGE = "#475569";
const DURATION = 0.75;
const CAMERA_DIR: Vec3 = [0.42, 0.3, 0.86];
const TARGET: Vec3 = [0.45, 1.12, 0.2];
const HERO_TARGET: Vec3 = [0.42, 1.02, 0.14];
/** Walkthrough: camera turn per step (radians). Negative = toward the casing front, so it stays in view. */
const STEP_TURN = -(9 * Math.PI) / 180;

const TONES = {
  body: { c: "#64748b", r: 0.75, m: 0.08 },
  shell: { c: "#94a3b8", r: 0.65, m: 0.08 },
  dark: { c: "#1e293b", r: 0.85, m: 0.08 },
  metal: { c: "#cbd5e1", r: 0.45, m: 0.45 },
  light: { c: "#f1f5f9", r: 0.6, m: 0.05 },
  pcb: { c: "#0f766e", r: 0.75, m: 0.05 },
  cell: { c: "#0c4a6e", r: 0.35, m: 0.25 },
  concrete: { c: "#cbd5e1", r: 0.92, m: 0 },
} as const;
type Tone = keyof typeof TONES;

/** Explode offset (world units), label anchor (local to the part, before offset) and label side. */
const LAYOUT: Record<PartId, { offset: Vec3; label: Vec3; side: "l" | "r" | "c" }> = {
  1: { offset: [0, -0.42, 0], label: [1.19, 1.33, 0], side: "r" },
  2: { offset: [0.15, 0.06, 0], label: [0.8, 1.56, 0], side: "c" },
  3: { offset: [0, 0, 0], label: [-0.05, 0.45, 0], side: "l" },
  4: { offset: [0, 0, 0], label: [0.31, 1.2, 0.36], side: "r" },
  5: { offset: [-0.05, -0.2, 0.32], label: [-0.2, 0.5, 0.23], side: "l" },
  6: { offset: [-0.4, 0.52, 0.8], label: [-0.28, 1.17, 0.13], side: "l" },
  7: { offset: [0.42, 0.6, 0.8], label: [0.24, 1.19, 0.13], side: "r" },
  8: { offset: [-0.44, -0.12, 0.85], label: [-0.25, 0.88, 0.15], side: "l" },
  9: { offset: [0.62, 0.02, 0.75], label: [0.26, 0.78, 0.18], side: "r" },
  10: { offset: [0, 0.32, 0], label: [0.31, 2.1, 0.1], side: "r" },
  11: { offset: [0.26, 0.3, 0.08], label: [0.22, 1.95, 0.25], side: "r" },
};

const ProgressCtx = createContext<RefObject<number>>({ current: 0 });
const PartCtx = createContext<PartState>("normal");
const SceneCtx = createContext<NodeSceneProps | null>(null);

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

/** Tweens the shared explode progress (0 assembled → 1 exploded) with an ease-in-out curve. */
function ProgressDriver({ progressRef }: { progressRef: RefObject<number> }) {
  const { exploded, reducedMotion } = useContext(SceneCtx)!;
  const tween = useRef({ from: 0, to: 0, start: -1 });
  useFrame(({ clock }) => {
    const target = exploded ? 1 : 0;
    const tw = tween.current;
    if (tw.to !== target) Object.assign(tw, { from: progressRef.current, to: target, start: clock.elapsedTime });
    if (reducedMotion) progressRef.current = target;
    else {
      const k = Math.min(1, (clock.elapsedTime - tw.start) / DURATION);
      progressRef.current = tw.from + (tw.to - tw.from) * ease(k);
    }
  });
  return null;
}

/** Look of each highlight state; materials ease toward it so state changes never snap. */
const STATE_LOOK: Record<PartState, { op: number; ei: number; emissive: string; edge: string; eo: number }> = {
  normal: { op: 1, ei: 0, emissive: "#000000", edge: EDGE, eo: 0.88 },
  hover: { op: 1, ei: 0.7, emissive: "#2d4363", edge: "#c7d3e3", eo: 0.88 },
  selected: { op: 1, ei: 0.22, emissive: ACCENT, edge: ACCENT, eo: 0.88 },
  dim: { op: 0.2, ei: 0, emissive: "#000000", edge: EDGE, eo: 0.2 },
  // "muted" = context during the walkthrough: see-through so parts inside the casing stay visible.
  muted: { op: 0.22, ei: 0, emissive: "#000000", edge: EDGE, eo: 0.3 },
};
/** Extra emissive kick when a part becomes the focus of a walkthrough step; decays in ~0.6 s. */
const FLASH = 0.55;
const edgeTmp = new Color();

/** Matte mesh with thin edge lines; tint follows the part's highlight state. */
function M({ tone = "body", edges = true, children, ...rest }: ThreeElements["mesh"] & { tone?: Tone; edges?: boolean }) {
  const state = useContext(PartCtx);
  const scene = useContext(SceneCtx);
  const reducedMotion = scene?.reducedMotion ?? false;
  const inDemo = scene?.demoStep != null;
  const t = TONES[tone];
  const mat = useRef<MeshStandardMaterial>(null);
  const edge = useRef<ComponentRef<typeof Edges>>(null);
  const last = useRef<PartState>(state);
  const flash = useRef(0);

  useFrame((_, dt) => {
    const m = mat.current;
    if (!m) return;
    const look = STATE_LOOK[state];
    if (last.current !== state) {
      if (state === "selected" && inDemo) flash.current = 1;
      last.current = state;
    }
    const k = reducedMotion ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 9);
    flash.current = reducedMotion ? 0 : flash.current * Math.exp(-Math.min(dt, 0.1) * 4.5);
    m.opacity += (look.op - m.opacity) * k;
    m.depthWrite = m.opacity > 0.95;
    // Keep the last lit colour while the glow fades out, so it never flips to black mid-fade.
    if (look.ei > 0) m.emissive.set(look.emissive);
    m.emissiveIntensity += (look.ei + flash.current * FLASH - m.emissiveIntensity) * k;
    const lm = edge.current?.material;
    if (lm) {
      lm.opacity += (look.eo - lm.opacity) * k;
      lm.color.lerp(edgeTmp.set(look.edge), k);
    }
  });

  return (
    <mesh castShadow receiveShadow {...rest}>
      {children}
      <meshStandardMaterial
        ref={mat}
        color={t.c}
        roughness={t.r}
        metalness={t.m}
        transparent
        opacity={1}
        emissive="#000000"
        emissiveIntensity={0}
      />
      {edges && <Edges ref={edge} threshold={20} color={EDGE} transparent opacity={0.88} />}
    </mesh>
  );
}

function Part({ id, children }: { id: PartId; children: ReactNode }) {
  const scene = useContext(SceneCtx)!;
  const progressRef = useContext(ProgressCtx);
  const ref = useRef<Group>(null);
  const { offset } = LAYOUT[id];

  useFrame(() => {
    const t = progressRef.current;
    ref.current?.position.set(offset[0] * t, offset[1] * t, offset[2] * t);
  });

  const demo = scene.demoStep != null ? DEMO_STEPS[scene.demoStep] : null;
  const state: PartState = demo
    ? demo.focus.includes(id)
      ? "selected"
      : "muted"
    : scene.selected === id
      ? "selected"
      : scene.selected !== null
        ? "dim"
        : scene.hovered === id
          ? "hover"
          : "normal";

  return (
    <PartCtx.Provider value={state}>
      <group
        ref={ref}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (e.delta > 6) return;
          scene.onPartClick(id);
        }}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          scene.onHover(id);
        }}
        onPointerOut={() => scene.onHover(null)}
      >
        {children}
      </group>
    </PartCtx.Provider>
  );
}

function Box({ size, ...rest }: { size: Vec3 } & ThreeElements["mesh"] & { tone?: Tone; edges?: boolean }) {
  return (
    <M {...rest}>
      <boxGeometry args={size} />
    </M>
  );
}

function Cyl({ r, h, seg = 24, ...rest }: { r: number; h: number; seg?: number } & ThreeElements["mesh"] & { tone?: Tone; edges?: boolean }) {
  return (
    <M {...rest}>
      <cylinderGeometry args={[r, r, h, seg]} />
    </M>
  );
}

/* ---------- Components ---------- */
// Proportions are exaggerated for legibility (casing and electronics are drawn larger than real).

const ARM_Y = 1.5;
const POLE_TOP = 2.0;
const CASE = { W: 0.62, H: 0.74, D: 0.26, cy: 0.96, zb: 0.1 };
const CASE_TOP = CASE.cy + CASE.H / 2;

function Sensor() {
  const y = ARM_Y - 0.1;
  return (
    <group position={[1.12, y - 1.5, 0]}>
      <Cyl r={0.012} h={0.06} position={[0, 1.555, 0]} tone="metal" />
      <Cyl r={0.032} h={0.05} position={[0, 1.515, 0]} tone="shell" />
      {[1.5, 1.512, 1.524].map((yy) => (
        <M key={yy} position={[0, yy, 0]} rotation={[Math.PI / 2, 0, 0]} tone="metal" edges={false}>
          <torusGeometry args={[0.033, 0.003, 6, 24]} />
        </M>
      ))}
      <Cyl r={0.065} h={0.13} position={[0, 1.425, 0]} tone="shell" seg={32} />
      <M position={[0, 1.36, 0]} rotation={[Math.PI / 2, 0, 0]} tone="dark">
        <torusGeometry args={[0.055, 0.009, 8, 32]} />
      </M>
      <Cyl r={0.047} h={0.006} position={[0, 1.358, 0]} tone="dark" seg={32} />
      <Cyl r={0.02} h={0.004} position={[0, 1.354, 0]} tone="light" seg={20} edges={false} />
    </group>
  );
}

function Arm() {
  const low = ARM_Y - 0.3;
  const brace = Math.hypot(0.56, 0.28);
  return (
    <group>
      <Cyl r={0.055} h={0.07} position={[0, ARM_Y, 0]} tone="metal" />
      <Cyl r={0.055} h={0.06} position={[0, low, 0]} tone="metal" />
      <Box size={[1.13, 0.05, 0.05]} position={[0.6, ARM_Y, 0]} tone="body" />
      <Box size={[brace, 0.03, 0.03]} position={[0.32, low + 0.14, 0]} rotation={[0, 0, Math.atan2(0.28, 0.56)]} tone="body" />
      <Box size={[0.09, 0.012, 0.09]} position={[1.12, ARM_Y - 0.031, 0]} tone="metal" />
    </group>
  );
}

function PoleAndFoundation() {
  const h = POLE_TOP - 0.18;
  return (
    <group>
      <Box size={[0.36, 0.16, 0.36]} position={[0, 0.08, 0]} tone="concrete" />
      <Box size={[0.22, 0.02, 0.22]} position={[0, 0.17, 0]} tone="metal" />
      {[
        [-0.08, -0.08],
        [0.08, -0.08],
        [-0.08, 0.08],
        [0.08, 0.08],
      ].map(([x, z]) => (
        <Cyl key={`${x}${z}`} r={0.012} h={0.03} seg={6} position={[x, 0.19, z]} tone="metal" />
      ))}
      <Cyl r={0.04} h={h} position={[0, 0.18 + h / 2, 0]} tone="body" seg={28} />
      <Cyl r={0.046} h={0.02} position={[0, POLE_TOP + 0.01, 0]} tone="metal" />
    </group>
  );
}

/** Casing body is fixed; the door swings open on its right hinge while exploded. */
function Casing() {
  const progressRef = useContext(ProgressCtx);
  const door = useRef<Group>(null);
  useFrame(() => {
    if (door.current) door.current.rotation.y = 1.75 * progressRef.current;
  });
  const { W, H, D, cy, zb } = CASE;
  const s = 0.014;
  return (
    <group>
      {/* mounting bands to pole */}
      <Box size={[0.14, 0.035, 0.08]} position={[0, cy + 0.25, 0.06]} tone="metal" />
      <Box size={[0.14, 0.035, 0.08]} position={[0, cy - 0.25, 0.06]} tone="metal" />
      <Box size={[W, H, s]} position={[0, cy, zb + s / 2]} tone="shell" />
      <Box size={[s, H, D]} position={[-W / 2 + s / 2, cy, zb + D / 2]} tone="shell" />
      <Box size={[s, H, D]} position={[W / 2 - s / 2, cy, zb + D / 2]} tone="shell" />
      <Box size={[W, s, D]} position={[0, cy - H / 2 + s / 2, zb + D / 2]} tone="shell" />
      <Box size={[W + 0.04, 0.022, D + 0.04]} position={[0, CASE_TOP + 0.011, zb + D / 2]} tone="shell" />
      <group ref={door} position={[W / 2, cy, zb + D + 0.008]}>
        <Box size={[W, H, 0.016]} position={[-W / 2, 0, 0]} tone="shell" />
        <Box size={[0.2, 0.11, 0.004]} position={[-W / 2, 0.18, 0.01]} tone="light" />
        <Box size={[0.026, 0.1, 0.022]} position={[-W + 0.04, -0.06, 0.018]} tone="metal" />
        <Cyl r={0.01} h={0.1} position={[0, 0.25, 0.004]} tone="metal" seg={10} />
        <Cyl r={0.01} h={0.1} position={[0, -0.25, 0.004]} tone="metal" seg={10} />
      </group>
    </group>
  );
}

function CableGlands() {
  return (
    <group>
      {[-0.13, 0.13].map((x) => (
        <group key={x} position={[x, CASE.cy - CASE.H / 2, 0.23]} scale={1.5}>
          <Cyl r={0.024} h={0.014} seg={6} position={[0, -0.007, 0]} tone="metal" />
          <Cyl r={0.016} h={0.03} position={[0, -0.03, 0]} tone="shell" />
          {[-0.02, -0.03, -0.04].map((y) => (
            <M key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} tone="metal" edges={false}>
              <torusGeometry args={[0.017, 0.0025, 6, 20]} />
            </M>
          ))}
          <Cyl r={0.02} h={0.016} seg={6} position={[0, -0.052, 0]} tone="metal" />
          <Cyl r={0.007} h={0.07} position={[0, -0.095, 0]} tone="dark" seg={10} edges={false} />
        </group>
      ))}
    </group>
  );
}

function Mcu() {
  return (
    <group position={[-0.13, 1.17, 0.124]} scale={1.5}>
      <Box size={[0.2, 0.12, 0.008]} tone="pcb" />
      <Box size={[0.055, 0.07, 0.006]} position={[0.045, 0.01, 0.007]} tone="metal" />
      <Box size={[0.03, 0.03, 0.006]} position={[-0.045, 0.02, 0.007]} tone="dark" />
      <Box size={[0.018, 0.018, 0.005]} position={[-0.06, -0.03, 0.006]} tone="dark" />
      <Box size={[0.012, 0.024, 0.005]} position={[-0.025, -0.03, 0.006]} tone="dark" />
      <Box size={[0.16, 0.008, 0.01]} position={[0, -0.05, 0.009]} tone="dark" />
      <Box size={[0.16, 0.008, 0.01]} position={[0, 0.05, 0.009]} tone="dark" />
    </group>
  );
}

function LoraRadio() {
  return (
    <group position={[0.17, 1.19, 0.124]} scale={1.5}>
      <Box size={[0.085, 0.065, 0.008]} tone="pcb" />
      <Box size={[0.05, 0.04, 0.01]} position={[-0.01, 0, 0.009]} tone="metal" />
      <Cyl r={0.006} h={0.008} position={[0.03, 0.02, 0.008]} rotation={[Math.PI / 2, 0, 0]} tone="light" seg={12} />
      <Box size={[0.008, 0.05, 0.006]} position={[0.034, -0.008, 0.007]} tone="dark" />
    </group>
  );
}

function ChargeController() {
  return (
    <group position={[-0.13, 0.88, 0.15]} scale={1.5}>
      <Box size={[0.16, 0.09, 0.04]} tone="body" />
      <Box size={[0.07, 0.025, 0.004]} position={[0, 0.02, 0.021]} tone="cell" />
      {[-0.05, -0.03, -0.01, 0.01, 0.03, 0.05].map((x) => (
        <group key={x} position={[x, -0.03, 0.02]}>
          <Box size={[0.016, 0.022, 0.014]} tone="light" />
          <Cyl r={0.004} h={0.004} position={[0, 0, 0.009]} rotation={[Math.PI / 2, 0, 0]} tone="metal" seg={8} edges={false} />
        </group>
      ))}
    </group>
  );
}

function Battery() {
  return (
    <group position={[0.15, 0.78, 0.175]} scale={1.5}>
      <Box size={[0.14, 0.1, 0.07]} tone="dark" />
      <Box size={[0.1, 0.045, 0.002]} position={[0, -0.005, 0.036]} tone="light" />
      <Box size={[0.06, 0.004, 0.002]} position={[0, 0.005, 0.0375]} tone="dark" edges={false} />
      <Box size={[0.04, 0.004, 0.002]} position={[0, -0.008, 0.0375]} tone="dark" edges={false} />
      <Cyl r={0.008} h={0.012} position={[-0.04, 0.056, 0]} tone="metal" seg={12} />
      <Cyl r={0.008} h={0.012} position={[0.04, 0.056, 0]} tone="metal" seg={12} />
    </group>
  );
}

function SolarPanel() {
  const cells = useMemo(() => {
    const out: Vec3[] = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) out.push([-0.21 + i * 0.14, 0.014, -0.125 + j * 0.125]);
    return out;
  }, []);
  return (
    <group>
      <Box size={[0.08, 0.06, 0.06]} position={[0, POLE_TOP + 0.05, 0]} tone="metal" />
      <group position={[0, POLE_TOP + 0.1, 0.02]} rotation={[0.45, 0, 0]}>
        <Box size={[0.6, 0.024, 0.41]} tone="body" />
        {cells.map((p) => (
          <Box key={p.join()} size={[0.13, 0.006, 0.115]} position={p} tone="cell" />
        ))}
      </group>
    </group>
  );
}

function Antenna() {
  return (
    <group position={[0.2, CASE_TOP + 0.022, 0.25]}>
      <Cyl r={0.022} h={0.016} seg={6} position={[0, 0.008, 0]} tone="metal" />
      <Cyl r={0.018} h={0.09} position={[0, 0.06, 0]} tone="dark" />
      <M position={[0, 0.3, 0]} tone="dark">
        <cylinderGeometry args={[0.009, 0.014, 0.4, 12]} />
      </M>
    </group>
  );
}

/* ---------- Labels & SVG leader arrows: projected each frame with overlap nudging ---------- */

const LABEL_H = 26;
const LABEL_GAP = 6;
const projected = new Vector3();

function LabelTracker({
  elsRef,
  popupRef,
  selected,
}: {
  elsRef: RefObject<(HTMLButtonElement | null)[]>;
  popupRef: RefObject<HTMLDivElement | null>;
  selected: PartId | null;
}) {
  const progressRef = useContext(ProgressCtx);
  const { size } = useThree();
  useFrame(({ camera }) => {
    const t = progressRef.current;
    const placed: { l: number; r: number; y: number }[] = [];
    const items = PARTS.map(({ id }) => {
      const { label, offset, side } = LAYOUT[id];
      projected.set(label[0] + offset[0] * t, label[1] + offset[1] * t, label[2] + offset[2] * t).project(camera);
      return { id, side, x: ((projected.x + 1) / 2) * size.width, y: ((1 - projected.y) / 2) * size.height, behind: projected.z > 1 };
    }).sort((a, b) => a.y - b.y);

    // Without leader lines, pills sit right next to their part.
    const spread = size.width >= 640 ? 16 : 10;

    for (const it of items) {
      const el = elsRef.current[it.id - 1];
      if (!el) continue;
      const w = el.offsetWidth || 100;
      const rawL = it.side === "r" ? it.x + spread : it.side === "l" ? it.x - spread - w : it.x + spread;
      const l = Math.max(12, Math.min(size.width - w - 12, rawL));
      let y = Math.max(LABEL_H / 2 + 12, Math.min(size.height - LABEL_H / 2 - 64, it.y));
      for (let guard = 0; guard < 14; guard++) {
        const hit = placed.find((p) => l < p.r + LABEL_GAP && l + w > p.l - LABEL_GAP && Math.abs(p.y - y) < LABEL_H + LABEL_GAP);
        if (!hit) break;
        y = hit.y + LABEL_H + LABEL_GAP;
      }
      placed.push({ l, r: l + w, y });
      el.style.transform = `translate(${Math.round(l)}px, ${Math.round(y - LABEL_H / 2)}px)`;
      el.style.visibility = it.behind ? "hidden" : "";

      // Detail popup opens beside the selected part: on its left when the part is on the left half, else on its right.
      const pop = popupRef.current;
      if (selected === it.id && pop) {
        const pw = pop.offsetWidth;
        const ph = pop.offsetHeight;
        if (size.width < 640) {
          pop.dataset.side = "bottom";
          pop.style.transform = `translate(12px, ${Math.round(size.height - ph - 76)}px)`;
        } else {
          // Small dead zone around the centre so an auto-rotating view does not flip the popup back and forth.
          const prev = pop.dataset.side;
          const mid = size.width / 2;
          const side = it.x < mid - 40 ? "left" : it.x > mid + 40 ? "right" : prev === "left" || prev === "right" ? prev : "right";
          pop.dataset.side = side;
          const gap = 26;
          const px = Math.max(12, Math.min(size.width - pw - 12, side === "left" ? it.x - gap - pw : it.x + gap));
          const py = Math.max(12, Math.min(size.height - ph - 76, it.y - ph / 2));
          pop.style.transform = `translate(${Math.round(px)}px, ${Math.round(py)}px)`;
          pop.style.setProperty("--caret-y", `${Math.round(Math.max(18, Math.min(ph - 18, it.y - py)))}px`);
        }
        pop.style.visibility = it.behind ? "hidden" : "";
      }
    }
  });
  return null;
}

/* ---------- Context (not interactive) ---------- */

/** Sensor mouth (world) and resting water top: the beam spans this gap. */
const BEAM_TOP = 1.354;
const WATER_TOP = 0.055;

function Context({ reducedMotion }: { reducedMotion: boolean }) {
  const water = useRef<Mesh>(null);
  const beam = useRef<Mesh>(null);
  const footprint = useRef<Mesh>(null);
  const pulse = useRef<Mesh>(null);
  const progressRef = useContext(ProgressCtx);
  const scene = useContext(SceneCtx);
  const demoStep = scene?.demoStep;
  // During the walkthrough the beam belongs to the "measure" step only.
  const beamOn = demoStep == null || DEMO_STEPS[demoStep].fx === "measure";
  const beamLevel = useRef(1);
  useFrame(({ clock }, dt) => {
    // The beam shows what the sensor measures; it fades out while the node is taken apart,
    // and eases in/out between walkthrough steps instead of switching.
    const k = reducedMotion ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 7);
    beamLevel.current += ((beamOn ? 1 : 0) - beamLevel.current) * k;
    const show = beamLevel.current * (1 - progressRef.current);
    for (const m of [beam.current, footprint.current, pulse.current]) {
      if (!m) continue;
      m.visible = show > 0.02;
    }
    if (beam.current) (beam.current.material as MeshStandardMaterial).opacity = 0.16 * show;
    if (footprint.current) (footprint.current.material as MeshStandardMaterial).opacity = 0.55 * show;

    if (!reducedMotion) {
      if (water.current) water.current.position.y = 0.035 + Math.sin(clock.elapsedTime * 1.4) * 0.016;
      if (pulse.current) {
        const cycle = (clock.elapsedTime * 0.72) % 1;
        pulse.current.position.y = BEAM_TOP - cycle * (BEAM_TOP - WATER_TOP);
        const s = 0.25 + cycle * 0.85;
        pulse.current.scale.set(s, s, 1);
        (pulse.current.material as MeshStandardMaterial).opacity = Math.sin(cycle * Math.PI) * 0.75 * show;
      }
    }
  });
  const beamH = BEAM_TOP - WATER_TOP;
  return (
    <PartCtx.Provider value="normal">
      <Box size={[1.7, 0.08, 0.95]} position={[0.6, -0.04, 0.15]} tone="concrete" />
      <mesh ref={water} position={[1.12, 0.035, 0.15]} receiveShadow>
        <boxGeometry args={[0.62, 0.04, 0.8]} />
        <meshStandardMaterial color="#0284c7" roughness={0.3} metalness={0.1} transparent opacity={0.72} />
        <Edges threshold={20} color="#0369a1" />
      </mesh>
      {/* Ultrasonic beam from the sensor mouth down to the water surface it measures. */}
      <mesh ref={beam} position={[1.12, WATER_TOP + beamH / 2, 0]} renderOrder={2}>
        <coneGeometry args={[0.16, beamH, 40, 1, true]} />
        <meshStandardMaterial color={BEAM_CYAN} transparent opacity={0.16} depthWrite={false} side={DoubleSide} />
      </mesh>
      {/* Traveling ultrasonic pulse ring */}
      <mesh ref={pulse} position={[1.12, BEAM_TOP, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
        <ringGeometry args={[0.12, 0.155, 36]} />
        <meshStandardMaterial color="#f59e0b" transparent opacity={0.65} depthWrite={false} side={DoubleSide} />
      </mesh>
      <mesh ref={footprint} position={[1.12, WATER_TOP + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
        <ringGeometry args={[0.14, 0.16, 48]} />
        <meshStandardMaterial color={BEAM_CYAN} transparent opacity={0.55} depthWrite={false} />
      </mesh>
    </PartCtx.Provider>
  );
}

/* ---------- "Cara kerja" walkthrough effects (world positions of the assembled node) ---------- */

/** Sensor → along the arm → down the pole → into the MCU (the sensor cable, F1). */
const DATA_PATH: Vec3[] = [
  [1.12, 1.53, 0],
  [0.06, 1.52, 0],
  [0.06, 1.22, 0.06],
  [-0.13, 1.17, 0.16],
];
/** MCU → LoRa radio inside the casing. */
const RADIO_PATH: Vec3[] = [
  [-0.13, 1.17, 0.16],
  [0.17, 1.19, 0.16],
];
/** Solar panel → down the pole → charge controller → battery. */
const POWER_PATH: Vec3[] = [
  [0, 2.04, 0.06],
  [0.06, 1.42, 0.06],
  [-0.13, 0.9, 0.19],
  [0.15, 0.8, 0.24],
];
const ANT_TIP: Vec3 = [0.2, 1.86, 0.25];
const MCU_LED: Vec3 = [-0.17, 1.21, 0.16];
const ENERGY = "#f59e0b";

const pathTmp = new Vector3();
function pointOn(path: Vec3[], u: number, out: Vector3) {
  const lens = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1], p[2] - path[i][2]));
  let d = Math.min(1, Math.max(0, u)) * lens.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const k = lens[i] ? Math.min(1, d / lens[i]) : 0;
      const a = path[i];
      const b = path[i + 1];
      return out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
    }
    d -= lens[i];
  }
  return out.set(...path[path.length - 1]);
}

/**
 * Fade level for a walkthrough effect: eases toward on/off instead of mounting and unmounting,
 * and remembers when it switched on so travelling things start from the beginning of their path.
 */
function useFade(on: boolean, reducedMotion: boolean) {
  const st = useRef({ level: 0, onAt: 0, was: false });
  useFrame(({ clock }, dt) => {
    const f = st.current;
    if (on && !f.was) f.onAt = clock.elapsedTime;
    f.was = on;
    const k = reducedMotion ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 6);
    f.level += ((on ? 1 : 0) - f.level) * k;
  });
  return st;
}

type Fade = ReturnType<typeof useFade>;
const setOpacity = (m: Mesh, o: number) => {
  (m.material as MeshStandardMaterial).opacity = o;
  m.visible = o > 0.005;
};

/** A few beads travelling along a path, drawn on top so they stay visible inside the casing. */
function Beads({ path, color, speed, fade, reducedMotion }: { path: Vec3[]; color: string; speed: number; fade: Fade; reducedMotion: boolean }) {
  const refs = useRef<(Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const { level, onAt } = fade.current;
    const t = clock.elapsedTime - onAt;
    refs.current.forEach((m, i) => {
      if (!m) return;
      // Beads leave one after another from the start of the path, then keep looping.
      const raw = t * speed - i / 3;
      const u = reducedMotion ? (i + 1) / 4 : raw < 0 ? 0 : raw % 1;
      m.position.copy(pointOn(path, u, pathTmp));
      const s = 0.7 + 0.3 * Math.sin(u * Math.PI);
      m.scale.setScalar(s);
      const o = reducedMotion ? 0.9 : raw < 0 ? 0 : Math.min(1, Math.sin(u * Math.PI) * 1.6);
      setOpacity(m, o * level);
    });
  });
  return (
    <>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          visible={false}
          ref={(el) => {
            refs.current[i] = el;
          }}
          renderOrder={10}
        >
          <sphereGeometry args={[0.03, 16, 12]} />
          <meshBasicMaterial color={color} transparent opacity={0} depthTest={false} depthWrite={false} />
        </mesh>
      ))}
    </>
  );
}

/** Rings around the antenna tip: outward for the uplink, inward for the gateway's reply. */
function RadioRings({ inward, fade, reducedMotion }: { inward: boolean; fade: Fade; reducedMotion: boolean }) {
  const refs = useRef<(Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const { level, onAt } = fade.current;
    const t = clock.elapsedTime - onAt;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const raw = t * 0.75 - i / 3;
      const phase = reducedMotion ? (i + 1) / 4 : raw < 0 ? 0 : raw % 1;
      const k = inward ? 1 - phase : phase;
      // Ease-out growth reads as a wave leaving (or arriving at) the antenna.
      const grow = 1 - Math.pow(1 - k, 2.2);
      const s = 0.05 + grow * 0.62;
      m.scale.set(s, s, s);
      setOpacity(m, (raw < 0 && !reducedMotion ? 0 : Math.sin(phase * Math.PI) * 0.9) * level);
    });
  });
  return (
    <group position={ANT_TIP}>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          visible={false}
          ref={(el) => {
            refs.current[i] = el;
          }}
          rotation={[Math.PI / 2, 0, 0]}
          renderOrder={10}
        >
          <torusGeometry args={[1, 0.012, 8, 64]} />
          <meshBasicMaterial color={BEAM_CYAN} transparent opacity={0} depthTest={false} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Status LED on the MCU board: blinks while the node is awake. */
function McuLed({ fade, reducedMotion }: { fade: Fade; reducedMotion: boolean }) {
  const ref = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const on = reducedMotion ? 1 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 6));
    setOpacity(ref.current, on * fade.current.level);
  });
  return (
    <mesh ref={ref} visible={false} position={MCU_LED} renderOrder={11}>
      <sphereGeometry args={[0.022, 16, 12]} />
      <meshBasicMaterial color="#22c55e" transparent opacity={0} depthTest={false} depthWrite={false} />
    </mesh>
  );
}

/** All walkthrough effects stay mounted and cross-fade between steps. */
function DemoEffects() {
  const scene = useContext(SceneCtx);
  const fx: DemoFx | null = scene?.demoStep != null ? DEMO_STEPS[scene.demoStep].fx : null;
  const rm = scene?.reducedMotion ?? false;
  const led = useFade(fx !== null && fx !== "sleep", rm);
  const store = useFade(fx === "store", rm);
  const uplink = useFade(fx === "uplink", rm);
  const ack = useFade(fx === "ack", rm);
  const sleep = useFade(fx === "sleep", rm);
  return (
    <>
      <McuLed fade={led} reducedMotion={rm} />
      <Beads path={DATA_PATH} color={ACCENT} speed={0.62} fade={store} reducedMotion={rm} />
      <Beads path={RADIO_PATH} color={ACCENT} speed={0.95} fade={uplink} reducedMotion={rm} />
      <RadioRings inward={false} fade={uplink} reducedMotion={rm} />
      <RadioRings inward fade={ack} reducedMotion={rm} />
      <Beads path={POWER_PATH} color={ENERGY} speed={0.45} fade={sleep} reducedMotion={rm} />
    </>
  );
}

/** Smooth continuous turntable spin for hero mode; pauses gently while dragging and resumes cleanly. */
function Turntable({ active, draggingRef, children }: { active: boolean; draggingRef: RefObject<boolean>; children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame((_, delta) => {
    if (!active || draggingRef.current || !ref.current) return;
    ref.current.rotation.y += Math.min(delta, 0.05) * 0.42;
  });
  return (
    <group position={[0.45, 0, 0.15]}>
      <group ref={ref}>
        <group position={[-0.45, 0, -0.15]}>{children}</group>
      </group>
    </group>
  );
}

type OrbitRef = ComponentRef<typeof OrbitControls>;

const sph = new Spherical();
const tmp = new Vector3();

/** Orbit the camera around the target by small steps (keyboard arrows). */
function orbitBy(c: OrbitRef, dTheta: number, dPhi: number) {
  const cam = c.object;
  tmp.copy(cam.position).sub(c.target);
  sph.setFromVector3(tmp);
  sph.theta += dTheta;
  sph.phi = Math.min(Math.PI - 0.01, Math.max(0.01, sph.phi + dPhi));
  cam.position.copy(c.target).add(tmp.setFromSpherical(sph));
  c.update();
}

const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-0.12, 0],
  ArrowRight: [0.12, 0],
  ArrowUp: [0, -0.12],
  ArrowDown: [0, 0.12],
};

function Controls({
  controlsRef,
  reducedMotion,
  resetKey,
  hero,
  draggingRef,
  onInteract,
  demo = false,
}: {
  controlsRef: RefObject<OrbitRef | null>;
  reducedMotion: boolean;
  resetKey: number;
  hero: boolean;
  draggingRef: RefObject<boolean>;
  onInteract?: () => void;
  demo?: boolean;
}) {
  const aspect = useThree((st) => st.size.width / Math.max(1, st.size.height));
  const target = hero ? HERO_TARGET : TARGET;
  // Fit the start view to the stage shape once so neither top solar panel nor concrete base ever clips.
  useEffect(() => {
    const c = controlsRef.current;
    if (!c) return;
    const dist = hero ? (aspect < 1 ? 6.8 : 5.75) : aspect < 1 ? 6.6 : aspect < 1.3 ? 5.65 : 5.35;
    c.object.position.set(...target).add(new Vector3(...CAMERA_DIR).normalize().multiplyScalar(dist));
    c.update();
    c.saveState();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the first measured shape matters
  }, [controlsRef]);

  useEffect(() => {
    if (resetKey > 0 && controlsRef.current) {
      controlsRef.current.reset();
      controlsRef.current.autoRotate = !hero && !reducedMotion;
    }
  }, [controlsRef, resetKey, hero, reducedMotion]);

  // Hold the view still during the walkthrough so the antenna and casing stay facing the reader.
  useEffect(() => {
    if (controlsRef.current) controlsRef.current.autoRotate = !hero && !reducedMotion && !demo;
  }, [controlsRef, hero, reducedMotion, demo]);

  // During the walkthrough the view drifts a little toward the parts of the current step.
  const scene = useContext(SceneCtx);
  const demoStep = scene?.demoStep;
  const lookAt = useMemo(() => {
    const base = new Vector3(...(hero ? HERO_TARGET : TARGET));
    if (hero || demoStep == null) return base;
    const { focus, aim } = DEMO_STEPS[demoStep];
    const c = focus.reduce((acc, id) => acc.add(new Vector3(...LAYOUT[id].label)), new Vector3()).divideScalar(focus.length);
    return base.lerp(c, aim);
  }, [hero, demoStep]);
  // Each step also turns the view a little further around the node (toward the casing front),
  // eased over about a second. Angles are measured from where the camera was when the demo began,
  // and a drag by the reader re-bases them so the drift never fights the hand.
  // Distance works the same way: each step zooms in on (or back out from) its parts.
  const orbit = useRef<{ base: number | null; baseR: number }>({ base: null, baseR: 0 });
  useFrame((_, dt) => {
    const c = controlsRef.current;
    if (!c || hero) return;
    const k = reducedMotion ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 2.6);
    let moved = false;
    if (c.target.distanceToSquared(lookAt) > 1e-6) {
      c.target.lerp(lookAt, k);
      moved = true;
    }

    const o = orbit.current;
    tmp.copy(c.object.position).sub(c.target);
    sph.setFromVector3(tmp);
    if (demoStep == null) {
      if (o.base !== null && o.baseR > 0) {
        // Demo closed: ease back out to the distance it started from.
        const dr = o.baseR - sph.radius;
        if (Math.abs(dr) > 1e-3) {
          sph.radius += dr * (reducedMotion ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 2.2));
          c.object.position.copy(c.target).add(tmp.setFromSpherical(sph));
          moved = true;
        } else {
          o.base = null;
          o.baseR = 0;
        }
      } else {
        o.base = null;
        o.baseR = 0;
      }
    } else if (o.base === null || draggingRef.current) {
      // At the start the current distance is the reference; after a drag, re-base so the current step's zoom holds.
      o.baseR = o.base === null ? sph.radius : sph.radius / DEMO_STEPS[demoStep].zoom;
      o.base = sph.theta - demoStep * STEP_TURN;
    } else {
      const kt = reducedMotion ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 1.8);
      const want = o.base + demoStep * STEP_TURN;
      const diff = Math.atan2(Math.sin(want - sph.theta), Math.cos(want - sph.theta));
      const dr = o.baseR * DEMO_STEPS[demoStep].zoom - sph.radius;
      if (Math.abs(diff) > 1e-4 || Math.abs(dr) > 1e-3) {
        sph.theta += diff * kt;
        sph.radius += dr * kt;
        c.object.position.copy(c.target).add(tmp.setFromSpherical(sph));
        moved = true;
      }
    }
    if (moved) c.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      target={target}
      enablePan={false}
      enableZoom={!hero}
      enableDamping
      dampingFactor={0.075}
      minDistance={2.6}
      maxDistance={8}
      minPolarAngle={hero ? 0.35 : 0}
      maxPolarAngle={hero ? Math.PI * 0.56 : Math.PI}
      autoRotate={!hero && !reducedMotion}
      autoRotateSpeed={0.55}
      onStart={() => {
        draggingRef.current = true;
        if (controlsRef.current) controlsRef.current.autoRotate = false;
        onInteract?.();
      }}
      onEnd={() => {
        draggingRef.current = false;
      }}
    />
  );
}

export default function NodeScene(props: NodeSceneProps) {
  const hero = props.mode === "hero";
  const progressRef = useRef(0);
  const draggingRef = useRef(false);
  const down = useRef<[number, number]>([0, 0]);
  const controlsRef = useRef<OrbitRef | null>(null);
  const labelEls = useRef<(HTMLButtonElement | null)[]>([]);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const selectedPart = props.selected ? PARTS.find((p) => p.id === props.selected) ?? null : null;
  // Parts named in the current walkthrough step get their label shown while assembled.
  // During exploded 1-by-1 component spotlight (selected !== null), hide the other 10 pills to keep the stage clean.
  const demoFocus = props.demoStep != null ? DEMO_STEPS[props.demoStep].focus : null;
  const labelShown = (id: PartId) => (props.exploded && props.selected === null) || (demoFocus?.includes(id) ?? false);

  useEffect(() => {
    if (hero) return;
    document.body.style.cursor = props.hovered !== null ? "pointer" : "";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hero, props.hovered]);

  const model = (
    <>
      <Part id={1}>
        <Sensor />
      </Part>
      <Part id={2}>
        <Arm />
      </Part>
      <Part id={3}>
        <PoleAndFoundation />
      </Part>
      <Part id={4}>
        <Casing />
      </Part>
      <Part id={5}>
        <CableGlands />
      </Part>
      <Part id={6}>
        <Mcu />
      </Part>
      <Part id={7}>
        <LoraRadio />
      </Part>
      <Part id={8}>
        <ChargeController />
      </Part>
      <Part id={9}>
        <Battery />
      </Part>
      <Part id={10}>
        <SolarPanel />
      </Part>
      <Part id={11}>
        <Antenna />
      </Part>
      <Context reducedMotion={props.reducedMotion} />
      <DemoEffects />
    </>
  );

  return (
    <div
      data-node-stage
      tabIndex={0}
      role="application"
      aria-label={
        hero
          ? "Mockup 3D node pantau rob. Seret atau tekan tombol panah untuk memutar alat."
          : "Penampil 3D node pantau rob. Seret atau tekan tombol panah untuk memutar, gulir untuk zoom."
      }
      className={
        hero
          ? "absolute inset-0 cursor-grab outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-primary"
          : "absolute inset-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-primary"
      }
      onPointerDown={(e) => (down.current = [e.clientX, e.clientY])}
      onKeyDown={(e) => {
        const d = KEYS[e.key];
        const c = controlsRef.current;
        if (!d || !c) return;
        e.preventDefault();
        c.autoRotate = false;
        orbitBy(c, d[0], d[1]);
        props.onInteract?.();
      }}
    >
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [2.4, 2.6, 4.4], fov: 34, near: 0.1, far: 50 }}
        gl={{ antialias: true, alpha: true }}
        onCreated={() => {
          requestAnimationFrame(() => props.onReady?.());
        }}
        onPointerMissed={(e) => {
          if (Math.hypot(e.clientX - down.current[0], e.clientY - down.current[1]) < 6) props.onMiss();
        }}
      >
        <SceneCtx.Provider value={props}>
          <ProgressCtx.Provider value={progressRef}>
            <ProgressDriver progressRef={progressRef} />
            <hemisphereLight args={["#ffffff", "#cbd5e1", 1.85]} />
            <directionalLight
              position={[3, 6, 4]}
              intensity={1.75}
              color="#fffdf5"
              castShadow
              shadow-mapSize={[1024, 1024]}
              shadow-camera-left={-2.5}
              shadow-camera-right={2.5}
              shadow-camera-top={3}
              shadow-camera-bottom={-1}
              shadow-bias={-0.0004}
            />
            <directionalLight position={[-4, 2, -3]} intensity={0.65} color="#bae6fd" />
            {hero ? (
              <Turntable active draggingRef={draggingRef}>
                {model}
              </Turntable>
            ) : (
              model
            )}
            <ContactShadows position={[0.6, -0.081, 0.15]} scale={[2.1, 1.35]} opacity={0.28} blur={2.4} far={3} resolution={512} color="#0c1e33" />
            {!hero && (
              <LabelTracker
                elsRef={labelEls}
                popupRef={popupRef}
                selected={props.selected}
              />
            )}
            <Controls
              controlsRef={controlsRef}
              reducedMotion={props.reducedMotion}
              resetKey={props.resetKey}
              hero={hero}
              draggingRef={draggingRef}
              onInteract={props.onInteract}
              demo={demoFocus !== null}
            />
          </ProgressCtx.Provider>
        </SceneCtx.Provider>
      </Canvas>
      {!hero && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">

          {/* Clickable callout pills around the exploded 3D parts */}
          {PARTS.map((p) => {
            const state: PartState =
              props.selected === p.id ? "selected" : props.selected !== null ? "dim" : props.hovered === p.id ? "hover" : "normal";
            return (
              <button
                key={p.id}
                type="button"
                ref={(el) => {
                  labelEls.current[p.id - 1] = el;
                }}
                onClick={() => props.onPartClick(p.id)}
                onPointerEnter={() => props.onHover(p.id)}
                onPointerLeave={() => props.onHover(null)}
                className="node-label"
                data-show={labelShown(p.id) && props.selected !== p.id}
                data-state={state}
              >
                <b>{p.id}</b>
                {!props.compactLabels && <span>{p.name}</span>}
              </button>
            );
          })}

          {/* Detail popup beside the selected component on sm+ desktop (mobile renders compact dock below canvas). */}
          {selectedPart && props.exploded && (
            <div ref={popupRef} className="nv-popup hidden sm:block" data-side="right" role="region" aria-live="polite" aria-label={`Detail ${selectedPart.name}`}>
              <div key={selectedPart.id} className="nv-popup-card pointer-events-auto">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-caption font-bold text-white tabular-nums">
                      {selectedPart.id}
                    </span>
                    <h3 className="font-heading text-[15px] leading-5 font-semibold text-n-900">{selectedPart.name}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => props.onMiss()}
                    aria-label="Tutup penjelasan"
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-n-400 transition-colors hover:bg-n-100 hover:text-n-900"
                  >
                    ×
                  </button>
                </div>
                <p className="mt-2.5 text-small leading-5 text-n-700">{selectedPart.fn}</p>
                {selectedPart.spec && (
                  <p className="mt-2 border-t border-n-200 pt-2 text-caption text-n-500">
                    <strong className="font-semibold text-n-700">Target rancangan:</strong> {selectedPart.spec}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
