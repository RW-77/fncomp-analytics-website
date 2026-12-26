"use client"

import { useState, type PointerEvent } from "react"
import { scaleLinear } from "d3-scale"

import type { PlayerStat } from "../stats"
import { colorOf, type PickedPlayer } from "../use-picks"
import { valueAt, type LineGraph, type LinePoint } from "./lines"
import { textWidth } from "./measure"
import type { LineOptions } from "./options"
import {
  AxisName,
  axisTicks,
  EmptyGraph,
  HoverCard,
  LegendRow,
  XAxis,
  YGrid,
  type PlotProps,
} from "./svg"
import { AXIS_NAMES, formatLineValue, formatPlace, formatTick, valueName } from "./text"
import { COLORS, LABEL_SIZE, tabular } from "./theme"

const AVERAGE = "Lobby average"

// Something drawn across the plot: a player, or the lobby.
type Drawn = {
  key: string
  name: string
  color: string
  points: LinePoint[]
  eliminatedAt: number | null
  isAverage: boolean
}

// One stat for a few players, against match time, distance or match.
export function LinePlot({
  box,
  fonts,
  stat,
  graph,
  options,
  matchNumbers,
  players,
  names,
}: PlotProps & {
  stat: PlayerStat
  graph: LineGraph
  options: LineOptions // the ones that apply (applicableOptions)
  matchNumbers: number[] // of the selected matches
  players: PickedPlayer[]
  names: ReadonlyMap<string, string>
}) {
  // How far along the axis the pointer is, 0 to 1. A place on the axis could be
  // off it once the options or filters change.
  const [pointer, setPointer] = useState<number | null>(null)
  const { axis, bars } = options
  const byMatch = axis === "match"
  const cumulative = options.view[axis] === "total"
  const perMatch = options.perMatch && !byMatch
  const { range, shape } = graph
  if (range[0] === range[1]) {
    return (
      <EmptyGraph box={box} fonts={fonts}>
        {`Widen the ${axis === "time" ? "time window" : "distance range"} to see a line.`}
      </EmptyGraph>
    )
  }

  const drawn: Drawn[] = players.flatMap((player) => {
    const line = graph.lines.get(player.id)
    if (!line) return []
    const name = names.get(player.id) ?? "Unknown"
    return [{ key: player.id, name, color: colorOf(player), ...line, isAverage: false }]
  })
  if (options.average) {
    drawn.push({
      key: "average",
      name: AVERAGE,
      color: bars ? COLORS.mark : COLORS.ink2,
      points: graph.average,
      eliminatedAt: null,
      isAverage: true,
    })
  }
  // The average has a value for each step, so it's a line even among steps.
  const shapeOf = (line: Drawn) => (line.isAverage && shape === "steps" ? "slopes" : shape)
  const write = (value: number | null) => formatLineValue(stat, value, { perMatch, cumulative })

  // Each line is named where it ends. Bars have no ends, so they get a legend.
  const ends = bars
    ? []
    : drawn.flatMap((line) => {
        const last = line.points.findLast((point) => point.y !== null)
        return last ? [{ ...line, x: last.x, y: last.y! }] : []
      })
  const nameWidth = Math.max(0, ...ends.map((e) => textWidth(e.name, LABEL_SIZE, 600, fonts.text)))
  const valueWidth = cumulative
    ? Math.max(0, ...ends.map((e) => textWidth(write(e.y), LABEL_SIZE, 600, fonts.numbers))) + 10
    : 0
  const legend = bars ? layOutLegend(drawn, box, fonts.text) : { rows: [], height: 0 }

  const left = box.x + 48
  const top = box.y + legend.height + 24
  const plot = {
    x: left,
    y: top,
    w: box.x + box.w - left - (bars ? 8 : nameWidth + valueWidth + 28),
    h: box.y + box.h - 44 - top,
  }
  const most = Math.max(0, ...drawn.flatMap((line) => line.points.map((point) => point.y ?? 0)))
  const atY = scaleLinear([0, (most || 1) * 1.05], [plot.y + plot.h, plot.y])
  const slot = plot.w / (range[1] - range[0])
  // A match sits in the middle of its part of the axis.
  const atX = (x: number) => plot.x + (x - range[0] + (byMatch ? 0.5 : 0)) * slot
  const labels = spreadApart(
    ends.map((end) => ({ ...end, at: atY(end.y) })),
    LABEL_SIZE + 5,
    plot.y + plot.h - 2,
  )

  const hover = (event: PointerEvent<SVGRectElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    setPointer(Math.max(0, Math.min(1, (event.clientX - left) / width)))
  }
  const hovered = pointer === null ? null : placeAt(graph, pointer)
  const values =
    hovered === null
      ? []
      : drawn
          .map((line) => ({ ...line, y: valueAt(line.points, shapeOf(line), hovered) }))
          .sort((a, b) => (b.y ?? -1) - (a.y ?? -1))
  const barWidth = (slot * 0.78) / Math.max(1, drawn.length)
  const bottom = plot.y + plot.h

  return (
    <g>
      {legend.rows.map(({ key, ...row }) => (
        <LegendRow key={key} fonts={fonts} {...row} />
      ))}
      <YGrid
        plot={plot}
        ticks={axisTicks(stat, [0, atY.domain()[1]], 6)}
        at={atY}
        format={(value) => formatTick(stat, value)}
        fonts={fonts}
      />
      <AxisName fonts={fonts} x={box.x} y={plot.y - 12}>
        {valueName(stat, perMatch)}
      </AxisName>
      <XAxis
        plot={plot}
        name={AXIS_NAMES[axis]}
        ticks={
          byMatch
            ? matchTicks(matchNumbers.length, slot)
            : scaleLinear(range, [0, 1]).ticks(plot.w > 480 ? 8 : 5)
        }
        at={atX}
        format={(x) => (byMatch ? String(matchNumbers[x]) : x.toLocaleString())}
        fonts={fonts}
      />

      {bars
        ? drawn.map((line, i) =>
            line.points.map(
              ({ x, y }) =>
                y !== null && (
                  <rect
                    key={`${line.key} ${x}`}
                    x={atX(x) + (i - drawn.length / 2) * barWidth}
                    width={Math.max(1, barWidth - 1.5)}
                    y={atY(y)}
                    height={bottom - atY(y)}
                    fill={line.color}
                  />
                ),
            ),
          )
        : // The average first, so the players' lines are over it.
          drawn
            .toReversed()
            .map((line) => (
              <path
                key={line.key}
                d={pathOf(line.points, shapeOf(line) === "steps", atX, atY)}
                fill="none"
                stroke={line.color}
                strokeWidth={line.isAverage ? 2 : 2.25}
                strokeDasharray={line.isAverage ? "5 4" : undefined}
                strokeLinejoin="round"
              />
            ))}
      {!bars &&
        shape === "bins" &&
        drawn.map(
          (line) =>
            // A line of one point can't be seen without its dot.
            (!line.isAverage || graph.bins.length === 1) &&
            line.points.map(
              ({ x, y }) =>
                y !== null && (
                  <circle
                    key={`${line.key} ${x}`}
                    cx={atX(x)}
                    cy={atY(y)}
                    r={2.75}
                    fill={line.color}
                  />
                ),
            ),
        )}
      {drawn.map(
        ({ key, points, eliminatedAt, color }) =>
          eliminatedAt !== null && (
            <circle
              key={key}
              cx={atX(eliminatedAt)}
              cy={atY(valueAt(points, shape, eliminatedAt) ?? 0)}
              r={5}
              fill={COLORS.background}
              stroke={color}
              strokeWidth={2}
            />
          ),
      )}

      {labels.map((label) => {
        const edge = plot.x + plot.w
        const baseline = label.y + LABEL_SIZE * 0.35
        return (
          <g key={label.key} fontSize={LABEL_SIZE}>
            <path
              d={`M${atX(label.x)} ${label.at}H${edge + 4}L${edge + 16} ${label.y}`}
              fill="none"
              stroke={label.color}
              strokeOpacity={0.7}
              strokeDasharray={atX(label.x) < edge - 2 ? "1 3" : undefined}
            />
            <text
              x={edge + 21}
              y={baseline}
              fontFamily={fonts.text}
              fontWeight={label.isAverage ? 400 : 600}
              fill={label.color}
            >
              {label.name}
            </text>
            {cumulative && (
              <text
                x={box.x + box.w}
                y={baseline}
                textAnchor="end"
                fontFamily={fonts.numbers}
                fontWeight={600}
                fill={label.isAverage ? COLORS.ink2 : COLORS.ink}
                style={tabular}
              >
                {write(label.value)}
              </text>
            )}
          </g>
        )
      })}

      {hovered !== null && !bars && (
        <g data-screen-only pointerEvents="none">
          <line x1={atX(hovered)} x2={atX(hovered)} y1={plot.y} y2={bottom} stroke={COLORS.ink2} />
          {values.map(
            ({ key, y, color, isAverage }) =>
              y !== null &&
              !isAverage && (
                <circle
                  key={key}
                  cx={atX(hovered)}
                  cy={atY(y)}
                  r={4}
                  fill={color}
                  stroke={COLORS.background}
                  strokeWidth={1.5}
                />
              ),
          )}
        </g>
      )}
      <rect
        x={plot.x}
        y={plot.y}
        width={Math.max(0, plot.w)}
        height={plot.h}
        fill="transparent"
        onPointerMove={hover}
        onPointerDown={hover}
        onPointerLeave={() => setPointer(null)}
      />
      {hovered !== null && (
        <HoverCard
          bounds={plot}
          x={atX(hovered)}
          y={plot.y + plot.h * 0.35}
          title={formatPlace(graph, axis, hovered, matchNumbers)}
          rows={values.map(({ name, y, color }) => ({ label: name, value: write(y), color }))}
          fonts={fonts}
        />
      )}
    </g>
  )
}

// The place on the axis that's a share of the way along it. With bins, the
// middle of the one there, where its points are.
function placeAt({ range, shape, bins, average }: LineGraph, share: number): number {
  const x = range[0] + share * (range[1] - range[0])
  if (shape !== "bins") return x
  const bin = bins.findIndex(([, to]) => x < to)
  return average[bin === -1 ? bins.length - 1 : bin].x
}

// Every match's number, or every few where they'd run together.
function matchTicks(count: number, slot: number): number[] {
  const every = Math.ceil(22 / slot)
  return Array.from({ length: count }, (_, i) => i).filter((i) => i % every === 0)
}

function pathOf(
  points: LinePoint[],
  steps: boolean,
  atX: (x: number) => number,
  atY: (y: number) => number,
): string {
  let path = ""
  let broken = true // where a value is missing, so is the line
  for (const { x, y } of points) {
    if (y !== null) {
      const [left, top] = [atX(x).toFixed(1), atY(y).toFixed(1)]
      if (broken) path += `M${left} ${top}`
      else path += steps ? `H${left}V${top}` : `L${left} ${top}`
    }
    broken = y === null
  }
  return path
}

// Moves labels apart until none touch, keeping their order and staying above
// `lowest`.
function spreadApart<T extends { at: number; y: number }>(
  labels: T[],
  gap: number,
  lowest: number,
) {
  const spread = labels.map((label) => ({ ...label, value: label.y, y: label.at }))
  spread.sort((a, b) => a.at - b.at)
  for (let i = 1; i < spread.length; i++) {
    spread[i].y = Math.max(spread[i].y, spread[i - 1].y + gap)
  }
  let limit = lowest
  for (let i = spread.length - 1; i >= 0; i--) {
    spread[i].y = Math.min(spread[i].y, limit)
    limit = spread[i].y - gap
  }
  return spread
}

// A color and a name for each, side by side, on as many rows as they need.
function layOutLegend(drawn: Drawn[], box: { x: number; y: number; w: number }, font: string) {
  let x = 0
  let row = 0
  const rows = drawn.map(({ key, name, color }) => {
    const width = textWidth(name, LABEL_SIZE, 600, font) + 32
    if (x > 0 && x + width > box.w) {
      x = 0
      row++
    }
    const place = { key, name, color, x: box.x + x, y: box.y + row * 20 + 12 }
    x += width
    return place
  })
  return { rows, height: row * 20 + 30 }
}
