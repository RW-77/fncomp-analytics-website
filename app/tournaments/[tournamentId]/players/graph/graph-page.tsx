"use client"

import { useDeferredValue, useMemo, useRef } from "react"

import type { PlayerRow } from "@/lib/types"

import { getStat } from "../stats"
import { MAX_PLAYERS, type Picks } from "../use-picks"
import type { Filters } from "../use-player-stats"
import type { ShownSeries } from "../use-stat-series"
import { GraphLayout, type Graph } from "./graph-layout"
import { HistogramControls, ScatterControls } from "./graph-options"
import { Histogram } from "./histogram"
import { Leaderboard } from "./leaderboard"
import { LinePage } from "./line-page"
import {
  axisRange,
  RATIO_LINES,
  rankPlayers,
  ratioLineSpan,
  scatterPoints,
  shownRanks,
  statValue,
  trendLine,
  type Dataset,
  type Point,
} from "./math"
import type { GraphOptions, ScatterOptions } from "./options"
import { Scatterplot } from "./scatterplot"
import {
  formatValue,
  histogramTitle,
  leaderboardTitle,
  scatterTitle,
  subtitle,
  type Scope,
} from "./text"
import type { Fonts } from "./theme"
import { useGraphFonts } from "./use-graph-fonts"

export type GraphPageProps = {
  scope: Scope
  rows: PlayerRow[]
  shownFilters: Filters // the ones `rows` were worked out for
  isStale: boolean // new rows are loading
  picks: Picks
  options: GraphOptions
  onOptionsChange: (options: GraphOptions) => void
  allPlayers: PlayerRow[] // whoever can be added, by name
  names: ReadonlyMap<string, string>
  onBack: () => void
}

// In the table's place once a graph is opened. With `line`, a line graph of the
// picked players. Otherwise one stat makes a histogram or a leaderboard, and
// two make a scatterplot.
export default function GraphPage({
  line,
  ...props
}: GraphPageProps & { line?: { series: ShownSeries; noData: ReadonlySet<string> } }) {
  const root = useRef<HTMLDivElement>(null)
  const letters = useMemo(
    () => [...new Set([...props.names.values()].join(""))].join(""),
    [props.names],
  )
  const fonts = useGraphFonts(root, letters)
  return (
    <div ref={root} className="min-h-[600px]">
      {fonts &&
        (line ? (
          <LinePage {...props} {...line} fonts={fonts} />
        ) : (
          <LobbyGraphPage {...props} fonts={fonts} />
        ))}
    </div>
  )
}

// The graphs of everyone, drawn from the table's rows.
function LobbyGraphPage({
  scope,
  rows,
  shownFilters,
  options: currentOptions,
  onOptionsChange,
  picks,
  names,
  fonts,
  ...layout
}: GraphPageProps & { fonts: Fonts }) {
  // Placing labels takes a moment, so the controls don't wait for it.
  const options = useDeferredValue(currentOptions)
  const data = useMemo<Dataset>(
    () => ({ rows, matches: shownFilters.matches.length }),
    [rows, shownFilters],
  )
  const stats = picks.stats.map(getStat)
  const isScatter = stats.length === 2
  const drawn = isScatter
    ? scatterGraph({ data, stats, options: options.scatter, picks, fonts })
    : statGraph({ data, stats, options: options.histogram, picks, fonts, names })
  const { perMatch } = options.histogram
  return (
    <GraphLayout
      {...layout}
      graph={{ ...drawn, subtitle: subtitle(scope, shownFilters, stats) }}
      controls={
        isScatter ? (
          <ScatterControls
            stats={picks.stats}
            onStatsChange={picks.setStats}
            options={currentOptions.scatter}
            onChange={(scatter) => onOptionsChange({ ...currentOptions, scatter })}
          />
        ) : (
          <HistogramControls
            stat={picks.stats[0]}
            onStatChange={(stat) => picks.setStats([stat])}
            options={currentOptions.histogram}
            onChange={(histogram) => onOptionsChange({ ...currentOptions, histogram })}
            playerCount={rankPlayers(data, stats[0]).length}
          />
        )
      }
      picks={picks}
      players={{ most: MAX_PLAYERS }}
      detail={
        isScatter
          ? undefined
          : (id) => {
              const row = rows.find((r) => r.epicId === id)
              return formatValue(stats[0], statValue(row, stats[0], data, perMatch), perMatch)
            }
      }
      names={names}
      fonts={fonts}
    />
  )
}

type DrawnGraph = Omit<Graph, "subtitle">
type GraphInput<O> = {
  data: Dataset
  stats: ReturnType<typeof getStat>[]
  options: O
  picks: Picks
  fonts: Fonts
}

function statGraph({
  data,
  stats: [stat],
  options,
  picks,
  fonts,
  names,
}: GraphInput<GraphOptions["histogram"]> & { names: ReadonlyMap<string, string> }): DrawnGraph {
  const shared = { data, stat, options, players: picks.players, fonts }
  if (options.view === "histogram") {
    return {
      title: histogramTitle(stat, options.perMatch),
      note: "",
      draw: (box) => <Histogram box={box} names={names} {...shared} />,
    }
  }
  const ranked = rankPlayers(data, stat, options)
  return {
    title: leaderboardTitle(stat, shownRanks(options.ranks, ranked.length), options),
    note: "",
    draw: (box) => (
      <Leaderboard box={box} ranked={ranked} onToggle={picks.togglePlayer} {...shared} />
    ),
  }
}

function scatterGraph({
  data,
  stats: [x, y],
  options,
  picks,
  fonts,
}: GraphInput<ScatterOptions>): DrawnGraph {
  const points = scatterPoints(data, x, y, options.perMatch)
  return {
    title: scatterTitle(x, y),
    note: scatterNote(points, x.label, y.label, options),
    draw: (box) => (
      <Scatterplot
        box={box}
        points={points}
        xStat={x}
        yStat={y}
        options={options}
        players={picks.players}
        onToggle={picks.togglePlayer}
        fonts={fonts}
      />
    ),
  }
}

// Says what the lines are, or why there are none.
function scatterNote(points: Point[], x: string, y: string, options: ScatterOptions): string {
  if (points.length === 0) return ""
  const notes = []
  if (options.guides === "medians") notes.push("Dotted lines are medians.")
  if (options.trend) {
    notes.push(
      trendLine(points)
        ? `Trend line fits all ${points.length} players.`
        : "Not enough variation to fit a trend line.",
    )
  }
  if (options.guides === "ratios") {
    const xRange = axisRange(points.map((p) => p.x))
    const yRange = axisRange(points.map((p) => p.y))
    const crosses = RATIO_LINES.some((times) => ratioLineSpan(times, xRange, yRange))
    notes.push(
      crosses
        ? `Dashed lines show ${y} as a multiple of ${x}.`
        : "No ratio line crosses this graph.",
    )
  }
  return notes.join(" ")
}
