"use client";

import "./node-viewer.css";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Boxes, Check, Combine, ListOrdered, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { LoadingScreen } from "@/components/ui/LoadingScreen";
import { cn } from "@/lib/cn";
import { PARTS, type PartId } from "./parts";
import { DEMO_STEPS } from "./steps";

const STEP_MS = 3400;
const PART_MS = 2200;

const NodeScene = dynamic(() => import("./NodeScene"), {
  ssr: false,
  loading: () => <LoadingScreen variant="inline" label="Menyiapkan prototipe" />,
});

let webglCache: boolean | undefined;
function hasWebGL() {
  if (webglCache === undefined) {
    try {
      const c = document.createElement("canvas");
      webglCache = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      webglCache = false;
    }
  }
  return webglCache;
}

function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

const noop = () => () => {};

/**
 * Full-width interactive 3D dissection & inline animated walkthrough stage.
 * Clicking "Cara kerja" displays the 3-column walkthrough directly inline (no popup/backdrop),
 * preserving the giant left step number, centered 3D model, and animated right explanation + stepper.
 */
export function NodeViewer() {
  const webgl = useSyncExternalStore(noop, hasWebGL, () => true);
  const reducedMotion = useMedia("(prefers-reduced-motion: reduce)");
  const compactLabels = useMedia("(max-width: 639px)");

  const [exploded, setExploded] = useState(false);
  const [selected, setSelected] = useState<PartId | null>(null);
  const [partAuto, setPartAuto] = useState(false);
  const [hovered, setHovered] = useState<PartId | null>(null);

  // Inline walkthrough state (auto-plays continuously when active)
  const [demoStep, setDemoStep] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);

  const activeDemo = demoStep !== null;
  const demo = demoStep !== null ? DEMO_STEPS[demoStep] : null;
  const selectedPart = exploded && selected !== null ? PARTS.find((p) => p.id === selected) ?? null : null;
  const last = DEMO_STEPS.length - 1;

  const choose = (id: PartId) => {
    setExploded(true);
    setPartAuto(false);
    setSelected((cur) => (cur === id ? null : id));
  };

  const toggleExplode = () => {
    setDemoStep(null);
    setPlaying(false);
    if (exploded) {
      setExploded(false);
      setSelected(null);
      setPartAuto(false);
    } else {
      setExploded(true);
      setSelected(PARTS[0].id);
      setPartAuto(true);
    }
  };

  const startDemo = () => {
    setExploded(false);
    setSelected(null);
    setPartAuto(false);
    setDemoStep(0);
    setPlaying(true);
  };

  const stopDemo = useCallback(() => {
    setDemoStep(null);
    setPlaying(false);
  }, []);

  const jumpToStep = (i: number) => {
    setDemoStep(Math.max(0, Math.min(last, i)));
    setPlaying(true);
  };

  // Automatic 1-by-1 component tour when exploded (brisk 2.2s per part)
  useEffect(() => {
    if (!exploded || !partAuto || selected === null) return;
    const t = window.setTimeout(() => {
      setSelected((cur) => {
        if (cur === null) return null;
        const idx = PARTS.findIndex((p) => p.id === cur);
        return PARTS[(idx + 1) % PARTS.length].id;
      });
    }, PART_MS);
    return () => window.clearTimeout(t);
  }, [exploded, partAuto, selected]);

  // Automatic continuous step advancement
  useEffect(() => {
    if (!playing || demoStep === null) return;
    const t = window.setTimeout(() => {
      setDemoStep((s) => (s === null ? null : s >= last ? 0 : s + 1));
    }, STEP_MS);
    return () => window.clearTimeout(t);
  }, [playing, demoStep, last]);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl bg-white shadow-float",
        activeDemo
          ? "flex min-h-[520px] flex-col lg:grid lg:h-[clamp(440px,calc(100svh-180px),620px)] lg:grid-cols-[200px_minmax(0,1fr)_340px] xl:grid-cols-[240px_minmax(0,1fr)_380px]"
          : "flex flex-col sm:block sm:h-[500px] lg:h-[clamp(440px,calc(100svh-180px),620px)]",
      )}
    >
      {/* Top-right inline Close button while Cara kerja is active */}
      {activeDemo && (
        <button
          type="button"
          onClick={stopDemo}
          aria-label="Tutup tampilan cara kerja"
          className="absolute top-4 right-4 z-30 inline-flex h-10 items-center gap-1.5 rounded-xl bg-n-50 px-3.5 text-small font-semibold text-n-700 transition-colors hover:bg-n-100 hover:text-n-900"
        >
          <X size={16} aria-hidden />
          <span>Tutup</span>
        </button>
      )}

      {/* LEFT COLUMN (Desktop): Giant animated step number */}
      {activeDemo && demo && demoStep !== null && (
        <div className="hidden flex-col items-center justify-center px-6 lg:flex">
          <div key={`num-${demoStep}`} className="nv-num-enter text-center select-none">
            <span className="block font-heading text-[clamp(6.5rem,11vw,10.5rem)] leading-none font-bold tracking-[-0.06em] text-primary tabular-nums">
              {demoStep + 1}
            </span>
          </div>
        </div>
      )}

      {/* Mobile-only top-centered mode buttons above 3D stage */}
      {webgl && !activeDemo && (
        <div className="flex justify-center gap-2 px-3.5 pt-3.5 pb-1 sm:hidden">
          <Button
            size="sm"
            variant={exploded ? "secondary" : "primary"}
            icon={exploded ? <Combine size={15} aria-hidden /> : <Boxes size={15} aria-hidden />}
            aria-pressed={exploded}
            onClick={toggleExplode}
          >
            {exploded ? "Rakit kembali" : "Bedah komponen"}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={<ListOrdered size={15} aria-hidden />}
            onClick={startDemo}
          >
            Cara kerja
          </Button>
        </div>
      )}

      {/* CENTER COLUMN: Live 3D Stage */}
      <div className={cn("relative", activeDemo ? "h-[300px] sm:h-[380px] lg:h-full" : "h-[310px] w-full sm:h-full")}>
        {webgl ? (
          <NodeScene
            exploded={exploded}
            selected={selected}
            hovered={hovered}
            reducedMotion={reducedMotion}
            compactLabels={compactLabels}
            resetKey={0}
            demoStep={demoStep}
            onHover={setHovered}
            onPartClick={(id) => {
              if (demoStep !== null) return;
              if (exploded) choose(id);
              else {
                setExploded(true);
                setSelected(PARTS[0].id);
                setPartAuto(true);
              }
            }}
            onMiss={() => {
              setSelected(null);
              setPartAuto(false);
            }}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- static fallback screenshot */}
            <img src="/images/node-rob-3d.png" alt="Gambar statis node pantau rob" className="max-h-[85%] w-auto object-contain" />
          </div>
        )}

        {/* Inline mode buttons (top-center on sm+ desktop) */}
        {webgl && !activeDemo && (
          <div className="absolute top-4 left-1/2 z-20 hidden -translate-x-1/2 flex-wrap justify-center gap-2 sm:flex">
            <Button
              size="md"
              variant={exploded ? "secondary" : "primary"}
              icon={exploded ? <Combine size={16} aria-hidden /> : <Boxes size={16} aria-hidden />}
              aria-pressed={exploded}
              onClick={toggleExplode}
            >
              {exploded ? "Rakit kembali" : "Bedah komponen"}
            </Button>
            <Button
              size="md"
              variant="secondary"
              icon={<ListOrdered size={16} aria-hidden />}
              onClick={startDemo}
            >
              Cara kerja
            </Button>
          </div>
        )}
      </div>

      {/* Mobile-only compact part info docked cleanly BELOW the 3D stage (never covers model) */}
      {webgl && !activeDemo && selectedPart && (
        <div
          key={selectedPart.id}
          role="region"
          aria-live="polite"
          aria-label={`Detail ${selectedPart.name}`}
          className="animate-fade-up border-t border-n-100 bg-n-50/70 px-4 py-3 sm:hidden"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-bold text-white tabular-nums">
                {selectedPart.id}
              </span>
              <h3 className="truncate font-heading text-[13.5px] leading-5 font-semibold text-n-900">{selectedPart.name}</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setPartAuto(false);
              }}
              aria-label="Tutup penjelasan"
              className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-n-400 hover:bg-n-100 hover:text-n-900"
            >
              <X size={14} aria-hidden />
            </button>
          </div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-n-700">{selectedPart.fn}</p>
          {selectedPart.spec && (
            <p className="mt-1 text-[11px] leading-snug text-n-500">
              <strong className="font-semibold text-n-700">Target:</strong> {selectedPart.spec}
            </p>
          )}
        </div>
      )}

      {/* RIGHT COLUMN (Desktop) / BOTTOM (Mobile): Animated concise explanation + stepper */}
      {activeDemo && demo && demoStep !== null && (
        <div
          role="region"
          aria-label="Penjelasan otomatis cara kerja node"
          className="flex flex-col justify-center px-5 pb-6 sm:px-7 sm:pb-7 lg:py-12 lg:pr-10 lg:pl-4"
        >
          {/* Mobile compact number indicator */}
          <div className="mb-2 flex items-baseline gap-2 lg:hidden">
            <span key={`mnum-${demoStep}`} className="nv-num-enter font-heading text-[36px] leading-none font-bold text-primary tabular-nums">
              {demoStep + 1}
            </span>
          </div>

          <div key={`copy-${demoStep}`} aria-live="polite">
            <h3 className="nv-copy-enter font-heading text-[20px] leading-7 font-bold tracking-[-0.015em] text-n-900 sm:text-[24px] sm:leading-8">
              {demo.title}
            </h3>
            <p className="nv-copy-enter nv-delay-1 mt-2.5 text-small leading-6 text-n-700 sm:text-[15px] sm:leading-6">{demo.text}</p>
          </div>

          {/* Stepper: numbered nodes on a rail; the current node counts down with a ring and fills the rail to the next. */}
          <ol className="nv-stepper mt-7" aria-label="Tahapan siklus kerja">
            {DEMO_STEPS.map((s, i) => {
              const isCurrent = i === demoStep;
              const isDone = i < demoStep;
              const run = { "--step-ms": `${STEP_MS}ms`, animationPlayState: playing ? "running" : "paused" } as CSSProperties;
              return (
                <li key={s.fx} className="nv-step" data-state={isCurrent ? "current" : isDone ? "done" : "todo"}>
                  {i < last && (
                    <span className="nv-rail" aria-hidden>
                      {isDone && <span className="nv-rail-fill nv-rail-full" />}
                      {isCurrent && <span key={`rail-${demoStep}`} className="nv-rail-fill nv-rail-run" style={run} />}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => jumpToStep(i)}
                    aria-label={`Langkah ${i + 1}: ${s.title}`}
                    aria-current={isCurrent ? "step" : undefined}
                    className="nv-dot"
                  >
                    {isCurrent && (
                      <svg key={`ring-${demoStep}`} className="nv-ring" viewBox="0 0 36 36" aria-hidden>
                        <circle cx="18" cy="18" r="16" className="nv-ring-track" />
                        <circle cx="18" cy="18" r="16" className="nv-ring-run" style={run} />
                      </svg>
                    )}
                    <span className="nv-dot-label">{isDone ? <Check size={13} strokeWidth={3} aria-hidden /> : i + 1}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
