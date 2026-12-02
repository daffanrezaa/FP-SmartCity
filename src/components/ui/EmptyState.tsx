import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/** design.md §4.15 — no illustration, one-line explanation, optional action. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn("flex flex-col items-center text-center", compact ? "p-4" : "p-8")}>
      <span className="grid h-10 w-10 place-items-center rounded-lg bg-n-100 text-n-400">
        <Icon size={24} strokeWidth={1.75} aria-hidden />
      </span>
      <p className="mt-3 text-body font-semibold text-n-900">{title}</p>
      {description && <p className="mt-1 max-w-[60ch] text-small text-n-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
