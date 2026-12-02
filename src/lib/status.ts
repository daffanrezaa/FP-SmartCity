import type { Status } from "./types";

/**
 * Single source of truth for point status (design.md §7, spec §8).
 * Only three states: Normal / Melewati ambang / Tidak aktif.
 */
export function getStatus(input: { value?: number; threshold?: number; offline: boolean }): Status {
  if (input.offline) return "offline";
  if (input.value !== undefined && input.threshold !== undefined && input.value > input.threshold) return "danger";
  return "ok";
}

export const STATUS_LABEL: Record<Status, string> = {
  ok: "Normal",
  danger: "Melewati ambang",
  offline: "Tidak aktif",
};

/** Public portal wording (design.md §3.12). */
export const STATUS_LABEL_PUBLIC: Record<Status, string> = {
  ok: "Normal",
  danger: "Di atas ambang",
  offline: "Data tidak tersedia",
};

/** Worst-first ordering. */
export const STATUS_RANK: Record<Status, number> = { danger: 0, offline: 1, ok: 2 };
