"use client";
// Toast queue (design.md §4.13). Not persisted.
import { create } from "zustand";

export type ToastTone = "success" | "info" | "danger" | "offline";

export interface Toast {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
  action?: { label: string; href: string };
}

interface UiState {
  toasts: Toast[];
  toast: (t: Omit<Toast, "id">) => void;
  dismissToast: (id: number) => void;
}

let seq = 0;
const MAX_TOASTS = 2;

export const useUiStore = create<UiState>()((set) => ({
  toasts: [],
  toast: (t) => {
    const id = ++seq;
    set((s) => ({ toasts: [...s.toasts, { ...t, id }].slice(-MAX_TOASTS) }));
    // Auto-dismiss so toasts never pile up and block tables (4s normal, 7s alerts).
    const ttl = t.tone === "success" || t.tone === "info" ? 4000 : 7000;
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), ttl);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}));

/** Call from anywhere (event handlers, simulator). */
export const toast = (t: Omit<Toast, "id">) => useUiStore.getState().toast(t);
