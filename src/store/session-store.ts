"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Session } from "@/lib/types";

interface SessionState {
  session: Session | null;
  signIn: (s: Session) => void;
  /** "Ganti peran" — clears the session but keeps demo data. */
  signOut: () => void;
}

export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      session: null,
      signIn: (session) => set({ session }),
      signOut: () => set({ session: null }),
    }),
    { name: "pp-session", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);
