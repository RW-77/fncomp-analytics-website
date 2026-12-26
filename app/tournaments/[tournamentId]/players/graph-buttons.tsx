"use client"

import type { ReactNode } from "react"

import { lineGraph, valueAt } from "./graph/lines"
import { axisRange, histogramBars, scatterPoints, statValue, type Dataset } from "./graph/math"
import { applicableOptions, MAX_LINES, type LineOptions } from "./graph/options"
import { COLORS } from "./graph/theme"
import { getStat, type PlayerStat } from "./stats"
import { colorOf, type PickedPlayer, type Picks } from "./use-picks"
import type { ShownSeries } from "./use-stat-series"

// The graphs the picks can make, each a button with a small live preview.
export function GraphButtons({
  picks: { stats, players },
  data,
  line,
  onOpen,
}: {
  picks: Picks
  data: Dataset
  line: { series: ShownSeries; options: LineOptions; noData: ReadonlySet<string> }
  onOpen: (graph: "line" | "lobby") => void
}) {
  const [first, second] = stats.map(getStat)
  const everyone = players.length > 0 ? `Everyone, ${players.length} highlighted` : "Everyone"
  if (!first) return <GraphButton title="Pick a stat first" note="Graphs appear here" />
  const openLobby = () => onOpen("lobby")
  if (second) {
    return (
      <GraphButton title="Scatterplot" note={everyone} onClick={openLobby}>
        <ScatterPreview data={data} x={first} y={second} players={players} />
      </GraphButton>
    )
  }
  const histogram = (
    <GraphButton title="Histogram" note={everyone} onClick={openLobby}>
      <HistogramPreview data={data} stat={first} players={players} />
    </GraphButton>
  )
  if (players.length === 0) return histogram
  const noLine = line.noData.has(first.key)
    ? `No data for ${first.label} here`
    : players.length > MAX_LINES
      ? `Up to ${MAX_LINES} players`
      : null
  return (
    <div className="flex flex-wrap gap-2 max-sm:w-full">
      {noLine ? (
        <GraphButton title="Line graph" note={noLine} />
      ) : (
        <GraphButton
          title="Line graph"
          note={players.length === 1 ? "Only this player" : `Only these ${players.length} players`}
          onClick={() => onOpen("line")}
        >
          <LinePreview {...line} players={players} />
        </GraphButton>
      )}
      {histogram}
    </div>
  )
}

function GraphButton({
  title,
  note,
  onClick,
  children,
}: {
  title: string
  note: string
  onClick?: () => void // without one it can't be pressed
  children?: ReactNode
}) {
  return (
    <button
      type="button"
      disabled={!onClick}
      onClick={onClick}
      className="flex min-h-[52px] cursor-pointer items-center gap-3 rounded-ctl border border-edge py-1 pr-3.5 pl-2 text-left whitespace-nowrap text-ink transition-colors hover:bg-lifted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white disabled:cursor-not-allowed disabled:pl-3.5 disabled:text-ink-2 disabled:hover:bg-transparent max-sm:w-full"
    >
      {children}
      <span>
        <span className="block text-table font-bold">{title}</span>
        <span className="block text-caption text-ink-2">{note}</span>
      </span>
    </button>
  )
}

const W = 112
const H = 44

// The line graph as it would open. Its frame is there while the events load.
function LinePreview({
  series: { shown },
  options,
  players,
}: {
  series: ShownSeries
  options: LineOptions
  players: PickedPlayer[]
}) {
  let paths: { player: PickedPlayer; path: string }[] = []
  if (shown) {
    const stat = getStat(shown.stat)
    const graph = lineGraph({
      stat,
      series: shown.series,
      options: applicableOptions(options, stat, players.length),
      ...shown.filters,
      lobbySize: shown.rows.length,
    })
    // Every couple of pixels is plenty at this size.
    const xs =
      graph.shape === "bins"
        ? graph.average.map((point) => point.x)
        : Array.from({ length: 57 }, (_, i) => graph.range[0] + (i / 56) * spanOf(graph.range))
    const drawn = players.flatMap((player) => {
      const line = graph.lines.get(player.id)
      return line ? [{ player, values: xs.map((x) => valueAt(line.points, graph.shape, x)) }] : []
    })
    const most = Math.max(...drawn.flatMap(({ values }) => values.map((y) => y ?? 0))) || 1
    paths = drawn.map(({ player, values }) => ({
      player,
      path: values
        .flatMap((y, i) => (y === null ? [] : [[(i / (xs.length - 1 || 1)) * W, y]]))
        .map(([x, y]) => `${x.toFixed(1)} ${(H - 2 - (y / most) * (H - 5)).toFixed(1)}`)
        .join("L"),
    }))
  }
  return (
    <Preview>
      {paths.map(({ player, path }) => (
        <path
          key={player.id}
          d={path && `M${path}`}
          fill="none"
          stroke={colorOf(player)}
          strokeWidth={1.75}
          strokeLinejoin="round"
        />
      ))}
      <path d={`M0 ${H - 0.5}H${W}`} stroke={COLORS.axis} />
    </Preview>
  )
}

const spanOf = ([from, to]: [number, number]) => to - from

type PreviewProps = { data: Dataset; players: PickedPlayer[] }

function HistogramPreview({ data, stat, players }: PreviewProps & { stat: PlayerStat }) {
  const values = data.rows.flatMap((row) => statValue(row, stat, data) ?? [])
  const { bars } = histogramBars(values, 10)
  if (bars.length === 0) return null
  const low = bars[0].from
  const span = bars[bars.length - 1].to - low
  const most = Math.max(...bars.map((bar) => bar.count))
  return (
    <Preview>
      {bars.map((bar, i) => (
        <rect
          key={i}
          x={((bar.from - low) / span) * W}
          width={((bar.to - bar.from) / span) * W - 1.5}
          y={H - 1 - (bar.count / most) * (H - 10)}
          height={(bar.count / most) * (H - 10)}
          fill={COLORS.mark}
          fillOpacity={0.6}
        />
      ))}
      {players.map((player) => {
        const value = statValue(
          data.rows.find((row) => row.epicId === player.id),
          stat,
          data,
        )
        if (value === null) return null
        const x = 1 + ((value - low) / span) * (W - 2)
        return (
          <line
            key={player.id}
            x1={x}
            x2={x}
            y1={2}
            y2={H - 1}
            stroke={colorOf(player)}
            strokeWidth={2}
          />
        )
      })}
      <path d={`M0 ${H - 0.5}H${W}`} stroke={COLORS.axis} />
    </Preview>
  )
}

function ScatterPreview({ data, x, y, players }: PreviewProps & { x: PlayerStat; y: PlayerStat }) {
  const points = scatterPoints(data, x, y, false)
  if (points.length === 0) return null
  const [left, right] = axisRange(points.map((p) => p.x))
  const [bottom, top] = axisRange(points.map((p) => p.y))
  const picked = new Map(players.map((player) => [player.id, player]))
  // The picked ones last, so they're drawn on top.
  points.sort((a, b) => Number(picked.has(a.id)) - Number(picked.has(b.id)))
  return (
    <Preview>
      {points.map((point) => {
        const player = picked.get(point.id)
        return (
          <circle
            key={point.id}
            cx={2 + ((point.x - left) / (right - left)) * (W - 4)}
            cy={H - 2 - ((point.y - bottom) / (top - bottom)) * (H - 4)}
            r={player ? 3 : 1.5}
            fill={player ? colorOf(player) : COLORS.mark}
            fillOpacity={player ? 1 : 0.75}
          />
        )
      })}
      <path d={`M0.5 0V${H - 0.5}H${W}`} fill="none" stroke={COLORS.axis} />
    </Preview>
  )
}

const Preview = ({ children }: { children: ReactNode }) => (
  <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden className="shrink-0">
    {children}
  </svg>
)
