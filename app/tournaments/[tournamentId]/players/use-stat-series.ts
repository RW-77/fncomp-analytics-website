"use client"

import { useEffect, useMemo, useState } from "react"

import { seriesQueryString } from "@/lib/series-query"
import type { StatSeries } from "@/lib/stat-series"
import type { PlayerRow } from "@/lib/types"

import type { Scope } from "./graph/text"
import type { Filters } from "./use-player-stats"

// Numbers for a line graph, with what they're for.
type Loaded = { series: StatSeries; stat: string; filters: Filters; rows: PlayerRow[] }

export type ShownSeries = {
  shown: Loaded | null // the last to load, which can be behind what's chosen
  isLoading: boolean
  failed: boolean
  retry: () => void
}

// Clicking a few players in a row asks once.
const WAIT = 150

// The events behind a stat for the picked players, from /api/stats/series.
// Whatever has loaded is kept, so adding a player asks for that one alone, and
// going back to a stat or a filter asks for nothing.
export function useStatSeries({
  tournamentId,
  scope,
  stat,
  players,
  filters,
  rows,
}: {
  tournamentId: string
  scope: Scope
  stat: string | null // null when there's no line graph to load
  players: string[] // epic ids
  filters: Filters // the ones `rows` were worked out for
  rows: PlayerRow[]
}): ShownSeries {
  const [loaded, setLoaded] = useState<ReadonlyMap<string, StatSeries>>(new Map())
  const [failedQuery, setFailedQuery] = useState<string | null>(null)

  const isWanted = stat !== null && players.length > 0
  const queryFor = (stat: string, players: string[]) =>
    seriesQueryString(
      { tournamentId, region: scope.region, day: scope.day, ...filters, stat, players },
      scope.matches.map((match) => match.id),
    )
  // Everything but the players: what one entry of `loaded` is for.
  const key = isWanted ? queryFor(stat, []) : null
  const series = key === null ? undefined : loaded.get(key)
  const missing = players.filter((id) => !series?.players[id])
  const query = isWanted && missing.length > 0 ? queryFor(stat, missing) : null

  // Choosing something else forgets the failure, so choosing it again retries.
  if (failedQuery !== null && query !== failedQuery) setFailedQuery(null)

  useEffect(() => {
    if (key === null || query === null || query === failedQuery) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/stats/series?${query}`, { signal: controller.signal })
        if (!response.ok) throw new Error(`/api/stats/series failed: ${response.status}`)
        const more = (await response.json()) as StatSeries
        setLoaded((loaded) => {
          // A live tournament can have a new match since the last request. The
          // players from before it are then loaded again.
          const had = loaded.get(key)
          const kept = had?.matches.join() === more.matches.join() ? had.players : {}
          return new Map(loaded).set(key, { ...more, players: { ...kept, ...more.players } })
        })
      } catch (error) {
        if (controller.signal.aborted) return
        console.error(error)
        setFailedQuery(query)
      }
    }, WAIT)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [key, query, failedQuery])

  const current = useMemo<Loaded | null>(
    () => (series && query === null && stat !== null ? { series, stat, filters, rows } : null),
    [series, query, stat, filters, rows],
  )
  const [last, setLast] = useState<Loaded | null>(null)
  if (current && current !== last) setLast(current)
  // With nothing to draw, there's nothing to keep showing either.
  if (!isWanted && last) setLast(null)

  return {
    shown: isWanted ? (current ?? last) : null,
    isLoading: query !== null && query !== failedQuery,
    failed: query !== null && query === failedQuery,
    retry: () => setFailedQuery(null),
  }
}
