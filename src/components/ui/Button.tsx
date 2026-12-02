import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "danger-outline";
export type ButtonSize = "sm" | "md" | "lg";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-primary text-on-primary shadow-btn hover:bg-primary-hover active:scale-[0.985]",
  secondary: "bg-white text-n-900 shadow-card hover:bg-n-50 hover:shadow-card-hover active:scale-[0.985]",
  ghost: "text-n-700 hover:bg-n-100/80 hover:text-n-900 active:scale-[0.985]",
  danger: "bg-danger-600 text-white shadow-btn hover:bg-danger-700 active:scale-[0.985]",
  "danger-outline": "bg-danger-50 text-danger-700 hover:bg-danger-200/60 active:scale-[0.985]",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-small",
  md: "h-9 px-4 text-body",
  lg: "h-11 px-5 text-body",
};

export const buttonClass = (variant: ButtonVariant = "primary", size: ButtonSize = "md", extra?: string) =>
  cn(
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition-[background-color,color,box-shadow,transform] duration-150 ease-out",
    "disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100",
    VARIANT[variant],
    SIZE[size],
    extra,
  );

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  /** Shows spinner + this label while processing. */
  loadingLabel?: string;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", icon, loading, loadingLabel, className, children, type = "button", disabled, ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} className={buttonClass(variant, size, className)} {...rest}>
      {loading ? <LoaderCircle size={16} className="animate-spin" aria-hidden /> : icon}
      {loading && loadingLabel ? loadingLabel : children}
    </button>
  );
});

/** Icon-only button: aria-label is required (also used as tooltip). */
export function IconButton({ label, className, ...rest }: Omit<ButtonProps, "children"> & { label: string }) {
  return <Button variant="ghost" aria-label={label} title={label} className={cn("w-9 px-0", className)} {...rest} />;
}
