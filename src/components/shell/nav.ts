import {
  BellRing,
  ClipboardCheck,
  ClipboardPen,
  Download,
  FileUp,
  LayoutDashboard,
  Map,
  RadioTower,
  RotateCcw,
  SlidersHorizontal,
  Users,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/types";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: Role[];
  /** Count badge source. */
  badge?: "alarms" | "reports";
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const BOTH: Role[] = ["admin", "petugas"];

/** Internal sidebar (design.md §1.3). Add a page here to show it in the sidebar. */
export const INTERNAL_NAV: NavGroup[] = [
  {
    label: "Menu utama",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: BOTH },
      { href: "/peta", label: "Peta", icon: Map, roles: BOTH },
      { href: "/alarm", label: "Alarm", icon: BellRing, roles: BOTH, badge: "alarms" },
      // Petugas may view /simulasi (spec §8); scenario buttons stay admin-only.
      { href: "/simulasi", label: "Simulasi", icon: Workflow, roles: BOTH },
    ],
  },
  {
    label: "Operasional",
    items: [
      { href: "/input-manual", label: "Input manual", icon: ClipboardPen, roles: BOTH },
      { href: "/verifikasi", label: "Verifikasi laporan", icon: ClipboardCheck, roles: BOTH, badge: "reports" },
      { href: "/ekspor", label: "Ekspor", icon: Download, roles: BOTH },
    ],
  },
  {
    label: "Pengaturan",
    items: [
      { href: "/admin/pengguna", label: "Pengguna", icon: Users, roles: ["admin"] },
      { href: "/admin/ambang", label: "Ambang", icon: SlidersHorizontal, roles: ["admin"] },
      { href: "/admin/perangkat", label: "Perangkat", icon: RadioTower, roles: ["admin"] },
      { href: "/admin/impor", label: "Impor data resmi", icon: FileUp, roles: ["admin"] },
      { href: "/admin/demo", label: "Data demo", icon: RotateCcw, roles: ["admin"] },
    ],
  },
];

/** Topbar title by path. Detail pages fall back to the ID in the URL. */
export function titleForPath(path: string): string {
  for (const g of INTERNAL_NAV) for (const i of g.items) if (path === i.href || path.startsWith(`${i.href}/`)) return i.label;
  if (path.startsWith("/titik/")) return "Detail titik";
  return "Pantau Pesisir";
}
