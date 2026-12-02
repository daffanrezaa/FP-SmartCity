"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LoadingScreen } from "@/components/ui/LoadingScreen";

const NodeScene = dynamic(() => import("@/components/node-viewer/NodeScene"), {
  ssr: false,
  loading: () => null,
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

const noop = () => () => {};

/**
 * Opening Hero frame (100svh):
 * Uses direct DOM transform refs for scroll parallax (zero React re-renders while scrolling),
 * paired with a soft bold white outline on the hero wordmark.
 */
export function HeroShowcase() {
  const webgl = useSyncExternalStore(noop, hasWebGL, () => true);
  const [sceneReady, setSceneReady] = useState(false);
  const [splashMounted, setSplashMounted] = useState(true);

  const backTopRef = useRef<HTMLSpanElement>(null);
  const backBotRef = useRef<HTMLSpanElement>(null);
  const frontTopRef = useRef<HTMLSpanElement>(null);
  const frontBotRef = useRef<HTMLSpanElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const handleReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  // Safety fallback so splash always clears promptly even on slow devices or non-WebGL browsers
  useEffect(() => {
    const t = window.setTimeout(() => setSceneReady(true), webgl ? 1600 : 350);
    return () => window.clearTimeout(t);
  }, [webgl]);

  // Unmount splash overlay after its smooth 500ms fade-out completes
  useEffect(() => {
    if (!sceneReady) return;
    const t = window.setTimeout(() => setSplashMounted(false), 520);
    return () => window.clearTimeout(t);
  }, [sceneReady]);

  // GPU-composited direct transform parallax (zero React state updates during scroll)
  useEffect(() => {
    let raf = 0;
    const apply = () => {
      const y = Math.min(600, window.scrollY);
      const shift = y * 0.14;
      const lift = y * -0.06;
      const leftT = `translate3d(${-shift}px, 0, 0)`;
      const rightT = `translate3d(${shift}px, 0, 0)`;
      if (backTopRef.current) backTopRef.current.style.transform = leftT;
      if (backBotRef.current) backBotRef.current.style.transform = rightT;
      if (frontTopRef.current) frontTopRef.current.style.transform = leftT;
      if (frontBotRef.current) frontBotRef.current.style.transform = rightT;
      if (stageRef.current) stageRef.current.style.transform = `translate3d(0, ${lift}px, 0)`;
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <section
      id="hero"
      className="relative flex min-h-svh flex-col justify-center overflow-hidden px-4 pt-22 pb-10 sm:px-6 sm:pt-24 sm:pb-12 lg:px-10"
    >
      {splashMounted && <LoadingScreen variant="fullscreen" label="Menyiapkan tampilan" hidden={sceneReady} />}

      {/* Typographic Collision Stage: Giant Bold Wordmark + Continuously Rotating 3D Mockup */}
      <div className="relative mx-auto flex h-[360px] w-full max-w-[1680px] flex-col items-center justify-center sm:h-[480px] lg:h-[580px]">
        {/* Back Layer (z-0): Giant bold typography with scroll parallax */}
        <div className="pointer-events-none relative z-0 flex w-full flex-col items-center justify-center text-center select-none animate-hero-rise">
          <h1 className="font-heading text-[clamp(3.3rem,15.5vw,14.5rem)] leading-[0.84] font-bold tracking-[-0.045em] uppercase">
            <span ref={backTopRef} className="block text-[#0C1E33] will-change-transform">
              PANTAU
            </span>
            <span ref={backBotRef} className="block text-[#0284C7] will-change-transform">
              PESISIR
            </span>
          </h1>
        </div>

        {/* Middle Layer (z-10): Auto-rotating + manually draggable 3D hardware mockup */}
        <div
          ref={stageRef}
          className="absolute inset-0 z-10 mx-auto w-full max-w-[1000px] will-change-transform"
          aria-label="Mockup 3D interaktif node pemantau rob"
        >
          {webgl ? (
            <NodeScene
              mode="hero"
              exploded={false}
              selected={null}
              hovered={null}
              reducedMotion={false}
              compactLabels
              resetKey={0}
              onReady={handleReady}
              onHover={() => {}}
              onPartClick={() => {}}
              onMiss={() => {}}
            />
          ) : (
            <div className="grid h-full place-items-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- static fallback */}
              <img src="/images/node-rob-3d.png" alt="Mockup node pantau rob" className="max-h-[82%] w-auto object-contain" />
            </div>
          )}
        </div>

        {/* Front Ghost Stroke Layer (z-20): Crisp hollow outline slicing over the hardware silhouette */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center text-center select-none animate-hero-rise"
        >
          <div
            className="font-heading text-[clamp(3.3rem,15.5vw,14.5rem)] leading-[0.84] font-bold tracking-[-0.045em] uppercase text-transparent"
            style={{ WebkitTextStroke: "1.4px rgb(12 30 51 / 0.22)" }}
          >
            <span ref={frontTopRef} className="block will-change-transform">
              PANTAU
            </span>
            <span ref={frontBotRef} className="block will-change-transform">
              PESISIR
            </span>
          </div>
        </div>
      </div>

      {/* Directly below PANTAU PESISIR + 3D stage: clean centered tagline */}
      <p
        className="mx-auto mt-6 max-w-2xl animate-fade-up text-center text-[16px] leading-7 font-medium text-balance text-n-700 sm:mt-8 sm:text-[19px] sm:leading-8"
        style={{ animationDelay: "180ms" }}
      >
        Pemantauan air tanah dan banjir rob pesisir Kota Semarang dalam satu peta terpadu.
      </p>
    </section>
  );
}
