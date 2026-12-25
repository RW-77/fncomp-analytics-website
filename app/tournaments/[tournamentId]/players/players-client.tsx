"use client"

import { ColumnManager } from "@/components/common/column-manager"
import { DataTable } from "@/components/common/data-table"
import { TableSearch, TableToolbar } from "@/components/common/table-toolbar"
import { useDataTable } from "@/components/common/use-data-table"
import { Segmented } from "@/components/ui/segmented"
import { usePreference } from "@/lib/preferences"
import type { DaySelection } from "@/lib/tournaments"
import type { PlayerRow } from "@/lib/types"

import { columns } from "./columns"
import { FilterBar } from "./filter-bar"
import { usePlayerStats } from "./use-player-stats"

const getPlayerRowId = (row: PlayerRow) => row.epicId

interface Props {
  tournamentId: string
  region: string | null
  day: DaySelection | null
  matches: Array<{ id: string; label: string }>
  initialData: PlayerRow[]
}

// The players tab: the filters, and the table of everyone's stats under them.
// The filters, the rows and the table's sort, search and columns are all held
// here, above what draws them.
export default function PlayersClient({ matches, ...view }: Props) {
  const { filters, changeFilters, rows, staleColumns, flash } = usePlayerStats({ matches, ...view })
  const table = useDataTable({
    data: rows,
    columns,
    getRowId: getPlayerRowId,
    initialSorting: [{ id: "eliminations", desc: true }],
  })

  // On by default; remembered per browser (an account preference once
  // there are accounts — see lib/preferences.ts).
  const [heatmap, setHeatmap] = usePreference("players-heatmap", true)

  return (
    <>
      <FilterBar matches={matches} filters={filters} onChange={changeFilters} />
      {/* .players-table carries this table's type and row-height tokens
          (--tbl-*, globals.css), so they don't reach the leaderboard's table;
          data-heatmap turns on the percentile tint. */}
      <div
        className="players-table overflow-hidden rounded-md bg-[var(--panel)]"
        data-heatmap={heatmap ? "" : undefined}
      >
        <TableToolbar
          end={
            <>
              <Segmented
                label="Heatmap"
                options={[
                  { value: true, label: "Heatmap" },
                  { value: false, label: "Off" },
                ]}
                value={heatmap}
                onChange={setHeatmap}
              />
              <ColumnManager table={table} />
            </>
          }
        >
          <TableSearch table={table} columnId="player" placeholder="Search players..." />
        </TableToolbar>
        <DataTable table={table} staleColumns={staleColumns} flash={flash} />
      </div>
    </>
  )
}
