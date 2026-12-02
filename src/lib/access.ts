// Route access per role (spec §2, design.md §1.1–1.2).
import type { Role } from "./types";

export const HOME_BY_ROLE: Record<Role, string> = {
  admin: "/dashboard",
  petugas: "/dashboard",
  operator: "/operator",
  publik: "/publik",
};

const INTERNAL_PREFIXES = ["/dashboard", "/peta", "/titik", "/alarm", "/simulasi", "/input-manual", "/verifikasi", "/ekspor"];

const startsWith = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`);

export function canAccess(role: Role, path: string): boolean {
  if (startsWith(path, "/publik") || path === "/login") return true;
  if (startsWith(path, "/admin")) return role === "admin";
  if (startsWith(path, "/operator")) return role === "operator";
  if (INTERNAL_PREFIXES.some((p) => startsWith(path, p))) return role === "admin" || role === "petugas";
  return false;
}

/** Scenario buttons on /simulasi are admin-only; petugas has view mode (spec §8). */
export const canRunScenarios = (role?: Role) => role === "admin";
