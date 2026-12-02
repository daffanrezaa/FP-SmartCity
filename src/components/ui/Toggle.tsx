"use client";
import { useId, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

/** Shadow-friendly switch 36×20, label on the left. */
export function Toggle({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="inline-flex items-center gap-2.5">
      <label htmlFor={id} className="cursor-pointer text-small font-medium text-n-700">
        {label}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-5 w-9 shrink-0 rounded-full transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50",
          checked ? "bg-primary" : "bg-n-300",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-[left] duration-150",
            checked ? "left-[18px]" : "left-0.5",
          )}
          aria-hidden
        />
      </button>
    </div>
  );
}

/** Native checkbox, 16px, primary coastal blue when checked. */
export function Checkbox({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input type="checkbox" className={cn("h-4 w-4 rounded accent-[#0284C7]", className)} {...rest} />;
}
