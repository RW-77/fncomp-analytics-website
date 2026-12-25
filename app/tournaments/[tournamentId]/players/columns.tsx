"use client"

import type { ColumnDef } from "@tanstack/react-table"
import { Hash, User } from "lucide-react"

import { Flag } from "@/components/common/flag"
import { foldName } from "@/lib/fold-name"
import type { PlayerRow } from "@/lib/types"
import { cn } from "@/lib/utils"

import {
  nameType,
  PickCell,
  RankCell,
  RankHeader,
  SortableHeader,
  StatCell,
  statHeader,
} from "../table-cells"
import { formatStat, PLAYER_STATS } from "./stats"

export const columns: ColumnDef<PlayerRow>[] = [
  {
    // The row's place under the current sort. It isn't in the data, and a
    // search doesn't change it: whoever is 14th still says 14.
    id: "rank",
    enableSorting: false,
    enableHiding: false,
    size: 44,
    meta: { label: "Rank", icon: Hash },
    header: RankHeader,
    cell: ({ row, table }) => {
      const { ranks, picking } = table.options.meta ?? {}
      if (picking) return <PickCell id={row.id} name={row.original.player} picking={picking} />
      return <RankCell>{ranks?.get(row.id) ?? 0}</RankCell>
    },
  },
  {
    accessorKey: "player",
    enableHiding: false,
    size: 186,
    meta: { label: "Player", description: "Player name.", icon: User },
    filterFn: (row, _, typed: string) => foldName(row.original.player).includes(foldName(typed)),
    header: ({ column, table }) => (
      <SortableHeader
        label="Player"
        disabled={table.options.meta?.picking?.columns !== undefined}
        onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        sorted={column.getIsSorted()}
      />
    ),
    cell: ({ row }) => (
      <div className="flex min-w-0 items-center gap-2" title={row.original.player}>
        <Flag token={row.original.country} className="shrink-0 text-[13px]" />
        <span className={cn("truncate", nameType)}>{row.original.player}</span>
      </div>
    ),
  },
  ...PLAYER_STATS.map((stat): ColumnDef<PlayerRow> => ({
    accessorKey: stat.key,
    meta: stat,
    header: statHeader(stat.header),
    cell: ({ getValue }) => (
      <StatCell value={getValue<number | null>()} format={(value) => formatStat(stat, value)} />
    ),
  })),
]
