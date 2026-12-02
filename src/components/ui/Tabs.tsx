"use client";
import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";

export interface TabItem<K extends string> {
  key: K;
  label: string;
  count?: number;
}

/** Arrow-key navigation shared by Tabs and Segmented. */
function useArrowNav<K extends string>(items: TabItem<K>[], value: K, onChange: (k: K) => void) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const i = items.findIndex((t) => t.key === value);
    const next = (i + (e.key === "ArrowRight" ? 1 : -1) + items.length) % items.length;
    onChange(items[next].key);
    refs.current[next]?.focus();
  };
  return { refs, onKeyDown };
}

/** Page tabs with underline. Render the panel yourself based on `value`. */
export function Tabs<K extends string>({ items, value, onChange, label }: { items: TabItem<K>[]; value: K; onChange: (k: K) => void; label: string }) {
  const { refs, onKeyDown } = useArrowNav(items, value, onChange);
  return (
    <div role="tablist" aria-label={label} className="flex overflow-x-auto overflow-y-hidden border-b border-n-100 [scrollbar-width:none]" onKeyDown={onKeyDown}>
      {items.map((t, i) => {
        const active = t.key === value;
        return (
          <button
            key={t.key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.key)}
            className={cn(
              "-mb-px mr-6 flex h-10 items-center gap-2 border-b-2 px-1 text-body whitespace-nowrap transition-colors",
              active ? "border-primary font-semibold text-primary" : "border-transparent font-medium text-n-500 hover:text-n-900",
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums", active ? "bg-teal-50 text-primary" : "bg-n-100 text-n-600")}>
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Shadow-first segmented control (24 jam | 7 hari | 30 hari, CSV | PDF). role="radiogroup". */
export function Segmented<K extends string>({ items, value, onChange, label }: { items: TabItem<K>[]; value: K; onChange: (k: K) => void; label: string }) {
  const { refs, onKeyDown } = useArrowNav(items, value, onChange);
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex max-w-full overflow-x-auto rounded-xl bg-n-50 p-1 shadow-[inset_0_1px_2px_rgb(12_30_51/0.05)] [scrollbar-width:none]"
      onKeyDown={onKeyDown}
    >
      {items.map((t, i) => {
        const active = t.key === value;
        return (
          <button
            key={t.key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(t.key)}
            className={cn(
              "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-caption font-medium whitespace-nowrap transition-[background-color,color,box-shadow] duration-150",
              active ? "bg-white font-semibold text-n-900 shadow-card" : "text-n-500 hover:text-n-900",
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span className={cn("tabular-nums", active ? "text-primary" : "text-n-400")}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
