"use client"

import { useCallback, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import { ChartLine } from "lucide-react"

import { ColumnManager } from "@/components/common/column-manager"
import { DataTable } from "@/components/common/data-table"
import { TableSearch, TableToolbar } from "@/components/common/table-toolbar"
import { useDataTable, type TablePicking } from "@/components/common/use-data-table"
import { Button } from "@/components/ui/button"
import { Segmented } from "@/components/ui/segmented"
import { usePreference } from "@/lib/preferences"
import type { DaySelection } from "@/lib/tournaments"
import type { PlayerRow } from "@/lib/types"

import { columns } from "./columns"
import { FilterBar } from "./filter-bar"
import { DEFAULT_OPTIONS } from "./graph/options"
import { GraphButtons } from "./graph-buttons"
import { PickingTray } from "./picking-tray"
import { colorOf, MAX_PLAYERS, MAX_STATS, usePicks } from "./use-picks"
import { usePlayerStats } from "./use-player-stats"
import { useScreen } from "./use-screen"

// Loaded when someone starts picking, so the table doesn't wait for it.
const loadGraphPage = () => import("./graph/graph-page")
const GraphPage = dynamic(loadGraphPage, {
  ssr: false,
  loading: () => <div className="min-h-[600px]" />,
})

const getPlayerRowId = (row: PlayerRow) => row.epicId

interface Props {
  tournamentId: string
  title: string
  region: string | null
  day: DaySelection | null
  matches: Array<{ id: string; label: string }>
  initialData: PlayerRow[]
}

// The players tab: the filters, and under them the table of everyone's stats,
// or a graph made from it. Whatever has to survive a change of screen is held
// here, above what draws it: the filters and rows, the table's sort, search and
// columns, and the picks.
export default function PlayersClient({ title, matches, ...view }: Props) {
  const { filters, changeFilters, rows, shownFilters, staleColumns, flash, failed } =
    usePlayerStats({ matches, ...view })
  const { initialData, region, day } = view

  const picks = usePicks()
  const [options, setOptions] = useState(DEFAULT_OPTIONS)
  const { clear } = picks
  const forgetPicks = useCallback(() => {
    clear()
    setOptions(DEFAULT_OPTIONS)
  }, [clear])
  const { screen, startPicking, openGraph, back, cancel } = useScreen({
    canOpenGraph: picks.stats.length > 0,
    onCancel: forgetPicks,
  })

  const picking = useMemo<TablePicking | undefined>(() => {
    if (screen === "table") return undefined
    return {
      rows: new Map(picks.players.map((player) => [player.id, colorOf(player)])),
      maxRows: MAX_PLAYERS,
      toggleRow: picks.togglePlayer,
      columns: { picked: picks.stats, max: MAX_STATS, toggle: picks.toggleStat },
    }
  }, [screen, picks])

  const table = useDataTable({
    data: rows,
    columns,
    getRowId: getPlayerRowId,
    initialSorting: [{ id: "eliminations", desc: true }],
    picking,
  })

  // On by default; remembered per browser (an account preference once
  // there are accounts — see lib/preferences.ts).
  const [heatmap, setHeatmap] = usePreference("players-heatmap", true)

  // Everyone, whatever the filters leave: a picked player keeps their name.
  const allPlayers = useMemo(
    () => [...initialData].sort((a, b) => a.player.localeCompare(b.player)),
    [initialData],
  )
  const names = useMemo(
    () => new Map(initialData.map((row) => [row.epicId, row.player])),
    [initialData],
  )
  const scope = useMemo(
    () => ({ tournament: title, region, day, matches }),
    [title, region, day, matches],
  )

  return (
    <>
      <FilterBar matches={matches} filters={filters} onChange={changeFilters} failed={failed} />
      <section
        className="overflow-hidden rounded-panel bg-panel"
        data-heatmap={heatmap ? "" : undefined} // tints the cells (globals.css)
      >
        {screen === "graph" ? (
          <GraphPage
            scope={scope}
            rows={rows}
            shownFilters={shownFilters}
            isStale={staleColumns !== undefined}
            picks={picks}
            options={options}
            onOptionsChange={setOptions}
            allPlayers={allPlayers}
            names={names}
            onBack={back}
          />
        ) : (
          <>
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
              <TableSearch table={table} columnId="player" placeholder="Search players" />
              {screen === "picking" ? (
                <Button onClick={cancel}>Cancel</Button>
              ) : (
                <Button
                  variant="primary"
                  onClick={() => {
                    void loadGraphPage()
                    startPicking()
                  }}
                >
                  <ChartLine />
                  Graph
                </Button>
              )}
            </TableToolbar>
            {screen === "picking" && (
              <PickingTray
                count={`${picks.stats.length} of ${MAX_STATS} stats, ${picks.players.length} of ${MAX_PLAYERS} players`}
                hint={graphHint(picks.stats.length, picks.players.length)}
                players={picks.players}
                names={names}
                onRemove={picks.togglePlayer}
              >
                <GraphButtons
                  picks={picks}
                  data={{ rows, matches: shownFilters.matches.length }}
                  onOpen={openGraph}
                />
              </PickingTray>
            )}
            <DataTable table={table} staleColumns={staleColumns} flash={flash} />
          </>
        )}
      </section>
    </>
  )
}

// What can be picked next, and what it leads to.
function graphHint(stats: number, players: number): string {
  if (stats === 0) {
    return players === 0
      ? "Pick a stat from the column headers. You can add players too."
      : "Now pick a stat from the column headers."
  }
  if (stats === 1) {
    return players === 0
      ? "Add a second stat for a scatterplot, or click rows to highlight players."
      : "Add a second stat to get a scatterplot instead."
  }
  if (players === 0) return "Click rows to highlight players."
  if (players === MAX_PLAYERS) return "That’s the most you can pick."
  return "The graph shows everyone and names your players."
}
