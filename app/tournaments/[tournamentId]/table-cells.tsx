"use client"

import type { HeaderContext } from "@tanstack/react-table"
import { ArrowDown, ArrowUp } from "lucide-react"

import type { TablePicking } from "@/components/common/use-data-table"
import { GoldCheckbox } from "@/components/ui/checkbox"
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
  disabled = false,
}: {
  label: string
  onClick: () => void
  align?: "left" | "center" | "right"
  sorted?: false | "asc" | "desc"
  disabled?: boolean // names the column without sorting by it
}) {
  const Arrow = sorted === "asc" ? ArrowUp : ArrowDown
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "group/sort inline-flex h-row enabled:cursor-pointer items-center px-2 whitespace-normal outline-none transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white",
        headType,
        sorted && !disabled ? "text-gold" : "text-ink-2 enabled:hover:text-ink",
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
            disabled || !sorted ? "opacity-0" : "opacity-100",
            !disabled && !sorted && "group-hover/sort:opacity-35",
          )}
          strokeWidth={2.5}
        />
      </span>
    </button>
  )
}

// A stat's column header: centered, and sorting highest first on the first
// click. While stats are being picked, a click picks it instead.
export function statHeader(label: string) {
  return function StatHeader<TData>({ column, table }: HeaderContext<TData, unknown>) {
    const picking = table.options.meta?.picking?.columns
    if (picking) return <PickableHeader id={column.id} label={label} picking={picking} />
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

function PickableHeader({
  id,
  label,
  picking: { picked, max, toggle },
}: {
  id: string
  label: string
  picking: NonNullable<TablePicking["columns"]>
}) {
  const place = picked.indexOf(id)
  const isPicked = place !== -1
  return (
    <button
      type="button"
      aria-pressed={isPicked}
      disabled={!isPicked && picked.length >= max}
      onClick={() => toggle(id)}
      className={cn(
        "relative inline-flex h-row w-full cursor-pointer items-center justify-center px-2 text-center whitespace-normal outline-none transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:text-ink-3",
        headType,
        isPicked ? "bg-gold text-gold-ink" : "text-ink enabled:hover:bg-lifted",
      )}
    >
      {label}
      {/* With two picked, which axis each one is. */}
      {isPicked && picked.length === 2 && (
        <span className="absolute top-[3px] right-[5px] font-num text-[11px] leading-none">
          {place === 0 ? "x" : "y"}
        </span>
      )}
    </button>
  )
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

// In the rank's place while rows are being picked. Clicking anywhere on the row
// does the same; this is for the keyboard and screen readers.
export function PickCell({
  id,
  name,
  picking: { rows, maxRows, toggleRow },
}: {
  id: string
  name: string
  picking: TablePicking
}) {
  const isPicked = rows.has(id)
  return (
    <GoldCheckbox
      aria-label={`Pick ${name}`}
      className="block translate-y-0!"
      checked={isPicked}
      disabled={!isPicked && rows.size >= maxRows}
      onClick={(event) => event.stopPropagation()}
      onCheckedChange={() => toggleRow(id)}
    />
  )
}
