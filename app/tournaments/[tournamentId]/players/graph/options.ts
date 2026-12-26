import { DISTANCE_COLUMNS } from "@/lib/stat-capabilities"

import { isRatio, type PlayerStat } from "../stats"

// What the graph page's controls change, and what each graph starts with.

export type HistogramOptions = {
  view: "histogram" | "leaderboard"
  perMatch: boolean
  bars: number
  median: boolean
  lowestFirst: boolean
  ranks: [number, number]
}

export type ScatterOptions = {
  perMatch: boolean
  guides: "medians" | "ratios" | "none"
  trend: boolean
}

export type LineAxis = "time" | "distance" | "match"

export type LineOptions = {
  axis: LineAxis
  view: Record<LineAxis, "total" | "bins"> // each axis remembers its own
  minutes: number // a bin's size, by match time
  meters: number // and by distance
  perMatch: boolean
  average: boolean
  bars: boolean // each match as bars rather than a line
}

export const MAX_LINES = 10
export const MAX_BAR_PLAYERS = 5

// The options as they apply to a stat and a number of players. What was chosen
// stays chosen, for when it applies again.
export function applicableOptions(
  options: LineOptions,
  stat: PlayerStat,
  players: number,
): LineOptions {
  const axis =
    options.axis === "distance" && !DISTANCE_COLUMNS.has(stat.key) ? "time" : options.axis
  // A ratio has no running total.
  const view = isRatio(stat) ? "bins" : options.view[axis]
  return {
    ...options,
    axis,
    view: { ...options.view, [axis]: view },
    bars: options.bars && axis === "match" && players <= MAX_BAR_PLAYERS,
  }
}

export type GraphOptions = {
  histogram: HistogramOptions
  scatter: ScatterOptions
  line: LineOptions
}

export const DEFAULT_OPTIONS: GraphOptions = {
  histogram: {
    view: "histogram",
    perMatch: false,
    bars: 10,
    median: true,
    lowestFirst: false,
    ranks: [1, 10],
  },
  scatter: { perMatch: false, guides: "medians", trend: true },
  line: {
    axis: "time",
    view: { time: "total", distance: "bins", match: "bins" },
    minutes: 2,
    meters: 50,
    perMatch: false,
    average: true,
    bars: false,
  },
}
