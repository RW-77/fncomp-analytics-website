import { DISTANCE_COLUMNS, isStatColumn } from "@/lib/stat-capabilities"
import {
  DISTANCE_RANGE,
  parseStatsQuery,
  statsQueryString,
  type StatsQuery,
} from "@/lib/stats-query"

// A line graph's data as a GET /api/stats/series query: the players tab's
// filters as /api/stats has them (lib/stats-query.ts), and
//
//   stat     a stat's key, such as damageDealt
//   players  comma-separated epic ids, sorted, 1 to 10

export const MAX_SERIES_PLAYERS = 10

export type SeriesQuery = StatsQuery & { stat: string; players: string[] }

// In its one normal form, like statsQueryString. A stat with no distances
// leaves the distance filter out, as it changes nothing.
export function seriesQueryString(query: SeriesQuery, allMatches: string[]): string {
  const distance = DISTANCE_COLUMNS.has(query.stat) ? query.distance : DISTANCE_RANGE
  const params = new URLSearchParams(statsQueryString({ ...query, distance }, allMatches))
  params.set("stat", query.stat)
  params.set("players", [...new Set(query.players)].sort().join(","))
  return params.toString()
}

// A string is the reason it's malformed.
export function parseSeriesQuery(params: URLSearchParams): SeriesQuery | string {
  const base = parseStatsQuery(params)
  if (typeof base === "string") return base
  const stat = params.get("stat")
  if (!stat || !isStatColumn(stat)) return "Missing or invalid stat"
  const players = params.get("players")?.split(",") ?? []
  if (players.length < 1 || players.length > MAX_SERIES_PLAYERS) return "Pick 1 to 10 players"
  if (players.some((id) => !/^[0-9a-f]{32}$/.test(id))) return "Invalid players"
  return { ...base, stat, players }
}
