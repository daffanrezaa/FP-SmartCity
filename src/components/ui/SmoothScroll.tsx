"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Returns true if an ancestor between target and body can consume vertical wheel scrolling. */
function hasInnerScroll(start: EventTarget | null, deltaY: number): boolean {
  let el = start instanceof Element ? start : null;
  while (el && el !== document.body && el !== document.documentElement) {
    // Let OpenLayers maps with wheelZoom enabled handle wheel zooming natively.
    if (el.getAttribute("data-wheel-zoom") === "true") return true;
    const style = window.getComputedStyle(el);
    const oy = style.overflowY;
    if ((oy === "auto" || oy === "scroll" || oy === "overlay") && el.scrollHeight > el.clientHeight + 1) {
      const canUp = deltaY < 0 && el.scrollTop > 0;
      const canDown = deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      if (canUp || canDown) return true;
    }
    el = el.parentElement;
  }
  return false;
}

function maxScrollY(): number {
  return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
}

const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

/**
 * Silky frame-rate-independent inertial smooth scroll (Lenis-style exponential lerp).
 * Never lets async browser scroll events cancel its own rAF loop; yields cleanly to
 * scrollbar drags, keyboard scrolling, touch devices, nested scroll panels, and zoomable maps.
 */
export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const isCoarse = window.matchMedia("(pointer: coarse)").matches;

    let current = window.scrollY;
    let target = window.scrollY;
    let rafId: number | null = null;
    let lastTime = 0;

    const stop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTime = 0;
    };

    const tick = (now: number) => {
      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60;
      lastTime = now;

      const limit = maxScrollY();
      if (target > limit) target = limit;
      if (target < 0) target = 0;

      const diff = target - current;
      if (Math.abs(diff) < 0.35) {
        current = target;
        window.scrollTo({ top: current, behavior: "instant" });
        stop();
        return;
      }

      // Smooth, frame-rate-independent exponential glide (consistent across 60Hz–240Hz).
      const alpha = 1 - Math.exp(-8.5 * dt);
      current += diff * alpha;
      window.scrollTo({ top: current, behavior: "instant" });
      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (rafId === null) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (isCoarse || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

      const factor = e.deltaMode === 1 ? 28 : e.deltaMode === 2 ? window.innerHeight : 1;
      const dy = e.deltaY * factor;
      if (dy === 0) return;
      if (hasInnerScroll(e.target, dy)) return;

      e.preventDefault();
      if (rafId === null) {
        current = window.scrollY;
        target = window.scrollY;
      }
      target = Math.max(0, Math.min(maxScrollY(), target + dy));
      start();
    };

    // Cancel smoothly if the user takes over via keyboard, touch, or scrollbar drag.
    const onKeyDown = (e: KeyboardEvent) => {
      if (SCROLL_KEYS.has(e.key)) stop();
    };
    const onPointerDown = (e: PointerEvent) => {
      // Clicking on the native vertical scrollbar (outside clientWidth) stops inertia immediately.
      if (e.clientX >= document.documentElement.clientWidth) stop();
    };
    const onTouchStart = () => stop();

    const onAnchorClick = (e: MouseEvent) => {
      const link = (e.target instanceof Element ? e.target : null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!link) return;
      const href = link.getAttribute("href");
      if (!href || href === "#") return;
      const dest = document.getElementById(href.slice(1));
      if (!dest) return;

      e.preventDefault();
      const scrollMargin = parseFloat(window.getComputedStyle(dest).scrollMarginTop) || 0;
      const destTop = dest.getBoundingClientRect().top + window.scrollY - scrollMargin;

      if (isCoarse) {
        window.scrollTo({ top: Math.max(0, destTop), behavior: "smooth" });
      } else {
        current = window.scrollY;
        target = Math.max(0, Math.min(maxScrollY(), destTop));
        start();
      }
      if (window.location.hash !== href) {
        window.history.pushState(null, "", href);
      }
    };

    const onResize = () => {
      target = Math.min(target, maxScrollY());
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("click", onAnchorClick);

    return () => {
      stop();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("click", onAnchorClick);
    };
  }, [pathname]);

  return null;
}
