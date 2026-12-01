import { CUMULATIVE_DAY, type DaySelection } from "@/lib/tournaments"

// The players tab's filters as a GET /api/stats query. The client builds it
// and the route checks it with the same code here, so one set of filters is
// always one URL, and one CDN cache entry.
//
//   tournament  the tournament id
//   region, day the tab's resolved ?region and ?day (omitted when it has none)
//   matches     comma-separated match ids, sorted; omitted for every match
//               in the view, empty for none
//   distance    "min,max" meters, in 5 m steps; omitted for the full range
//   time        "min,max" minutes, in 0.5 min steps; omitted for the full range
//
// Weapons aren't a filter on the tab yet, so every weapon type counts.

export const DISTANCE_RANGE: [number, number] = [0, 400]
export const DISTANCE_STEP = 5
export const TIME_RANGE: [number, number] = [0, 30]
export const TIME_STEP = 0.5

export type StatsQuery = {
  tournamentId: string
  region: string | null
  day: DaySelection | null
  matches: string[] | null // null: every match in the view
  distance: [number, number]
  time: [number, number]
}

const isFullRange = (range: [number, number], full: [number, number]) =>
  range[0] === full[0] && range[1] === full[1]

// The query string for a set of filters, in its one normal form.
// `allMatches` is the view's match ids: selecting all of them is the same as
// leaving matches out.
export function statsQueryString(query: StatsQuery, allMatches: string[]): string {
  const params = new URLSearchParams({ tournament: query.tournamentId })
  if (query.region !== null) params.set("region", query.region)
  if (query.day !== null) params.set("day", String(query.day))
  const matches = query.matches === null ? null : [...new Set(query.matches)].sort()
  if (
    matches !== null &&
    !(matches.length === allMatches.length && allMatches.every((id) => matches.includes(id)))
  ) {
    params.set("matches", matches.join(","))
  }
  if (!isFullRange(query.distance, DISTANCE_RANGE)) params.set("distance", query.distance.join(","))
  if (!isFullRange(query.time, TIME_RANGE)) params.set("time", query.time.join(","))
  return params.toString()
}

function parseRange(
  value: string | null,
  full: [number, number],
  step: number,
): [number, number] | undefined {
  if (value === null) return full
  const parts = value.split(",")
  if (parts.length !== 2 || parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return undefined
  const [min, max] = parts.map(Number) as [number, number]
  const onStep = (n: number) => Number.isInteger(n / step)
  if (min < full[0] || max > full[1] || min > max || !onStep(min) || !onStep(max)) return undefined
  return [min, max]
}

// Parses a request's query, checking only its shape; the route checks the
// tournament, region, day and match ids against the database. A string is
// the reason it's malformed.
export function parseStatsQuery(params: URLSearchParams): StatsQuery | string {
  const tournamentId = params.get("tournament")
  if (!tournamentId || !/^[A-Za-z0-9_-]{1,100}$/.test(tournamentId))
    return "Missing or invalid tournament"

  const dayParam = params.get("day")
  let day: DaySelection | null = null
  if (dayParam !== null) {
    if (dayParam === CUMULATIVE_DAY) day = CUMULATIVE_DAY
    else if (/^[1-9]\d{0,2}$/.test(dayParam)) day = Number(dayParam)
    else return "Invalid day"
  }

  const matchesParam = params.get("matches")
  let matches: string[] | null = null
  if (matchesParam !== null) {
    matches = matchesParam === "" ? [] : matchesParam.split(",")
    if (matches.length > 500 || matches.some((id) => !/^[0-9a-f]{32}$/.test(id)))
      return "Invalid matches"
  }

  const distance = parseRange(params.get("distance"), DISTANCE_RANGE, DISTANCE_STEP)
  if (!distance) return "Invalid distance"
  const time = parseRange(params.get("time"), TIME_RANGE, TIME_STEP)
  if (!time) return "Invalid time"

  return { tournamentId, region: params.get("region"), day, matches, distance, time }
}
