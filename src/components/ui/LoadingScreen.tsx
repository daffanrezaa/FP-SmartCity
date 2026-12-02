import { BrandLogo } from "./BrandLogo";
import { cn } from "@/lib/cn";

export interface LoadingScreenProps {
  /** "fullscreen" = viewport splash overlay; "inline" = fills its parent container (maps, 3D stages, panels). */
  variant?: "fullscreen" | "inline";
  /** Kept optional for call-site compatibility; minimalist screen displays clean logo + wordmark only. */
  label?: string;
  /** Smooth fade-out when content is ready. */
  hidden?: boolean;
  className?: string;
}

/**
 * Minimalist branded loading screen: large transparent emblem + "Pantau Pesisir" wordmark only.
 */
export function LoadingScreen({ variant = "fullscreen", hidden = false, className }: LoadingScreenProps) {
  const full = variant === "fullscreen";
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat Pantau Pesisir"
      aria-hidden={hidden || undefined}
      style={
        full
          ? {
              backgroundColor: "#eaf6ff",
              backgroundImage:
                "radial-gradient(60% 42% at 10% 6%, rgb(56 189 248 / 0.34), transparent 65%), radial-gradient(50% 40% at 90% 8%, rgb(250 204 21 / 0.36), transparent 64%), linear-gradient(160deg, #dff2fe 0%, #f4faff 48%, #fef9c3 100%)",
            }
          : undefined
      }
      className={cn(
        "flex flex-col items-center justify-center transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
        full ? "fixed inset-0 z-[100]" : "absolute inset-0 z-10 bg-white/90",
        hidden ? "pointer-events-none scale-[1.02] opacity-0" : "opacity-100",
        className,
      )}
    >
      <div className="flex flex-col items-center animate-float-slow">
        <BrandLogo size={full ? "xl" : "lg"} className={full ? undefined : "h-14 w-14"} />
        <p
          className={cn(
            "font-heading font-bold tracking-[-0.025em] text-n-900",
            full ? "mt-5 text-[24px] leading-7 sm:text-[28px] sm:leading-8" : "mt-3 text-[16px] leading-5",
          )}
        >
          Pantau Pesisir
        </p>
      </div>
    </div>
  );
}
