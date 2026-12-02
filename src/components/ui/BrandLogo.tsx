import { cn } from "@/lib/cn";

/** Transparent graphic emblem logo for Pantau Pesisir (no background box, no outline). */
export function BrandLogo({ size = "md", className }: { size?: "sm" | "md" | "lg" | "xl"; className?: string }) {
  const dim =
    size === "sm"
      ? "h-7 w-7"
      : size === "lg"
        ? "h-10 w-10"
        : size === "xl"
          ? "h-24 w-24 sm:h-28 sm:w-28"
          : "h-8 w-8";
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center", dim, className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static transparent brand emblem */}
      <img
        src="/images/logo-pantau-pesisir-a.png"
        alt="Logo Pantau Pesisir"
        className="h-full w-full object-contain"
      />
    </span>
  );
}
