"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { CircleAlert, Info, X } from "lucide-react";
import { cn } from "@/lib/cn";

/** Shadow-first white surface panel. `flush` removes body padding (tables/maps). */
export function Panel({
  title,
  actions,
  flush,
  className,
  children,
  id,
}: {
  title?: ReactNode;
  actions?: ReactNode;
  flush?: boolean;
  className?: string;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className={cn("rounded-2xl bg-white shadow-card", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-n-100 px-4 py-3 sm:px-5 sm:py-3.5">
          {title && <h2 className="font-heading text-[15px] leading-5 font-semibold tracking-[-0.01em] text-n-900">{title}</h2>}
          {actions}
        </header>
      )}
      <div className={flush ? undefined : "p-4 sm:p-5"}>{children}</div>
    </section>
  );
}

/** Right side panel (desktop) / bottom sheet (<768). Escape closes, focus moves to title. */
export function SidePanel({ title, onClose, children, className }: { title: ReactNode; onClose: () => void; children: ReactNode; className?: string }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titleRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <aside
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 flex h-[60vh] flex-col rounded-t-2xl bg-white shadow-modal",
        "md:static md:z-auto md:h-auto md:w-[360px] md:shrink-0 md:rounded-none md:shadow-[-6px_0_24px_rgb(12_30_51/0.06)]",
        className,
      )}
    >
      <div className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-n-200 md:hidden" aria-hidden />
      <header className="flex h-13 items-center justify-between gap-2 border-b border-n-100 px-5">
        <h2 ref={titleRef} tabIndex={-1} className="font-heading text-[15px] leading-5 font-semibold text-n-900 outline-none">
          {title}
        </h2>
        <button type="button" onClick={onClose} aria-label="Tutup panel" className="grid h-8 w-8 place-items-center rounded-xl text-n-500 transition-colors hover:bg-n-50 hover:text-n-900">
          <X size={16} />
        </button>
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-5">{children}</div>
    </aside>
  );
}

/** Inline borderless soft-tint banner: info or error with optional retry. */
export function Banner({ tone = "info", children, action }: { tone?: "info" | "error"; children: ReactNode; action?: ReactNode }) {
  const Icon = tone === "error" ? CircleAlert : Info;
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={cn(
        "flex items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-small",
        tone === "error" ? "bg-danger-50 text-danger-700" : "bg-teal-50/75 text-n-700",
      )}
    >
      <Icon size={16} className={cn("mt-0.5 shrink-0", tone === "info" && "text-primary")} aria-hidden />
      <div className="flex-1">{children}</div>
      {action}
    </div>
  );
}

/** Pulse skeleton block. */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-n-100", className)} aria-hidden />;
}
