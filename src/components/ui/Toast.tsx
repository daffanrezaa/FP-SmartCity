"use client";
import Link from "next/link";
import { X } from "lucide-react";
import { useUiStore } from "@/store/ui-store";

/** Minimal bottom-right toast stack: pure white card, clean text, optional action, close button. */
export function Toaster() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex max-w-[calc(100vw-2rem)] flex-col items-end gap-2">
      {toasts.map((t) => {
        const urgent = t.tone === "danger" || t.tone === "offline";
        return (
          <div
            key={t.id}
            role={urgent ? "alert" : "status"}
            className="pointer-events-auto flex w-auto max-w-[300px] animate-toast-in items-start gap-2.5 rounded-xl bg-white/95 px-3.5 py-2.5 shadow-pop backdrop-blur-md"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate text-[13px] leading-snug font-semibold text-n-900">{t.title}</p>
                {t.action && (
                  <Link
                    href={t.action.href}
                    onClick={() => dismiss(t.id)}
                    className="shrink-0 rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
                  >
                    {t.action.label}
                  </Link>
                )}
              </div>
              {t.description && <p className="mt-0.5 text-[12px] leading-snug text-n-500">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Tutup notifikasi"
              className="-mr-1 grid h-5 w-5 shrink-0 place-items-center rounded-md text-n-400 transition-colors hover:bg-n-50 hover:text-n-900"
            >
              <X size={13} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
