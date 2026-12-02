"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

const LINKS = [
  { id: "hero", label: "Beranda" },
  { id: "pantau", label: "Pantau Rob" },
  { id: "fitur", label: "Fitur Utama" },
  { id: "bedah", label: "Bedah Alat" },
] as const;

export function FloatingNav() {
  const [active, setActive] = useState<string>("hero");
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  // Sliding pill geometry
  const navRef = useRef<HTMLElement | null>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const lockUntil = useRef<number>(0);
  const [pill, setPill] = useState<{ left: number; width: number; ready: boolean }>({ left: 0, width: 0, ready: false });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const els = LINKS.map((l) => document.getElementById(l.id)).filter(Boolean) as HTMLElement[];
    if (!els.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (Date.now() < lockUntil.current) return;
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible?.target.id) setActive(visible.target.id);
      },
      { threshold: [0.15, 0.4, 0.7], rootMargin: "-20% 0px -35% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  // Measure active link position for smooth sliding indicator
  useLayoutEffect(() => {
    const update = () => {
      const el = linkRefs.current[active];
      if (!el) return;
      setPill({ left: el.offsetLeft, width: el.offsetWidth, ready: true });
    };
    update();
    const ro = navRef.current ? new ResizeObserver(update) : null;
    if (navRef.current && ro) ro.observe(navRef.current);
    window.addEventListener("resize", update);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [active]);

  const jumpTo = (id: string) => {
    lockUntil.current = Date.now() + 700;
    setActive(id);
    setOpen(false);
  };

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-50 px-3 sm:top-4 sm:px-6 lg:px-10">
      <div
        className={cn(
          "pointer-events-auto mx-auto flex h-14 max-w-[1680px] items-center justify-between gap-3 rounded-2xl bg-white/95 px-3 sm:px-5",
          "transition-shadow duration-200",
          scrolled ? "shadow-pop" : "shadow-card",
        )}
      >
        <a href="#hero" onClick={() => jumpTo("hero")} className="flex items-center gap-2.5 rounded-lg py-1 pr-2 focus-visible:outline-offset-4">
          <BrandLogo size="md" />
          <span className="font-heading text-[15px] leading-5 font-semibold tracking-[-0.015em] text-n-900">Pantau Pesisir</span>
        </a>

        <nav
          ref={navRef}
          aria-label="Navigasi halaman utama"
          className="relative hidden items-center gap-1 rounded-xl bg-n-50 p-1 md:flex"
        >
          {/* Sliding active background pill */}
          <span
            aria-hidden
            className={cn(
              "pointer-events-none absolute top-1 bottom-1 left-0 rounded-lg bg-white shadow-card transition-[transform,width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              pill.ready ? "opacity-100" : "opacity-0",
            )}
            style={{
              width: pill.width,
              transform: `translate3d(${pill.left}px, 0, 0)`,
            }}
          />
          {LINKS.map((l) => {
            const isCurrent = active === l.id;
            return (
              <a
                key={l.id}
                ref={(el) => {
                  linkRefs.current[l.id] = el;
                }}
                href={`#${l.id}`}
                onClick={() => jumpTo(l.id)}
                aria-current={isCurrent ? "location" : undefined}
                className={cn(
                  "relative z-10 rounded-lg px-3.5 py-1.5 text-small transition-colors duration-200",
                  isCurrent ? "font-semibold text-n-900" : "font-medium text-n-500 hover:text-n-900",
                )}
              >
                {l.label}
              </a>
            );
          })}
        </nav>

        <div className="hidden items-center md:flex">
          <Link href="/login" className={buttonClass("primary", "sm")}>
            Masuk
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? "Tutup navigasi" : "Buka navigasi"}
          className="grid h-10 w-10 place-items-center rounded-xl text-n-700 transition-colors hover:bg-n-100 md:hidden"
        >
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {open && (
        <div className="pointer-events-auto mx-auto mt-2 max-w-[1680px] animate-pop-in rounded-2xl bg-white p-3 shadow-pop md:hidden">
          <nav aria-label="Navigasi mobile" className="flex flex-col gap-1">
            {LINKS.map((l) => (
              <a
                key={l.id}
                href={`#${l.id}`}
                onClick={() => jumpTo(l.id)}
                className={cn(
                  "flex h-11 items-center rounded-xl px-3.5 text-body font-medium transition-colors",
                  active === l.id ? "bg-n-100 font-semibold text-n-900" : "text-n-700 hover:bg-n-50",
                )}
              >
                {l.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 pt-2">
            <Link href="/login" onClick={() => setOpen(false)} className={buttonClass("primary", "lg", "w-full")}>
              Masuk Dashboard
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
