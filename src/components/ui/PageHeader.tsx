import type { ReactNode } from "react";

/** H1 + one-line description + actions on the right. One per page. */
export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-heading text-[22px] leading-7 font-semibold tracking-[-0.015em] text-n-900 sm:text-display">{title}</h1>
        {description && <p className="mt-1 text-small text-n-500 sm:text-body">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Placeholder body for pages not built yet. */
export function WorkInProgress({ note }: { note?: string }) {
  return (
    <div className="rounded-lg border border-dashed border-n-300 bg-n-0 p-6 text-small text-n-500">
      Halaman ini dalam pengerjaan.{note ? ` ${note}` : ""}
    </div>
  );
}
