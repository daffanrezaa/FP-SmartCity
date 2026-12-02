"use client";
import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { HOME_BY_ROLE, canAccess } from "@/lib/access";
import { useHydrated } from "@/store/hydration";
import { useSessionStore } from "@/store/session-store";
import { toast } from "@/store/ui-store";

/**
 * Client-side guard (design.md §1.2). Until stores hydrate — or while redirecting —
 * renders `fallback` (a shell skeleton), never the page content.
 */
export function RoleGuard({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const hydrated = useHydrated();
  const session = useSessionStore((s) => s.session);
  const pathname = usePathname();
  const router = useRouter();
  const allowed = Boolean(session && canAccess(session.role, pathname));

  useEffect(() => {
    if (!hydrated || allowed) return;
    if (!session) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    } else {
      toast({ tone: "info", title: "Tidak tersedia", description: "Halaman ini tidak tersedia untuk peran Anda." });
      router.replace(HOME_BY_ROLE[session.role]);
    }
  }, [hydrated, allowed, session, pathname, router]);

  return hydrated && allowed ? children : fallback;
}
