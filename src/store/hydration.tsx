"use client";
import { useEffect, useSyncExternalStore } from "react";
import { useDemoStore } from "./demo-store";
import { useSessionStore } from "./session-store";

/** Rehydrates persisted stores once on the client (stores use skipHydration). */
export function StoreHydrator() {
  useEffect(() => {
    void useSessionStore.persist.rehydrate();
    void useDemoStore.persist.rehydrate();
    // Another tab (e.g. portal publik opened beside the dashboard) wrote state: reload it here,
    // otherwise this tab's next write would overwrite that tab's report/verification.
    const onStorage = (e: StorageEvent) => {
      if (e.key === "pp-demo") void useDemoStore.persist.rehydrate();
      if (e.key === "pp-session") void useSessionStore.persist.rehydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return null;
}

function subscribe(cb: () => void) {
  const a = useSessionStore.persist.onFinishHydration(cb);
  const b = useDemoStore.persist.onFinishHydration(cb);
  return () => {
    a();
    b();
  };
}

const snapshot = () => useSessionStore.persist.hasHydrated() && useDemoStore.persist.hasHydrated();

/** true once both persisted stores are loaded from localStorage. Render skeletons until then. */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
