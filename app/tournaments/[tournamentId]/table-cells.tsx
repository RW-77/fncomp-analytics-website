"use client"

import type { HeaderContext } from "@tanstack/react-table"
import { ArrowDown, ArrowUp } from "lucide-react"

import { cn } from "@/lib/utils"

// The column headers and stat cells shared by the players and leaderboard
// tables.

// Header typography comes from the --tbl-head-* tokens (set on
// .players-table and .leaderboard-table in globals.css); unset, it's the
// system UI at 14px.
export const headType =
  "[font-family:var(--tbl-head-font,inherit)] text-[length:var(--tbl-head-size,14px)] [font-weight:var(--tbl-head-weight,500)] tracking-[var(--tbl-head-tracking,-0.025em)] [text-transform:var(--tbl-head-case,none)]"

export function SortableHeader({
  label,
  onClick,
  align = "left",
  sorted = false,
}: {
  label: string
  onClick: () => void
  align?: "left" | "center" | "right"
  sorted?: false | "asc" | "desc"
}) {
  const Arrow = sorted === "asc" ? ArrowUp : ArrowDown
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group/sort inline-flex min-h-8 items-center px-2 py-1 leading-tight whitespace-normal outline-none transition-colors focus-visible:text-white",
        headType,
        sorted ? "text-[var(--ac-sort)]" : "text-slate-400 hover:text-slate-100",
        align === "right"
          ? "ml-auto w-full justify-end text-right"
          : align === "center"
            ? "w-full justify-center text-center"
            : "-ml-2 justify-start text-left",
      )}
    >
      {/* The arrow hangs off the label's right edge (absolute), so showing it
          on sort or hover never shifts the centered label. */}
      <span className="relative">
        {label}
        <Arrow
          aria-hidden
          className={cn(
            "absolute top-1/2 left-full ml-0.5 size-3 -translate-y-1/2 transition-opacity",
            sorted ? "opacity-100" : "opacity-0 group-hover/sort:opacity-35",
          )}
          strokeWidth={2.5}
        />
      </span>
    </button>
  )
}

// A stat's column header: centered, and sorting highest first on the first
// click.
export function statHeader(label: string) {
  return function StatHeader<TData>({ column }: HeaderContext<TData, unknown>) {
    return (
      <SortableHeader
        label={label}
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    )
  }
}

// A stat's value, or a muted dash when it has none (a ratio with nothing to
// divide by, or a field the row doesn't carry).
export function StatCell({
  value,
  format = (v) => v.toLocaleString(),
}: {
  value: number | null | undefined
  format?: (value: number) => string
}) {
  return (
    <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
      {value == null || Number.isNaN(value) ? (
        <span className="text-slate-500">—</span>
      ) : (
        format(value)
      )}
    </div>
  )
}
