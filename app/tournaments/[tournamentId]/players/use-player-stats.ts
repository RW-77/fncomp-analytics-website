"use client"

import { useMemo, useRef, useState } from "react"
import { useDebouncedCallback } from "use-debounce"

import type { CellFlash } from "@/components/common/data-table"
import { DISTANCE_COLUMNS } from "@/lib/stat-capabilities"
import { DISTANCE_RANGE, TIME_RANGE, statsQueryString } from "@/lib/stats-query"
import type { DaySelection } from "@/lib/tournaments"
import type { PlayerRow } from "@/lib/types"

import { PLAYER_STATS } from "./stats"

export type Filters = { matches: string[]; distance: [number, number]; time: [number, number] }

type CacheEntry = { filters: Filters; rows: PlayerRow[] }
type Shown = CacheEntry & { previous: PlayerRow[] | null; version: number }

const sameRange = (a: [number, number], b: [number, number]) => a[0] === b[0] && a[1] === b[1]
const sameSet = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id) => b.includes(id))

const STAT_COLUMNS: ReadonlySet<string> = new Set(PLAYER_STATS.map((stat) => stat.key))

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

// The players tab's filters and the rows they give, loaded from /api/stats as
// the filters change.
export function usePlayerStats({
  tournamentId,
  region,
  day,
  matches,
  initialData,
}: {
  tournamentId: string
  region: string | null
  day: DaySelection | null
  matches: { id: string }[]
  initialData: PlayerRow[] // the rows for every match and the full ranges
}) {
  const allMatches = matches.map((match) => match.id)
  // What the controls show.
  const [filters, setFilters] = useState<Filters>(() => ({
    matches: allMatches,
    distance: DISTANCE_RANGE,
    time: TIME_RANGE,
  }))
  const queryFor = (f: Filters) => statsQueryString({ tournamentId, region, day, ...f }, allMatches)

  // The rows on screen and the filters they were computed for, which lag the
  // controls while a change loads. `previous` is the rows before them, for
  // flashing the cells that changed.
  const [shown, setShown] = useState<Shown>(() => ({
    filters,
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
    () => new Map<string, CacheEntry>([[queryFor(filters), { filters, rows: initialData }]]),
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

  // Picking matches loads at once; a slider waits until it pauses.
  const changeFilters = (change: Partial<Filters>) => {
    const next = { ...filters, ...change }
    setFilters(next)
    if (change.matches) {
      debouncedRequestStats.cancel()
      requestStats(next)
    } else debouncedRequestStats(next)
  }

  // While the controls are ahead of the rows on screen, the columns the
  // difference affects show as loading: only the distance stats when only
  // distance moved, every stat otherwise. This starts as soon as a slider
  // moves, before the debounced request goes out.
  const currentQuery = queryFor(filters)
  let staleColumns: ReadonlySet<string> | undefined
  if (currentQuery !== queryFor(shown.filters) && currentQuery !== failedQuery) {
    const onlyDistance =
      sameRange(filters.time, shown.filters.time) && sameSet(filters.matches, shown.filters.matches)
    staleColumns = onlyDistance ? DISTANCE_COLUMNS : STAT_COLUMNS
  }

  const flash = useMemo(() => changedCells(shown), [shown])

  return {
    filters,
    changeFilters,
    rows: shown.rows,
    // The filters `rows` were worked out for. Anything that says what the
    // numbers cover uses these, not `filters`, which can be ahead.
    shownFilters: shown.filters,
    staleColumns,
    flash,
    failed: currentQuery === failedQuery,
  }
}
