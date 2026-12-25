"use client"

import type { ColumnDef } from "@tanstack/react-table"

import { Flag } from "@/components/common/flag"
import type { TeamPlayer } from "@/lib/types"
import { cn } from "@/lib/utils"

import { headType, StatCell, statHeader } from "../table-cells"

export type LeaderboardRow = {
  // Stable identity for row selection; carried on the row, not rendered.
  teamId: string
  rank: number
  // Joined in-game display names ("A & B & C"). Also the search/filter value.
  team: string
  // Per-teammate identities for the Team cell's flags. Empty when the window
  // has no leaderboard player rows (e.g. all members privacy-hidden).
  players: TeamPlayer[]
  points: number
  matches: number
  wins: number
  kills: number
}

export const leaderboardColumns: ColumnDef<LeaderboardRow>[] = [
  {
    accessorKey: "rank",
    enableSorting: false,
    size: 56,
    header: () => <div className={cn("px-2 text-left text-slate-400", headType)}>#</div>,
    cell: ({ row }) => <div className="pl-2 tabular-nums text-slate-500">{row.original.rank}</div>,
  },
  {
    accessorKey: "team",
    enableSorting: false,
    // The least it shrinks to on small screens: rank, team and points fit a
    // phone, and the other stats scroll.
    size: 200,
    meta: { label: "Team", flex: true },
    header: () => <div className={cn("pl-1 text-left text-slate-400", headType)}>Team</div>,
    cell: ({ row }) => (
      <div
        className="min-w-0 truncate font-medium text-white [font-family:var(--tbl-name-font,inherit)]"
        title={row.original.team}
      >
        {row.original.players.length > 0
          ? row.original.players.map((p, i) => (
              <span key={p.epicId} className="whitespace-nowrap">
                {i > 0 && <span className="text-slate-500"> &amp; </span>}
                <Flag token={p.flag} className="mx-1 align-[0.0em]" />
                {p.name}
              </span>
            ))
          : row.original.team}
      </div>
    ),
  },
  {
    accessorKey: "points",
    size: 80,
    // Break points ties by total eliminations (higher = better), matching the
    // official leaderboard order and how the standings rank is computed.
    sortingFn: (a, b) =>
      a.original.points - b.original.points || a.original.kills - b.original.kills,
    header: statHeader("Points"),
    cell: ({ getValue }) => <StatCell value={getValue<number>()} />,
  },
  {
    accessorKey: "matches",
    size: 80,
    header: statHeader("Matches"),
    cell: ({ getValue }) => <StatCell value={getValue<number>()} />,
  },
  {
    accessorKey: "wins",
    size: 80,
    header: statHeader("Wins"),
    cell: ({ getValue }) => <StatCell value={getValue<number>()} />,
  },
  {
    accessorKey: "kills",
    size: 80,
    header: statHeader("Kills"),
    cell: ({ getValue }) => <StatCell value={getValue<number>()} />,
  },
]
