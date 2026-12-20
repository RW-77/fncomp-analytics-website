"use client"

import { useMemo, useRef, useState } from "react"
import { useDebouncedCallback } from "use-debounce"

import { DataTable, type CellFlash } from "@/components/common/data-table"
import { SliderRange } from "@/components/common/slider-range"
import { usePreference } from "@/lib/preferences"
import { DISTANCE_COLUMNS } from "@/lib/stat-capabilities"
import {
  DISTANCE_RANGE,
  DISTANCE_STEP,
  TIME_RANGE,
  TIME_STEP,
  statsQueryString,
} from "@/lib/stats-query"
import type { DaySelection } from "@/lib/tournaments"
import type { PlayerRow } from "@/lib/types"

import { columns } from "./columns"
import { MatchSelect } from "./match-select"

type Filters = { matches: string[]; distance: [number, number]; time: [number, number] }
type CacheEntry = { filters: Filters; rows: PlayerRow[] }
type Shown = CacheEntry & { previous: PlayerRow[] | null; version: number }

const sameRange = (a: [number, number], b: [number, number]) => a[0] === b[0] && a[1] === b[1]
const sameSet = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id) => b.includes(id))

const getPlayerRowId = (row: PlayerRow) => row.epicId

// Every stat column: all but the rank and the player.
const STAT_COLUMNS: ReadonlySet<string> = new Set(
  columns.flatMap((c) =>
    "accessorKey" in c && c.accessorKey !== "player" ? [String(c.accessorKey)] : [],
  ),
)

// The stat cells whose value differs from the rows shown before, by player.
function changedCells({ rows, previous, version }: Shown): CellFlash {
  const cells = new Set<string>()
  if (previous) {
    const before = new Map(previous.map((row) => [row.epicId, row]))
    for (const row of rows) {
      const old = before.get(row.epicId)
      if (!old) continue
      for (const column of STAT_COLUMNS) {
        if (row[column] !== old[column]) cells.add(`${row.epicId}:${column}`)
      }
    }
  }
  return { version, cells }
}

interface Props {
  tournamentId: string
  region: string | null
  day: DaySelection | null
  matches: Array<{ id: string; label: string }>
  initialData: PlayerRow[]
}

export default function TournamentStatsClient({
  tournamentId,
  region,
  day,
  matches,
  initialData,
}: Props) {
  const allMatches = matches.map((match) => match.id)
  const [selectedMatches, setSelectedMatches] = useState<string[]>(allMatches)
  const [distanceRange, setDistanceRange] = useState<[number, number]>(DISTANCE_RANGE)
  const [timeRange, setTimeRange] = useState<[number, number]>(TIME_RANGE)
  const queryFor = (f: Filters) =>
    statsQueryString(
      { tournamentId, region, day, matches: f.matches, distance: f.distance, time: f.time },
      allMatches,
    )

  // The rows on screen and the filters they were computed for, which lag the
  // controls while a change loads. `previous` is the rows before them, for
  // flashing the cells that changed.
  const [shown, setShown] = useState<Shown>(() => ({
    filters: { matches: allMatches, distance: DISTANCE_RANGE, time: TIME_RANGE },
    rows: initialData,
    previous: null,
    version: 0,
  }))
  const [failedQuery, setFailedQuery] = useState<string | null>(null)

  // Fetching is single-flight: at most one /api/stats request per tab is in
  // flight. Filter changes made while one runs only replace `wanted`, and when
  // it lands the newest wanted query goes next. Firing a request per change
  // instead stacks them up on the server, where each one's ~15 queries queue
  // for the same database pool, and the newest waits behind all the stale ones.
  // Responses are kept by query string, so returning to a combination is
  // instant. Seeded with the opening table, the default filters' response.
  const [cache] = useState(
    () =>
      new Map<string, CacheEntry>([
        [
          queryFor({ matches: allMatches, distance: DISTANCE_RANGE, time: TIME_RANGE }),
          {
            filters: { matches: allMatches, distance: DISTANCE_RANGE, time: TIME_RANGE },
            rows: initialData,
          },
        ],
      ]),
  )
  const wanted = useRef<string | null>(null)
  const wantedFilters = useRef<Filters | null>(null)
  const inFlight = useRef(false)

  const show = ({ filters, rows }: CacheEntry) =>
    setShown((prev) =>
      prev.rows === rows ? prev : { filters, rows, previous: prev.rows, version: prev.version + 1 },
    )

  const run = async (query: string, filters: Filters) => {
    inFlight.current = true
    try {
      const response = await fetch(`/api/stats?${query}`)
      if (!response.ok) throw new Error(`/api/stats failed: ${response.status}`)
      const entry = { filters, rows: (await response.json()) as PlayerRow[] }
      cache.set(query, entry)
      if (query === wanted.current) show(entry)
    } catch (err) {
      console.error(err)
      // Give up on this query (and stop showing it as loading) rather than
      // retrying it in a loop; changing the filters back to it tries again.
      if (query === wanted.current) {
        wanted.current = null
        setFailedQuery(query)
      }
    } finally {
      inFlight.current = false
    }
    const next = wanted.current === null ? null : wantedFilters.current
    if (next) requestStats(next)
  }

  const requestStats = (filters: Filters) => {
    const query = queryFor(filters)
    wanted.current = query
    wantedFilters.current = filters
    setFailedQuery(null)
    const cached = cache.get(query)
    if (cached) show(cached)
    else if (!inFlight.current) run(query, filters)
  }

  const debouncedRequestStats = useDebouncedCallback(requestStats, 200)

  const handleMatchesChange = (newMatches: string[]) => {
    setSelectedMatches(newMatches)
    debouncedRequestStats.cancel()
    requestStats({ matches: newMatches, distance: distanceRange, time: timeRange })
  }

  const handleDistanceChange = (newDistance: [number, number]) => {
    setDistanceRange(newDistance)
    debouncedRequestStats({ matches: selectedMatches, distance: newDistance, time: timeRange })
  }

  const handleTimeChange = (newTime: [number, number]) => {
    setTimeRange(newTime)
    debouncedRequestStats({ matches: selectedMatches, distance: distanceRange, time: newTime })
  }

  // While the controls are ahead of the rows on screen, the columns the
  // difference affects show as loading: only the distance stats when only
  // distance moved, every stat otherwise. This starts as soon as a slider
  // moves, before the debounced request goes out.
  const currentQuery = queryFor({
    matches: selectedMatches,
    distance: distanceRange,
    time: timeRange,
  })
  let staleColumns: ReadonlySet<string> | undefined
  if (currentQuery !== queryFor(shown.filters) && currentQuery !== failedQuery) {
    const onlyDistance =
      sameRange(timeRange, shown.filters.time) && sameSet(selectedMatches, shown.filters.matches)
    staleColumns = onlyDistance ? DISTANCE_COLUMNS : STAT_COLUMNS
  }

  const flash = useMemo(() => changedCells(shown), [shown])

  // On by default; remembered per browser (an account preference once
  // there are accounts — see lib/preferences.ts).
  const [heatmap, setHeatmap] = usePreference("players-heatmap", true)

  // Floating primary filters — all on one horizontal row (lg+), fixed-size and
  // left-aligned so they don't span the table width. Bottoms align so the
  // Matches pill and the two slider tracks share a baseline.
  const filters = (
    <div className="mb-2.5 flex flex-col gap-3 lg:flex-row lg:items-end">
      <div className="w-full lg:w-40 lg:shrink-0">
        <MatchSelect
          items={matches}
          selectedIds={selectedMatches}
          onSelectionChange={handleMatchesChange}
        />
      </div>

      <div className="w-full lg:w-56 lg:shrink-0">
        <SliderRange
          label="Distance"
          value={distanceRange}
          onValueChange={handleDistanceChange}
          min={DISTANCE_RANGE[0]}
          max={DISTANCE_RANGE[1]}
          step={DISTANCE_STEP}
          unit="m"
        />
      </div>

      <div className="w-full lg:w-56 lg:shrink-0">
        <SliderRange
          label="Time Window"
          value={timeRange}
          onValueChange={handleTimeChange}
          min={TIME_RANGE[0]}
          max={TIME_RANGE[1]}
          step={TIME_STEP}
          unit="min"
        />
      </div>
    </div>
  )

  return (
    <>
      {filters}
      {/* .players-table carries this table's type and row-height tokens
          (--tbl-*, globals.css), so they don't reach the leaderboard's table;
          data-heatmap turns on the percentile tint. */}
      <div className="players-table" data-heatmap={heatmap ? "" : undefined}>
        <DataTable
          columns={columns}
          data={shown.rows}
          getRowId={getPlayerRowId}
          brand
          heatmap={{ on: heatmap, onChange: setHeatmap }}
          initialSorting={[{ id: "eliminations", desc: true }]}
          staleColumns={staleColumns}
          flash={flash}
        />
      </div>
    </>
  )
}
