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

export type GraphOptions = { histogram: HistogramOptions; scatter: ScatterOptions }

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
}
