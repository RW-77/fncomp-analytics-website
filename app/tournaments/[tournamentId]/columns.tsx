"use client"

import { ColumnDef, RowData } from "@tanstack/react-table"
import {
  ArrowDown,
  ArrowUp,
  Crosshair,
  HandHeart,
  Hammer,
  Hash,
  HeartPulse,
  type LucideIcon,
  PersonStanding,
  Percent,
  PieChart,
  RotateCcw,
  Scale,
  Shield,
  Skull,
  Sword,
  Target,
  Timer,
  User,
  Users,
} from "lucide-react"

import { Flag } from "@/components/common/flag"
import type { PlayerRow } from "@/lib/types"
import { cn } from "@/lib/utils"

// Display metadata for the column manager (label, category, help text, icon).
// Lives on TanStack's `column.meta` — the idiomatic home — and is read by both
// the header and the column-manager drawer.
declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    label: string
    group?: string
    description?: string
    icon?: LucideIcon
    // Flags a derived/composite metric (vs. a raw count) so the header's
    // hover-card adds an "Advanced metric" line.
    advanced?: boolean
    // Fumadocs page explaining this stat, e.g. "/docs/accuracy". When set, the
    // header hover-card becomes a link to it. Omit for stats without a doc page.
    docHref?: string
    // Give this column no fixed width so it absorbs the table's remaining space
    // (used with the table's `fullWidth` mode).
    flex?: boolean
    // Set on stats where a higher value is plainly better: the table's
    // heatmap tints these cells by percentile. Left off where more isn't
    // clearly better (damage received, shots, builds, times rebooted).
    higherIsBetter?: boolean
  }
}

function formatStatValue(value: number | null | undefined) {
  // Guard against a column whose backing field isn't populated yet — the
  // `Record<string, number>` cast on PlayerRow lets that slip past the compiler,
  // so render a muted dash instead of crashing the whole table.
  if (value == null || Number.isNaN(value)) {
    return <span className="text-slate-500">—</span>
  }
  return Number.isInteger(value)
    ? value.toLocaleString()
    : value.toLocaleString(undefined, { maximumFractionDigits: 1 })
}

function formatDuration(value: number | null | undefined) {
  // Time alive is stored as seconds; render as e.g. "1h 25m" ("0h 49m" under
  // an hour, so the column reads evenly). Muted dash when the backing field
  // isn't populated (same guard as formatStatValue).
  if (value == null || Number.isNaN(value)) {
    return <span className="text-slate-500">—</span>
  }
  const totalMinutes = Math.round(value / 60)
  return `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`
}

// Header typography comes from the --tbl-head-* tokens (the font demo in
// globals.css); unset, it's the system UI at 14px.
const headType =
  "[font-family:var(--tbl-head-font,inherit)] text-[length:var(--tbl-head-size,14px)] [font-weight:var(--tbl-head-weight,500)] tracking-[var(--tbl-head-tracking,-0.025em)] [text-transform:var(--tbl-head-case,none)]"

function SortableHeader({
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

export const columns: ColumnDef<PlayerRow>[] = [
  {
    // Display-only rank: the row's 1-based position in the currently displayed
    // (filtered + sorted) order, so it renumbers when the user re-sorts. Not a
    // data field — no accessor — and deliberately non-sortable/non-hideable.
    id: "rank",
    enableSorting: false,
    enableHiding: false,
    size: 48,
    meta: { label: "Rank", icon: Hash },
    header: () => <div className={cn("px-2 text-left text-slate-400", headType)}>#</div>,
    cell: ({ row, table }) => {
      const position = table.getRowModel().rows.findIndex((r) => r.id === row.id) + 1
      return <div className="pl-2 tabular-nums text-slate-500">{position}</div>
    },
  },
  {
    accessorKey: "player",
    enableHiding: false,
    size: 180,
    meta: { label: "Player", description: "Player name.", icon: User },
    header: ({ column }) => (
      <SortableHeader
        label="Player"
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ row }) => (
      <div className="flex min-w-0 max-w-[280px] items-center gap-2" title={row.original.player}>
        <Flag token={row.original.country} className="shrink-0" />
        <span className="truncate text-[14px] font-medium text-white [font-family:var(--tbl-name-font,inherit)]">
          {row.original.player}
        </span>
      </div>
    ),
  },
  {
    accessorKey: "eliminations",
    meta: {
      higherIsBetter: true,
      label: "Elims",
      group: "Combat",
      description: "Total eliminations.",
      icon: Skull,
      docHref: "/docs/basic-statistics",
    },
    header: ({ column }) => (
      <SortableHeader
        label="Elims"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => (
      <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
        {formatStatValue(getValue<number>())}
      </div>
    ),
  },
  {
    accessorKey: "damageDealt",
    meta: {
      higherIsBetter: true,
      label: "DMG Dealt",
      group: "Damage",
      description: "Total damage dealt to opponents.",
      icon: Sword,
      docHref: "/docs/basic-statistics",
    },
    header: ({ column }) => (
      <SortableHeader
        label="DMG Dealt"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => (
      <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
        {formatStatValue(getValue<number>())}
      </div>
    ),
  },
  {
    accessorKey: "damageReceived",
    meta: {
      label: "DMG Received",
      group: "Damage",
      description: "Total damage taken.",
      icon: Shield,
      docHref: "/docs/basic-statistics",
    },
    header: ({ column }) => (
      <SortableHeader
        label="DMG Received"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => (
      <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
        {formatStatValue(getValue<number>())}
      </div>
    ),
  },
  {
    accessorKey: "damageRatio",
    meta: {
      higherIsBetter: true,
      label: "DMG Ratio",
      group: "Damage",
      description: "Damage dealt divided by damage received.",
      icon: Scale,
      docHref: "/docs/basic-statistics",
    },
    header: ({ column }) => (
      <SortableHeader
        label="DMG Ratio"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => {
      const value = getValue<number | null>()
      return (
        <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
          {value === null ? <span className="text-slate-500">—</span> : value.toFixed(2)}
        </div>
      )
    },
  },
  {
    accessorKey: "shotsTaken",
    meta: {
      label: "Shots",
      group: "Accuracy",
      description: "Total shots taken.",
      icon: Crosshair,
      docHref: "/docs/basic-statistics",
    },
    header: ({ column }) => (
      <SortableHeader
        label="Shots"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => (
      <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
        {formatStatValue(getValue<number>())}
      </div>
    ),
  },
  {
    accessorKey: "damageContribution",
    meta: {
      higherIsBetter: true,
      label: "DMG Contribution",
      group: "Damage",
      description: "Total damage contribution onto team eliminations.",
      icon: PieChart,
      advanced: true,
      docHref: "/docs/dce",
    },
    header: ({ column }) => (
      <SortableHeader
        label="DMG Contrib"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => (
      <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
        {formatStatValue(getValue<number>())}
      </div>
    ),
  },
  {
    accessorKey: "assists",
    meta: {
      higherIsBetter: true,
      label: "Assists",
      group: "Combat",
      description: "Assists onto team eliminations.",
      icon: Users,
      advanced: true,
      docHref: "/docs/assists",
    },
    header: ({ column }) => (
      <SortableHeader
        label="Assists"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => (
      <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
        {formatStatValue(getValue<number>())}
      </div>
    ),
  },
  {
    accessorKey: "shotAttempts",
    meta: {
      label: "Shots Attempts",
      group: "Accuracy",
      description: "Total shots attempted onto exposed enemy players.",
      icon: Target,
      advanced: true,
      docHref: "/docs/shot-attempts",
    },
    header: ({ column }) => (
      <SortableHeader
        label="Shot Attempts"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => (
      <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
        {formatStatValue(getValue<number>())}
      </div>
    ),
  },
  {
    accessorKey: "accuracy",
    meta: {
      higherIsBetter: true,
      label: "Accuracy",
      group: "Accuracy",
      description: "Percentage of shots that landed.",
      icon: Percent,
      advanced: true,
      docHref: "/docs/accuracy",
    },
    header: ({ column }) => (
      <SortableHeader
        label="Accuracy"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => {
      const value = getValue<number | null>()
      return (
        <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
          {value === null ? <span className="text-slate-500">—</span> : `${value.toFixed(1)}%`}
        </div>
      )
    },
  },
  {
    accessorKey: "timeAlive",
    meta: {
      higherIsBetter: true,
      label: "Time Alive",
      group: "Utility",
      description: "Total time spent alive, summed across matches.",
      icon: Timer,
      docHref: "/docs/basic-statistics",
    },
    header: ({ column }) => (
      <SortableHeader
        label="Time Alive"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => (
      <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
        {formatDuration(getValue<number>())}
      </div>
    ),
  },
  {
    accessorKey: "buildsPlaced",
    meta: {
      label: "Builds Placed",
      group: "Utility",
      description: "Structures placed.",
      icon: Hammer,
      docHref: "/docs/basic-statistics",
    },
    header: ({ column }) => (
      <SortableHeader
        label="Builds Placed"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => (
      <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
        {formatStatValue(getValue<number>())}
      </div>
    ),
  },
  {
    accessorKey: "rebooted",
    meta: {
      label: "Rebooted",
      group: "Utility",
      description: "Times this player was rebooted back into the match.",
      icon: RotateCcw,
      docHref: "/docs/basic-statistics",
    },
    header: ({ column }) => (
      <SortableHeader
        label="Rebooted"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => (
      <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
        {formatStatValue(getValue<number>())}
      </div>
    ),
  },
  {
    accessorKey: "rebootedOthers",
    meta: {
      higherIsBetter: true,
      label: "Rebooted Others",
      group: "Utility",
      description: "Times this player rebooted a teammate.",
      icon: HeartPulse,
      docHref: "/docs/basic-statistics",
    },
    header: ({ column }) => (
      <SortableHeader
        label="Rebooted Others"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => (
      <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
        {formatStatValue(getValue<number>())}
      </div>
    ),
  },
  {
    accessorKey: "revived",
    meta: {
      label: "Revived",
      group: "Utility",
      description: "Times this player was revived from a knockdown.",
      icon: PersonStanding,
      docHref: "/docs/basic-statistics",
    },
    header: ({ column }) => (
      <SortableHeader
        label="Revived"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => (
      <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
        {formatStatValue(getValue<number>())}
      </div>
    ),
  },
  {
    accessorKey: "revivedOthers",
    meta: {
      higherIsBetter: true,
      label: "Revived Others",
      group: "Utility",
      description: "Times this player revived a knocked teammate.",
      icon: HandHeart,
      docHref: "/docs/basic-statistics",
    },
    header: ({ column }) => (
      <SortableHeader
        label="Revived Others"
        align="center"
        onClick={() => column.toggleSorting(column.getIsSorted() !== "desc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ getValue }) => (
      <div className="text-center text-slate-200 tabular-nums [font-weight:var(--tbl-num-weight,500)]">
        {formatStatValue(getValue<number>())}
      </div>
    ),
  },
]
