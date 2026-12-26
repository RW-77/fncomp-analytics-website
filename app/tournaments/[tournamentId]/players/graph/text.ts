import { DISTANCE_COLUMNS } from "@/lib/stat-capabilities"
import { DISTANCE_RANGE, TIME_RANGE } from "@/lib/stats-query"
import type { DaySelection } from "@/lib/tournaments"

import { formatStat, isRatio, type PlayerStat } from "../stats"
import type { Filters } from "../use-player-stats"
import type { LineGraph } from "./lines"
import type { Bar, Range } from "./math"
import type { LineAxis, LineOptions } from "./options"

// The words and numbers a graph says about itself: its titles, its subtitle,
// and how values are written on it.

/* ---------- numbers ---------- */

export function formatValue(stat: PlayerStat, value: number | null, perMatch = false): string {
  if (value === null) return "–"
  if (perMatch && stat.kind === "count") {
    return value < 100 ? value.toFixed(1) : Math.round(value).toLocaleString()
  }
  return formatStat(stat, value)
}

// Along an axis, where the ticks are round numbers.
export function formatTick(stat: PlayerStat, value: number): string {
  if (stat.kind === "percent") return `${+value.toFixed(2)}%`
  if (stat.kind === "ratio") return String(+value.toFixed(2))
  if (stat.kind === "duration") {
    return value < 3600 ? `${Math.round(value / 60)}m` : `${+(value / 3600).toFixed(2)}h`
  }
  return value.toLocaleString()
}

// The values one bar of a histogram covers.
export function formatBar(stat: PlayerStat, { from, to }: Bar, whole: boolean): string {
  if (whole) {
    const [first, last] = [from + 0.5, to - 0.5]
    return first === last
      ? formatStat(stat, first)
      : `${formatStat(stat, first)}–${formatStat(stat, last)}`
  }
  // Enough decimals to tell one edge from the next.
  const digits = to - from >= 10 ? 0 : to - from >= 1 ? 1 : 2
  const edge = (value: number) =>
    stat.kind === "count"
      ? value.toLocaleString(undefined, { maximumFractionDigits: digits })
      : formatStat(stat, value)
  return `${edge(from)}–${edge(to)}`
}

// On a line graph, where averages and shares of a match aren't whole numbers,
// and a bin can hold less than a minute.
export function formatLineValue(
  stat: PlayerStat,
  value: number | null,
  { perMatch, cumulative }: { perMatch: boolean; cumulative: boolean },
): string {
  if (value !== null && stat.kind === "duration" && !cumulative) {
    const seconds = Math.round(value)
    return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
  }
  return formatValue(stat, value, perMatch || (value !== null && !Number.isInteger(value)))
}

// Where the pointer is on a line graph's x-axis.
export function formatPlace(
  { shape, bins }: LineGraph,
  axis: LineAxis,
  x: number,
  matchNumbers: number[],
): string {
  if (axis === "match") return `Match ${matchNumbers[x]}`
  const unit = axis === "time" ? "min" : "m"
  if (shape !== "bins") return `${axis === "time" ? x.toFixed(1) : Math.round(x)} ${unit}`
  const [from, to] = bins.find(([from, to]) => x >= from && x <= to)!
  return `${from}–${to} ${unit}`
}

/* ---------- titles ---------- */

export const valueName = (stat: PlayerStat, perMatch: boolean) =>
  perMatch && !isRatio(stat) ? `${stat.label} per match` : stat.label

export const histogramTitle = (stat: PlayerStat, perMatch: boolean) =>
  `${valueName(stat, perMatch)} distribution`

export function leaderboardTitle(
  stat: PlayerStat,
  [from, to]: Range, // the ranks shown
  { perMatch = false, lowestFirst = false } = {},
): string {
  const name = valueName(stat, perMatch)
  if (from === 1) return `${lowestFirst ? "Bottom" : "Top"} ${to} by ${name}`
  return `${name}, ranks ${from}–${to}${lowestFirst ? " (lowest first)" : ""}`
}

export const scatterTitle = (x: PlayerStat, y: PlayerStat) => `${y.label} vs ${x.label}`

export const AXIS_NAMES: Record<LineAxis, string> = {
  time: "Match time (min)",
  distance: "Distance (m)",
  match: "Match",
}

export function lineTitle({ label }: PlayerStat, options: LineOptions): string {
  const { axis } = options
  if (options.view[axis] === "total") {
    return `Cumulative ${label} by ${axis === "time" ? "match time" : axis}`
  }
  if (axis === "match") return `${label} by match`
  return axis === "time"
    ? `${label} per ${options.minutes} min of match time`
    : `${label} per ${options.meters} m of distance`
}

/* ---------- subtitle ---------- */

// What a view of the players tab covers before any filter.
export type Scope = {
  tournament: string
  region: string | null
  day: DaySelection | null
  matches: { id: string }[]
}

// Match numbers with runs shortened: "1–4, 6".
function matchNumbers(numbers: number[]): string {
  const runs: number[][] = []
  for (const number of numbers) {
    const run = runs.at(-1)
    if (run && run.at(-1) === number - 1) run.push(number)
    else runs.push([number])
  }
  return runs.map((run) => (run.length > 2 ? `${run[0]}–${run.at(-1)}` : run.join(", "))).join(", ")
}

const isFull = (range: Range, full: Range) => range[0] === full[0] && range[1] === full[1]

// The line under the title, and a second one, there only when something is
// narrowed, that says exactly how. `stats` are those on the graph: distance
// doesn't apply to all of them.
export function subtitle(
  scope: Scope,
  filters: Filters,
  stats: PlayerStat[],
): { base: string; filtered: string | null } {
  const total = scope.matches.length
  const numbers = scope.matches.flatMap(({ id }, i) => (filters.matches.includes(id) ? i + 1 : []))
  const allMatches = numbers.length === total

  const base = [scope.tournament]
  if (scope.region) base.push(scope.region)
  if (typeof scope.day === "number") base.push(`day ${scope.day}`)
  if (allMatches) base.push(total === 1 ? "1 match" : `all ${total} matches`)

  // The parts keep together when the line wraps, hence the non-breaking spaces.
  const narrowed: string[] = []
  if (!allMatches) {
    const noun = numbers.length === 1 ? "match" : "matches"
    narrowed.push(`${noun}\u00a0${matchNumbers(numbers)}\u00a0of\u00a0${total}`)
  }
  if (!isFull(filters.distance, DISTANCE_RANGE)) {
    const ignored = stats.filter((stat) => !DISTANCE_COLUMNS.has(stat.key)).map((s) => s.label)
    const names = ignored.length > 3 ? `${ignored.length} of these stats` : ignored.join(" or ")
    const note = ignored.length > 0 ? ` (distance doesn’t affect ${names})` : ""
    narrowed.push(`${filters.distance[0]}–${filters.distance[1]}\u00a0m${note}`)
  }
  if (!isFull(filters.time, TIME_RANGE)) {
    narrowed.push(`minutes\u00a0${filters.time[0]}–${filters.time[1]}`)
  }
  return {
    base: base.join(", "),
    filtered: narrowed.length > 0 ? `Filtered: ${narrowed.join(", ")}` : null,
  }
}
