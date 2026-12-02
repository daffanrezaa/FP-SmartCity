"use client";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { LoadingScreen } from "@/components/ui/LoadingScreen";
import { SimulatorRunner } from "@/components/sim/SimulatorRunner";
import { cn } from "@/lib/cn";
import { companyName } from "@/lib/data/points";
import { useSessionStore } from "@/store/session-store";
import { RoleGuard } from "./RoleGuard";

const TABS = [
  { href: "/operator", label: "Ringkasan" },
  { href: "/operator/ekspor", label: "Ekspor" },
];

/** Stakeholder (Operator) shell: shadow-first glass topbar + bright coastal ambient canvas. */
export function OperatorShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const session = useSessionStore((s) => s.session);
  const signOut = useSessionStore((s) => s.signOut);

  return (
    <RoleGuard fallback={<LoadingScreen variant="fullscreen" />}>
      <SimulatorRunner />
      <div className="pp-ambient-bg min-h-screen">
        <header className="sticky top-0 z-20 bg-white/90 shadow-[0_1px_16px_rgb(12_30_51/0.05)] backdrop-blur-md">
          <div className="mx-auto flex h-15 max-w-6xl items-center gap-2 px-3 sm:gap-5 sm:px-4">
            <Link href="/operator" className="flex shrink-0 items-center gap-2.5 font-heading text-[15px] font-semibold tracking-[-0.015em] text-n-900">
              <BrandLogo size="sm" />
              <span className="hidden sm:inline">Pantau Pesisir</span>
            </Link>
            <nav aria-label="Navigasi stakeholder" className="flex items-center gap-1">
              {TABS.map((t) => {
                const active = t.href === "/operator" ? pathname === "/operator" || pathname.startsWith("/operator/sumur") : pathname.startsWith(t.href);
                return (
                  <Link
                    key={t.href}
                    href={t.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "rounded-full px-2.5 py-1.5 text-small whitespace-nowrap transition-colors sm:px-3.5",
                      active ? "bg-teal-50 font-semibold text-primary" : "font-medium text-n-500 hover:bg-n-50 hover:text-n-900",
                    )}
                  >
                    {t.label}
                  </Link>
                );
              })}
            </nav>
            <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
              <Link
                href="/"
                className="hidden items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-caption font-medium text-n-500 transition-colors hover:bg-n-50 hover:text-n-900 md:inline-flex"
              >
                <ExternalLink size={14} aria-hidden />
                Beranda Publik
              </Link>
              <div className="hidden text-right sm:block">
                <p className="text-caption leading-4 font-semibold text-n-900">{companyName(session?.companyId)}</p>
                <p className="text-[11px] leading-3.5 text-n-500">Stakeholder</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  signOut();
                  router.push("/login");
                }}
                className="h-9 rounded-xl bg-n-50 px-2.5 text-caption font-semibold whitespace-nowrap text-primary transition-colors hover:bg-teal-50 sm:px-3 sm:text-small"
              >
                Ganti peran
              </button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl p-4 lg:p-6">{children}</main>
      </div>
    </RoleGuard>
  );
}
