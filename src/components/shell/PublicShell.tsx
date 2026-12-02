"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Map, MessageSquarePlus, Search, Waves } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { SimulatorRunner } from "@/components/sim/SimulatorRunner";
import { cn } from "@/lib/cn";

const TABS = [
  { href: "/publik", label: "Status", icon: Waves },
  { href: "/publik/peta", label: "Peta", icon: Map },
  { href: "/publik/lapor", label: "Lapor", icon: MessageSquarePlus },
  { href: "/publik/cek", label: "Cek", icon: Search },
];

/**
 * Public portal shell (mobile-first): shadow-first glass header + bottom tab bar (<768).
 */
export function PublicShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/publik" ? pathname === "/publik" : pathname.startsWith(href));

  return (
    <div className="pp-ambient-bg flex min-h-screen flex-col text-base">
      {/* Keeps rob status moving when the portal is opened on its own; no internal alarm toasts. */}
      <SimulatorRunner toasts={false} />
      <header className="sticky top-0 z-20 bg-white/90 shadow-[0_1px_16px_rgb(12_30_51/0.05)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-2.5 px-4">
          <Link href="/" className="flex items-center gap-2.5 font-heading text-[15px] font-semibold tracking-[-0.015em] text-n-900">
            <BrandLogo size="sm" />
            <span>Pantau Pesisir</span>
          </Link>
          <span className="hidden rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-primary sm:inline-flex">Portal Warga</span>
          <Link href="/login" className="ml-auto rounded-xl px-2.5 py-1.5 text-caption font-semibold text-primary transition-colors hover:bg-teal-50 md:px-3 md:text-small">
            Masuk
          </Link>
        </div>
        <nav aria-label="Navigasi portal" className="mx-auto hidden h-11 max-w-3xl items-center gap-2 px-4 md:flex">
          {TABS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              aria-current={isActive(t.href) ? "page" : undefined}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-small transition-colors",
                isActive(t.href) ? "bg-teal-50 font-semibold text-primary" : "font-medium text-n-500 hover:bg-n-50 hover:text-n-900",
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 p-4 pb-28 md:pb-8">{children}</main>

      <nav aria-label="Navigasi portal" className="fixed inset-x-0 bottom-0 z-20 grid h-16 grid-cols-4 bg-white/95 shadow-[0_-4px_20px_rgb(12_30_51/0.08)] backdrop-blur-md md:hidden">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = isActive(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={cn("flex min-h-12 flex-col items-center justify-center gap-0.5 text-caption", active ? "font-semibold text-primary" : "text-n-500")}
            >
              <Icon size={20} strokeWidth={active ? 2 : 1.75} aria-hidden />
              {t.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
