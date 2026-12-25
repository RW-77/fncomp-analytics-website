"use client"

import type { HeaderContext } from "@tanstack/react-table"
import { ArrowDown, ArrowUp } from "lucide-react"

import { cn } from "@/lib/utils"

// The column headers and stat cells shared by the players and leaderboard
// tables.

export const headType = "font-head text-table leading-[1.2] font-bold"
export const nameType = "font-title text-table font-semibold text-ink normal-nums"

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
        "group/sort inline-flex h-row cursor-pointer items-center px-2 whitespace-normal outline-none transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white",
        headType,
        sorted ? "text-gold" : "text-ink-2 hover:text-ink",
        align === "right"
          ? "ml-auto w-full justify-end text-right"
          : align === "center"
            ? "w-full justify-center text-center"
            : "w-full justify-start text-left",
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
    <div className="text-center text-ink">
      {value == null || Number.isNaN(value) ? <span className="text-ink-2">—</span> : format(value)}
    </div>
  )
}

// A row's place, and its header. Quieter than the stats, so it doesn't read as
// one.
export function RankHeader() {
  return <div className={cn("text-left text-ink-2", headType)}>#</div>
}
export function RankCell({ children }: { children: number }) {
  return <div className="text-ink-2">{children}</div>
}
