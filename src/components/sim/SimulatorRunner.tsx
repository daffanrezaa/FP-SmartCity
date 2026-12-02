"use client";
import { useEffect } from "react";
import { runTick } from "@/sim/engine";
import { useHydrated } from "@/store/hydration";
import { useSessionStore } from "@/store/session-store";
import { BASE_TICK_MS, useSimStore } from "@/store/sim-store";
import { toast } from "@/store/ui-store";

/**
 * Global simulator loop. Mounted once in internal, operator, and public layouts.
 * Toasts for alarms are shown only to admin/petugas, and never in the public portal (`toasts={false}`).
 */
export function SimulatorRunner({ toasts: showToasts = true }: { toasts?: boolean }) {
  const hydrated = useHydrated();
  const running = useSimStore((s) => s.running);
  const speed = useSimStore((s) => s.speed);

  useEffect(() => {
    if (!hydrated || !running) return;
    const id = setInterval(() => {
      const { toasts } = runTick();
      const role = useSessionStore.getState().session?.role;
      if (showToasts && (role === "admin" || role === "petugas")) toasts.forEach(toast);
    }, BASE_TICK_MS / speed);
    return () => clearInterval(id);
  }, [hydrated, running, speed, showToasts]);

  return null;
}
