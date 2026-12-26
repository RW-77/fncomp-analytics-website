"use client"

import { useCallback, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import { ChartLine, Users } from "lucide-react"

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
import type { CompareOptions } from "./compare/compare-layout"
import { FilterBar } from "./filter-bar"
import { DEFAULT_OPTIONS, MAX_LINES } from "./graph/options"
import { GraphButtons } from "./graph-buttons"
import { PickingTray } from "./picking-tray"
import { colorOf, MAX_COMPARED, MAX_PLAYERS, MAX_STATS, MIN_COMPARED, usePicks } from "./use-picks"
import { usePlayerStats } from "./use-player-stats"
import { useScreen } from "./use-screen"
import { useStatSeries } from "./use-stat-series"

// Each loaded when someone starts picking for it, so the table doesn't wait.
const loadGraphPage = () => import("./graph/graph-page")
const loadComparePage = () => import("./compare/compare-page")
const Loading = () => <div className="min-h-[600px]" />
const GraphPage = dynamic(loadGraphPage, { ssr: false, loading: Loading })
const ComparePage = dynamic(loadComparePage, { ssr: false, loading: Loading })

const COMPARE_OPTIONS: CompareOptions = {
  view: "table",
  perMatch: false,
  best: true,
  ranks: false,
}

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
// or a graph or comparison made from it. Whatever has to survive a change of screen is held
// here, above what draws it: the filters and rows, the table's sort, search and
// columns, and the picks.
export default function PlayersClient({ title, matches, ...view }: Props) {
  const { filters, changeFilters, rows, shownFilters, staleColumns, flash, failed } =
    usePlayerStats({ matches, ...view })
  const { initialData, region, day } = view

  const picks = usePicks()
  const [graphOptions, setGraphOptions] = useState(DEFAULT_OPTIONS)
  const [compareOptions, setCompareOptions] = useState(COMPARE_OPTIONS)
  const { clear } = picks
  const forgetPicks = useCallback(() => {
    clear()
    setGraphOptions(DEFAULT_OPTIONS)
    setCompareOptions(COMPARE_OPTIONS)
  }, [clear])
  const canCompare = picks.players.length >= MIN_COMPARED

  // Which graph the graph page shows: a line graph of the picked players, or
  // one of everyone.
  const [graphKind, setGraphKind] = useState<"line" | "lobby">("lobby")
  const noData = useMemo(() => statsWithNoData(initialData), [initialData])
  const canDrawLine =
    picks.stats.length === 1 &&
    picks.players.length > 0 &&
    picks.players.length <= MAX_LINES &&
    !noData.has(picks.stats[0])

  const { screen, startPicking, open, back, cancel } = useScreen({
    canOpen: {
      graph: graphKind === "line" ? canDrawLine : picks.stats.length > 0,
      compare: canCompare,
    },
    onCancel: forgetPicks,
  })

  const picking = useMemo<TablePicking | undefined>(() => {
    if (screen.step === "table") return undefined
    const rows = {
      rows: new Map(picks.players.map((player) => [player.id, colorOf(player)])),
      toggleRow: picks.togglePlayer,
    }
    if (screen.purpose === "compare") return { ...rows, maxRows: MAX_COMPARED }
    return {
      ...rows,
      maxRows: MAX_PLAYERS,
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

  // Loaded while picking too, for the button's preview.
  const needsSeries =
    canDrawLine &&
    screen.step !== "table" &&
    screen.purpose === "graph" &&
    (screen.step === "picking" || graphKind === "line")
  const series = useStatSeries({
    tournamentId: view.tournamentId,
    scope,
    stat: needsSeries ? picks.stats[0] : null,
    players: picks.players.map((player) => player.id),
    filters: shownFilters,
    rows,
  })

  // What a graph and a comparison both need.
  const page = {
    scope,
    rows,
    shownFilters,
    isStale: staleColumns !== undefined,
    picks,
    allPlayers,
    names,
    onBack: back,
  }

  return (
    <>
      <FilterBar matches={matches} filters={filters} onChange={changeFilters} failed={failed} />
      <section
        className="overflow-hidden rounded-panel bg-panel"
        data-heatmap={heatmap ? "" : undefined} // tints the cells (globals.css)
      >
        {screen.step === "open" ? (
          screen.purpose === "graph" ? (
            <GraphPage
              {...page}
              options={graphOptions}
              onOptionsChange={setGraphOptions}
              line={graphKind === "line" ? { series, noData } : undefined}
            />
          ) : (
            <ComparePage {...page} options={compareOptions} onOptionsChange={setCompareOptions} />
          )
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
              {screen.step === "picking" ? (
                <Button onClick={cancel}>Cancel</Button>
              ) : (
                <div className="flex gap-2">
                  {/* Just their icons on a phone, so the toolbar takes two rows. */}
                  <Button
                    title="Compare players"
                    className="max-[520px]:w-10 max-[520px]:px-0"
                    onClick={() => {
                      void loadComparePage()
                      startPicking("compare")
                    }}
                  >
                    <Users />
                    <span className="max-[520px]:sr-only">Compare</span>
                  </Button>
                  <Button
                    variant="primary"
                    title="Make a graph"
                    className="max-[520px]:w-10 max-[520px]:px-0"
                    onClick={() => {
                      void loadGraphPage()
                      startPicking("graph")
                    }}
                  >
                    <ChartLine />
                    <span className="max-[520px]:sr-only">Graph</span>
                  </Button>
                </div>
              )}
            </TableToolbar>
            {screen.step === "picking" && (
              <PickingTray
                {...(screen.purpose === "graph"
                  ? {
                      count: `${picks.stats.length} of ${MAX_STATS} stats, ${picks.players.length} of ${MAX_PLAYERS} players`,
                      hint: graphHint(picks.stats.length, picks.players.length),
                    }
                  : {
                      count: `${picks.players.length} of ${MAX_COMPARED} players`,
                      hint: compareHint(picks.players.length),
                    })}
                players={picks.players}
                names={names}
                onRemove={picks.togglePlayer}
              >
                {screen.purpose === "graph" ? (
                  <GraphButtons
                    picks={picks}
                    data={{ rows, matches: shownFilters.matches.length }}
                    line={{ series, noData, options: graphOptions.line }}
                    onOpen={(kind) => {
                      setGraphKind(kind)
                      open("graph")
                    }}
                  />
                ) : (
                  <Button variant="primary" disabled={!canCompare} onClick={() => open("compare")}>
                    {canCompare ? `Compare ${picks.players.length} players` : "Compare"}
                  </Button>
                )}
              </PickingTray>
            )}
            <DataTable table={table} staleColumns={staleColumns} flash={flash} />
          </>
        )}
      </section>
    </>
  )
}

// Some tournaments' replays have no builds in them, which isn't the same as
// nobody building. A line at 0 would say they didn't.
function statsWithNoData(rows: PlayerRow[]): ReadonlySet<string> {
  return new Set(rows.some((row) => row.buildsPlaced) ? [] : ["buildsPlaced"])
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

function compareHint(players: number): string {
  if (players === 0) return "Click two to five players."
  if (players < MIN_COMPARED) return "Pick at least one more."
  if (players === MAX_COMPARED) return "That’s the most you can compare."
  return "Add more, or compare these."
}
