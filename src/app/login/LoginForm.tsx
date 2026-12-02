"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Building2, Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui";
import { HOME_BY_ROLE, canAccess } from "@/lib/access";
import { cn } from "@/lib/cn";
import { COMPANIES } from "@/lib/data/points";
import { ROLE_DEFAULT_USER } from "@/lib/data/users";
import { useSessionStore } from "@/store/session-store";

type LoginRole = "admin" | "petugas" | "operator";

const OPTIONS: { role: LoginRole; label: string; description: string }[] = [
  { role: "admin", label: "Administrator", description: "Semua fitur dan pengaturan sistem" },
  { role: "petugas", label: "Petugas", description: "Dinas ESDM Prov. Jateng dan Pemkot Semarang" },
  { role: "operator", label: "Stakeholder", description: "Operator industri dan pelabuhan untuk data sumur perusahaan" },
];

/** Themed custom dropdown matching the bright coastal shadow-first design (replaces clunky OS <select>). */
function CompanyPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const selected = COMPANIES.find((c) => c.id === value) ?? null;

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative mt-3 pt-3 before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-primary/15">
      <span className="mb-1.5 block text-caption font-semibold text-n-700">Perusahaan</span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex h-11 w-full items-center justify-between gap-2.5 rounded-xl bg-white px-3.5 text-left text-body shadow-card transition-[box-shadow,background-color] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
          open && "shadow-pop",
        )}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Building2 size={16} className={selected ? "shrink-0 text-primary" : "shrink-0 text-n-400"} aria-hidden />
          <span className={cn("truncate", selected ? "font-medium text-n-900" : "text-n-400")}>
            {selected ? selected.name : "Pilih perusahaan"}
          </span>
        </span>
        <ChevronDown
          size={16}
          className={cn("shrink-0 text-n-500 transition-transform duration-200", open && "rotate-180 text-primary")}
          aria-hidden
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Daftar perusahaan"
          className="absolute inset-x-0 z-30 mt-2 max-h-60 animate-pop-in overflow-y-auto overscroll-contain rounded-xl bg-white p-1.5 shadow-pop"
        >
          {COMPANIES.map((c) => {
            const active = c.id === value;
            return (
              <li key={c.id} role="option" aria-selected={active}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(c.id);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex h-10 w-full items-center justify-between gap-2 rounded-lg px-3 text-left text-small transition-colors",
                    active ? "bg-teal-50 font-semibold text-primary" : "text-n-700 hover:bg-n-50 hover:text-n-900",
                  )}
                >
                  <span className="truncate">{c.name}</span>
                  {active && <Check size={15} strokeWidth={2.5} className="shrink-0 text-primary" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const signIn = useSessionStore((s) => s.signIn);
  const [role, setRole] = useState<LoginRole | null>(null);
  const [companyId, setCompanyId] = useState("");

  const ready = role !== null && (role !== "operator" || companyId !== "");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!role || !ready) return;
    const userName = role === "operator" ? `Stakeholder ${companyId}` : ROLE_DEFAULT_USER[role];
    signIn({ role, userName, companyId: role === "operator" ? companyId : undefined });
    const target = next && next.startsWith("/") && canAccess(role, next) ? next : HOME_BY_ROLE[role];
    router.push(target);
  };

  return (
    <form onSubmit={submit} className="animate-fade-up rounded-2xl bg-white shadow-float">
      <div className="px-5 pt-5 pb-5 sm:px-6 sm:pt-6 sm:pb-6">
        <h2 id="login-role-heading" className="font-heading text-[18px] leading-6 font-bold tracking-[-0.015em] text-n-900">
          Pilih peran akses
        </h2>

        <fieldset aria-labelledby="login-role-heading" className="mt-4 space-y-2.5">
          {OPTIONS.map((o) => {
            const checked = role === o.role;
            return (
              <div
                key={o.role}
                className={cn(
                  "rounded-xl p-3.5 transition-[background-color,box-shadow] duration-150",
                  checked ? "bg-teal-50 shadow-card" : "bg-n-50 hover:bg-n-100/80",
                )}
              >
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="radio"
                    name="role"
                    value={o.role}
                    checked={checked}
                    onChange={() => setRole(o.role)}
                    className="mt-0.5 h-4 w-4 accent-primary"
                  />
                  <span>
                    <span className="block text-body font-semibold text-n-900">{o.label}</span>
                    <span className="block text-small text-n-500">{o.description}</span>
                  </span>
                </label>

                {o.role === "operator" && checked && <CompanyPicker value={companyId} onChange={setCompanyId} />}
              </div>
            );
          })}

          <Button type="submit" size="lg" disabled={!ready} className="mt-4 w-full">
            Masuk Dashboard
          </Button>

          <div className="pt-3 text-center">
            <Link href="/" className="text-small font-semibold text-primary hover:underline">
              Kembali ke Beranda Publik
            </Link>
          </div>
        </fieldset>
      </div>

      <p className="rounded-b-2xl bg-n-50 px-5 py-3.5 text-caption text-n-500 sm:px-6 sm:py-4">
        Prototipe tidak memakai kata sandi. Warga dapat memantau status rob dan melapor langsung dari beranda tanpa login.
      </p>
    </form>
  );
}
