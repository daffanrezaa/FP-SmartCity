"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Scroll-triggered section reveal using IntersectionObserver.
 * Drops transform completely once visible so `position: fixed` overlays inside children
 * (like the fullscreen 3D walkthrough) are never trapped inside a transform containing block.
 */
export function RevealSection({
  children,
  className,
  delay = 0,
  id,
  as: Tag = "section",
  ariaLabelledBy,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  id?: string;
  as?: "section" | "div" | "footer";
  ariaLabelledBy?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.14, rootMargin: "0px 0px -64px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as never}
      id={id}
      aria-labelledby={ariaLabelledBy}
      style={{ transitionDelay: visible ? `${delay}ms` : "0ms" }}
      className={cn(
        "transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transform-none motion-reduce:opacity-100 motion-reduce:transition-none",
        visible ? "opacity-100" : "translate-y-12 scale-[0.975] opacity-0",
        className,
      )}
    >
      {children}
    </Tag>
  );
}
