"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronDown, ExternalLink, Menu, Search, X } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { LoadingScreen } from "@/components/ui/LoadingScreen";
import { SimulatorRunner } from "@/components/sim/SimulatorRunner";
import { cn } from "@/lib/cn";
import { ROLE_LABEL } from "@/lib/data/users";
import { useDemoStore } from "@/store/demo-store";
import { ALL_POINTS, activeAlarmCount, pendingReportCount } from "@/store/selectors";
import { useSessionStore } from "@/store/session-store";
import { INTERNAL_NAV, titleForPath } from "./nav";
import { RoleGuard } from "./RoleGuard";

function Wordmark({ compact }: { compact?: boolean }) {
  const logo = <BrandLogo size="md" />;
  if (compact)
    return (
      <Link href="/dashboard" title="Pantau Pesisir" className="grid place-items-center">
        {logo}
        <span className="sr-only">Pantau Pesisir</span>
      </Link>
    );
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5 rounded-xl focus-visible:outline-offset-4">
      {logo}
      <div>
        <p className="font-heading text-[15px] leading-5 font-semibold tracking-[-0.015em] text-n-900">Pantau Pesisir</p>
        <p className="text-[11px] leading-3.5 text-n-400">Pesisir Kota Semarang</p>
      </div>
    </Link>
  );
}

function Sidebar({ compact, onNavigate }: { compact: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const role = useSessionStore((s) => s.session?.role);
  const alarms = useDemoStore(activeAlarmCount);
  const reports = useDemoStore(pendingReportCount);
  const counts = { alarms, reports };

  return (
    <nav
      aria-label="Navigasi utama"
      className="flex h-full flex-col bg-white/95 text-n-500 shadow-[1px_0_24px_rgb(12_30_51/0.06)] backdrop-blur-md"
    >
      <div className={cn("flex h-15 items-center border-b border-n-100", compact ? "justify-center" : "px-4")}>
        <Wordmark compact={compact} />
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4">
        {INTERNAL_NAV.map((g) => {
          const items = g.items.filter((i) => role && i.roles.includes(role));
          if (!items.length) return null;
          return (
            <div key={g.label}>
              {!compact && <p className="mb-1.5 px-2.5 text-[10px] leading-4 font-semibold tracking-[0.08em] uppercase text-n-400">{g.label}</p>}
              <ul className="space-y-1">
                {items.map((i) => {
                  const active = pathname === i.href || pathname.startsWith(`${i.href}/`);
                  const count = i.badge ? counts[i.badge] : 0;
                  const Icon = i.icon;
                  return (
                    <li key={i.href}>
                      <Link
                        href={i.href}
                        onClick={onNavigate}
                        title={compact ? i.label : undefined}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "relative flex h-9.5 items-center gap-2.5 rounded-xl px-3 text-small transition-[background-color,color] duration-150",
                          compact && "justify-center px-0",
                          active
                            ? "bg-teal-50 font-semibold text-primary"
                            : "text-n-600 hover:bg-n-50 hover:text-n-900",
                        )}
                      >
                        <Icon size={16} strokeWidth={active ? 2 : 1.75} className={active ? "text-primary" : "text-n-400"} aria-hidden />
                        {compact ? <span className="sr-only">{i.label}</span> : <span className="flex-1 truncate">{i.label}</span>}
                        {count > 0 && (
                          <span
                            className={cn(
                              "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] leading-none font-semibold text-white tabular-nums",
                              i.badge === "alarms" ? "bg-[#E26A5C]" : "bg-[#0284C7]",
                              compact && "absolute top-0.5 right-0.5 h-4 min-w-4 px-0.5 text-[10px]",
                            )}
                          >
                            {count}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      <div className={cn("border-t border-n-100 px-3 py-3", compact && "text-center")}>
        <Link
          href="/"
          title={compact ? "Beranda Publik" : undefined}
          className={cn(
            "flex h-9.5 items-center gap-2.5 rounded-xl px-3 text-small text-n-600 transition-colors hover:bg-n-50 hover:text-n-900",
            compact && "justify-center px-0",
          )}
        >
          <ExternalLink size={16} strokeWidth={1.75} className="text-n-400" aria-hidden />
          {compact ? <span className="sr-only">Beranda Publik</span> : "Beranda Publik"}
        </Link>
        {!compact && <p className="mt-2 px-3 text-[11px] text-n-400">Prototipe data simulasi</p>}
      </div>
    </nav>
  );
}

function RoleMenu() {
  const session = useSessionStore((s) => s.session);
  const signOut = useSessionStore((s) => s.signOut);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!session) return null;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex h-9.5 items-center gap-2.5 rounded-xl px-2 transition-colors hover:bg-n-50"
      >
        <span className="grid h-7.5 w-7.5 place-items-center rounded-full bg-teal-50 text-caption font-semibold text-primary" aria-hidden>
          {session.userName.slice(0, 1)}
        </span>
        <span className="hidden text-left sm:block">
          <span className="block text-caption leading-4 font-semibold text-n-900">{session.userName}</span>
          <span className="block text-[11px] leading-3.5 text-n-500">{ROLE_LABEL[session.role]}</span>
        </span>
        <span className="sr-only sm:hidden">{`${session.userName}, ${ROLE_LABEL[session.role]}`}</span>
        <ChevronDown size={14} className={cn("text-n-400 transition-transform duration-150", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-30 mt-2 w-52 animate-pop-in rounded-2xl bg-white p-1.5 shadow-pop">
          <div className="border-b border-n-100 px-3 py-2 sm:hidden">
            <p className="text-small font-semibold text-n-900">{session.userName}</p>
            <p className="text-caption text-n-500">{ROLE_LABEL[session.role]}</p>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              signOut();
              router.push("/login");
            }}
            className="flex h-9 w-full items-center rounded-xl px-3 text-left text-small font-medium text-n-900 transition-colors hover:bg-n-50"
          >
            Ganti peran
          </button>
        </div>
      )}
    </div>
  );
}

/** Topbar search: jump to a page or a point ID (Ctrl/⌘ K focuses it). */
function TopSearch() {
  const router = useRouter();
  const role = useSessionStore((s) => s.session?.role);
  const ref = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [miss, setMiss] = useState(false);
  const pages = INTERNAL_NAV.flatMap((g) => g.items).filter((i) => role && i.roles.includes(role));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const term = q.trim().toLowerCase();
    if (!term) return;
    const point = ALL_POINTS.find((p) => p.id.toLowerCase() === term) ?? ALL_POINTS.find((p) => p.id.toLowerCase().startsWith(term));
    const page = pages.find((i) => i.label.toLowerCase().startsWith(term)) ?? pages.find((i) => i.label.toLowerCase().includes(term));
    const href = point ? `/titik/${point.id}` : page?.href;
    setMiss(!href);
    if (href) {
      setQ("");
      router.push(href);
    }
  };

  return (
    <form role="search" onSubmit={submit} className="relative max-w-sm">
      <Search size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-n-400" aria-hidden />
      <input
        ref={ref}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setMiss(false);
        }}
        autoComplete="off"
        aria-label="Cari halaman atau ID titik"
        aria-invalid={miss || undefined}
        placeholder={miss ? "Tidak ditemukan" : "Cari halaman atau ID titik"}
        className="h-9.5 w-full rounded-xl border border-transparent bg-n-50 pr-14 pl-9.5 text-small text-n-900 placeholder:text-n-400 transition-[background-color,border-color,box-shadow] hover:bg-n-100/75 focus:border-primary/40 focus:bg-white focus:ring-2 focus:ring-primary/20 focus:outline-none"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md bg-white px-1.5 py-0.5 font-sans text-[11px] font-medium text-n-500 shadow-card">
        Ctrl K
      </kbd>
    </form>
  );
}

function Topbar({ onMenu }: { onMenu: () => void }) {
  const pathname = usePathname();
  const alarms = useDemoStore(activeAlarmCount);
  return (
    <header className="sticky top-0 z-20 flex h-15 items-center gap-3 bg-white/90 px-4 shadow-[0_1px_16px_rgb(12_30_51/0.05)] backdrop-blur-md lg:px-6">
      <button type="button" onClick={onMenu} aria-label="Buka menu" className="grid h-9 w-9 place-items-center rounded-xl text-n-700 transition-colors hover:bg-n-50 lg:hidden">
        <Menu size={18} />
      </button>
      <p className="flex-1 truncate font-heading text-h3 text-n-900 md:hidden">{titleForPath(pathname)}</p>
      <div className="hidden flex-1 md:block">
        <TopSearch />
      </div>
      <Link href="/alarm" aria-label={`Alarm aktif: ${alarms}`} className="relative grid h-9.5 w-9.5 place-items-center rounded-xl text-n-700 transition-colors hover:bg-n-50">
        <Bell size={18} />
        {alarms > 0 && (
          <span className="absolute top-1 right-1 inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#E26A5C] px-1 text-[10px] leading-none font-semibold text-white tabular-nums">
            {alarms}
          </span>
        )}
      </Link>
      <RoleMenu />
    </header>
  );
}

/**
 * Shell for Administrator & Petugas: shadow-first white sidebar (full >=1280, icons 1024-1279, drawer <1024),
 * crisp glass topbar, and global simulator.
 */
export function InternalShell({ children }: { children: ReactNode }) {
  const [drawer, setDrawer] = useState(false);
  const pathname = usePathname();
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setDrawer(false);
  }

  return (
    <RoleGuard fallback={<LoadingScreen variant="fullscreen" />}>
      <SimulatorRunner />
      <div className="flex min-h-screen">
        <aside className="sticky top-0 z-20 hidden h-screen w-16 shrink-0 lg:block xl:hidden">
          <Sidebar compact />
        </aside>
        <aside className="sticky top-0 z-20 hidden h-screen w-60 shrink-0 xl:block">
          <Sidebar compact={false} />
        </aside>
        {drawer && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-[rgb(12_30_51/0.45)] backdrop-blur-[2px]" onClick={() => setDrawer(false)} aria-hidden />
            <div className="relative h-full w-64">
              <Sidebar compact={false} onNavigate={() => setDrawer(false)} />
              <button
                type="button"
                onClick={() => setDrawer(false)}
                aria-label="Tutup menu"
                className="absolute top-3.5 right-3 grid h-8 w-8 place-items-center rounded-xl text-n-700 hover:bg-n-50"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar onMenu={() => setDrawer(true)} />
          <main className="pp-ambient-bg flex-1 p-4 lg:p-6">{children}</main>
        </div>
      </div>
    </RoleGuard>
  );
}
