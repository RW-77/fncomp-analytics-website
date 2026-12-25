"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { Hash, User } from "lucide-react"

import { Flag } from "@/components/common/flag"
import type { PlayerRow } from "@/lib/types"
import { cn } from "@/lib/utils"

import { headType, SortableHeader, StatCell, statHeader } from "../table-cells"
import { PLAYER_STATS } from "./stats"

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
  ...PLAYER_STATS.map(({ key, header, format, ...meta }): ColumnDef<PlayerRow> => ({
    accessorKey: key,
    meta,
    header: statHeader(header),
    cell: ({ getValue }) => <StatCell value={getValue<number | null>()} format={format} />,
  })),
]
