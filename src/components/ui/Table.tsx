"use client";
import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import { cn } from "@/lib/cn";
import { EmptyState } from "./EmptyState";

export interface Column<T> {
  key: string;
  header: string;
  /** Numeric columns align right. */
  numeric?: boolean;
  render: (row: T) => ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  selectedKey?: string;
  /** Rows per page; omit for no pagination. */
  pageSize?: number;
  empty?: { title: string; description?: string };
  caption?: string;
}

/** Dense shadow-friendly table inside a card; first column sticky on narrow screens. */
export function DataTable<T>({ columns, rows, rowKey, onRowClick, selectedKey, pageSize, empty, caption }: DataTableProps<T>) {
  const [page, setPage] = useState(0);
  const pages = pageSize ? Math.max(1, Math.ceil(rows.length / pageSize)) : 1;
  const current = Math.min(page, pages - 1);
  const visible = pageSize ? rows.slice(current * pageSize, (current + 1) * pageSize) : rows;

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-small">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-n-100 bg-n-50/90">
              {columns.map((c, i) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    "h-10 px-3 text-caption font-semibold whitespace-nowrap text-n-500 sm:px-4",
                    c.numeric ? "text-right" : "text-left",
                    i === 0 && "sticky left-0 bg-n-50/95",
                  )}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="h-40">
                  <EmptyState icon={Inbox} title={empty?.title ?? "Tidak ada data"} description={empty?.description} compact />
                </td>
              </tr>
            ) : (
              visible.map((row) => {
                const key = rowKey(row);
                const selected = key === selectedKey;
                return (
                  <tr
                    key={key}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(
                      "h-12 border-b border-n-100/80 text-n-700 transition-colors last:border-b-0",
                      onRowClick && "cursor-pointer",
                      selected ? "bg-teal-50/75 shadow-[inset_3px_0_0_var(--primary)]" : "bg-white hover:bg-n-50/90",
                    )}
                    aria-selected={onRowClick ? selected : undefined}
                  >
                    {columns.map((c, i) => (
                      <td
                        key={c.key}
                        className={cn("px-3 whitespace-nowrap sm:px-4", c.numeric && "text-right tabular-nums", i === 0 && "sticky left-0 bg-inherit", c.className)}
                      >
                        {c.render(row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {pageSize && rows.length > pageSize ? (
        <div className="flex items-center justify-between gap-2 border-t border-n-100 px-4 py-2.5 text-caption text-n-500">
          <span className="tabular-nums">
            {current * pageSize + 1}–{Math.min(rows.length, (current + 1) * pageSize)} dari {rows.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Halaman sebelumnya"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
              className="grid h-7 w-7 place-items-center rounded-lg transition-colors hover:bg-n-100 hover:text-n-900 disabled:opacity-40"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              aria-label="Halaman berikutnya"
              disabled={current >= pages - 1}
              onClick={() => setPage(current + 1)}
              className="grid h-7 w-7 place-items-center rounded-lg transition-colors hover:bg-n-100 hover:text-n-900 disabled:opacity-40"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
