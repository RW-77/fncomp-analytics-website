import type { PlayerRow } from "@/lib/types"

import { isRatio, type PlayerStat } from "../stats"

// The numbers behind the graphs. Nothing here draws anything or knows about
// the page, so math.test.ts can cover all of it.

// The rows to draw and how many matches they cover.
export type Dataset = { rows: PlayerRow[]; matches: number }

export type Range = [number, number]

// A player's number, or null if they have none (a ratio with nothing to divide
// by). Per match divides a total by the number of matches selected.
export function statValue(
  row: PlayerRow | undefined,
  stat: PlayerStat,
  data: Dataset,
  perMatch = false,
): number | null {
  const value: unknown = row?.[stat.key]
  if (typeof value !== "number" || !Number.isFinite(value)) return null
  return perMatch && !isRatio(stat) ? value / data.matches : value
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2
}

/* ---------- histogram ---------- */

export type Bar = { from: number; to: number; count: number }

// Splits the values into about `wanted` bars of equal width. Whole numbers
// close together (elims, say) get bars a whole number wide, or some bars would
// cover more values than others; there the edges sit halfway between values.
export function histogramBars(values: number[], wanted: number): { bars: Bar[]; whole: boolean } {
  if (values.length === 0) return { bars: [], whole: false }
  const low = Math.min(...values)
  const high = Math.max(...values)
  const whole = values.every(Number.isInteger) && high - low < wanted * 10
  const width = whole
    ? Math.max(1, Math.ceil((high - low + 1) / wanted))
    : (high - low) / wanted || 1
  const start = whole ? low - 0.5 : low
  const count = whole ? Math.ceil((high - low + 1) / width) : wanted
  const bars = Array.from({ length: count }, (_, i) => ({
    from: start + i * width,
    to: start + (i + 1) * width,
    count: 0,
  }))
  // A bar holds its lower edge but not its upper one, except the last bar.
  for (const value of values) {
    bars[Math.min(count - 1, Math.floor((value - start) / width))].count++
  }
  return { bars, whole }
}

/* ---------- leaderboard ---------- */

export type RankedPlayer = { id: string; name: string; value: number; rank: number }

// Everyone with a value, ranked. Ties keep the order of the rows, as they do
// in the table.
export function rankPlayers(
  data: Dataset,
  stat: PlayerStat,
  { perMatch = false, lowestFirst = false } = {},
): RankedPlayer[] {
  return data.rows
    .flatMap((row) => {
      const value = statValue(row, stat, data, perMatch)
      return value === null ? [] : [{ id: row.epicId, name: row.player, value }]
    })
    .sort((a, b) => (lowestFirst ? a.value - b.value : b.value - a.value))
    .map((player, i) => ({ ...player, rank: i + 1 }))
}

export const MAX_RANKS = 20

// The part of the asked-for ranks that exists among `total` players, or the
// last ranks there are if none of it does.
export function shownRanks([from, to]: Range, total: number): Range {
  if (from <= total) return [from, Math.min(to, total)]
  return [Math.max(1, total - (to - from)), total]
}

// The ranks after typing a number into one of the two fields. What was typed
// wins, and the other end moves if it has to.
export function typedRanks(
  [from, to]: Range,
  field: "from" | "to",
  typed: number,
  total: number,
): Range {
  const value = Math.max(1, Math.min(total, Math.round(typed)))
  const length = to - from
  if (field === "from") {
    if (value > to) return [value, Math.min(total, value + length)]
    return [value, Math.min(to, value + MAX_RANKS - 1)]
  }
  if (value < from) return [Math.max(1, value - length), value]
  return [Math.max(from, value - MAX_RANKS + 1), value]
}

/* ---------- scatterplot ---------- */

export type Point = { id: string; name: string; x: number; y: number }

// One point per player who has both stats.
export function scatterPoints(
  data: Dataset,
  xStat: PlayerStat,
  yStat: PlayerStat,
  perMatch: boolean,
): Point[] {
  return data.rows.flatMap((row) => {
    const x = statValue(row, xStat, data, perMatch)
    const y = statValue(row, yStat, data, perMatch)
    return x === null || y === null ? [] : [{ id: row.epicId, name: row.player, x, y }]
  })
}

export type TrendLine = { slope: number; intercept: number; r: number }

// The least-squares line of y on x, and Pearson's r. null when there's no line
// to fit: fewer than 3 points, or everyone level on one of the stats.
export function trendLine(points: { x: number; y: number }[]): TrendLine | null {
  const n = points.length
  if (n < 3) return null
  const meanX = points.reduce((sum, p) => sum + p.x, 0) / n
  const meanY = points.reduce((sum, p) => sum + p.y, 0) / n
  let xx = 0
  let yy = 0
  let xy = 0
  for (const p of points) {
    xx += (p.x - meanX) ** 2
    yy += (p.y - meanY) ** 2
    xy += (p.x - meanX) * (p.y - meanY)
  }
  if (xx === 0 || yy === 0) return null
  const slope = xy / xx
  return { slope, intercept: meanY - slope * meanX, r: xy / Math.sqrt(xx * yy) }
}

// An axis that covers the values with a little room at each end. When no value
// is negative the room below them stops just short of zero.
export function axisRange(values: number[]): Range {
  const low = Math.min(...values)
  const high = Math.max(...values)
  const room = (high - low) * 0.06 || 1
  return [low >= 0 && low - room < 0 ? -room * 0.35 : low - room, high + room]
}

export const RATIO_LINES = [0.5, 1, 2]

// Where y = times × x runs through the plot, as its first and last x. null when
// it never does, or only cuts a corner.
export function ratioLineSpan(times: number, [x0, x1]: Range, [y0, y1]: Range): Range | null {
  const from = Math.max(x0, y0 / times)
  const to = Math.min(x1, y1 / times)
  const crosses = to - from > (x1 - x0) * 0.04 && ((to - from) * times) / (y1 - y0) > 0.04
  return crosses ? [from, to] : null
}
