"use client"

import { useState } from "react"
import { scaleLinear } from "d3-scale"

import type { PlayerStat } from "../stats"
import { colorOf, type PickedPlayer } from "../use-picks"
import { histogramBars, median, statValue, type Dataset } from "./math"
import { textWidth } from "./measure"
import type { HistogramOptions } from "./options"
import { AxisName, axisTicks, EmptyGraph, HoverCard, XAxis, YGrid, type PlotProps } from "./svg"
import { formatBar, formatTick, formatValue, valueName } from "./text"
import { COLORS, LABEL_SIZE } from "./theme"

// How many players fall in each range of a stat, with the picked players and
// the median marked at their exact values.
export function Histogram({
  box,
  fonts,
  data,
  stat,
  options,
  players,
  names,
}: PlotProps & {
  data: Dataset
  stat: PlayerStat
  options: HistogramOptions
  players: PickedPlayer[]
  names: ReadonlyMap<string, string>
}) {
  const [hovered, setHovered] = useState<number | null>(null)
  const perMatch = options.perMatch
  const values = data.rows.flatMap((row) => statValue(row, stat, data, perMatch) ?? [])
  const { bars, whole } = histogramBars(values, options.bars)
  if (bars.length === 0) {
    return (
      <EmptyGraph box={box} fonts={fonts}>
        No player has this stat under these filters.
      </EmptyGraph>
    )
  }
  const low = bars[0].from
  const high = bars[bars.length - 1].to

  // A line down from each marker's name to the axis.
  const markers = players.flatMap((player) => {
    const row = data.rows.find((r) => r.epicId === player.id)
    const value = statValue(row, stat, data, perMatch)
    if (value === null) return []
    const text = names.get(player.id) ?? "Unknown"
    return [{ key: player.id, value, text, color: colorOf(player), weight: 600, dashed: false }]
  })
  if (options.median) {
    const value = median(values)
    markers.push({
      key: "median",
      value,
      text: `Median ${formatValue(stat, value, perMatch)}`,
      color: COLORS.ink2,
      weight: 400,
      dashed: true,
    })
  }
  markers.sort((a, b) => a.value - b.value)
  const widths = markers.map((m) => textWidth(m.text, LABEL_SIZE, m.weight, fonts.text) + 12)

  // A name starts at its line and runs right, so the plot ends early enough for
  // the last ones to fit. Narrowing it moves the lines, hence the few rounds.
  const left = box.x + 48
  let right = box.x + box.w - 12
  const x = () => scaleLinear([low, high], [left, right])
  for (let i = 0; i < 6; i++) {
    const at = x()
    const overrun = Math.max(
      ...markers.map((m, j) => at(m.value) + widths[j] - (box.x + box.w)),
      right + 12 - (box.x + box.w),
    )
    right -= overrun
  }
  const atX = x()

  // Names are stacked so that no line crosses one: from the right, each goes
  // above every name it would run into.
  const lanes = markers.map(() => 0)
  for (let i = markers.length - 1; i >= 0; i--) {
    for (let j = i + 1; j < markers.length; j++) {
      const reaches = atX(markers[j].value) < atX(markers[i].value) + widths[i]
      if (reaches) lanes[i] = Math.max(lanes[i], lanes[j] + 1)
    }
  }
  const laneCount = markers.length > 0 ? Math.max(...lanes) + 1 : 0
  const laneHeight = Math.min(LABEL_SIZE + 6, (box.h * 0.5) / Math.max(1, laneCount))

  const top = box.y + 26 + laneCount * laneHeight
  const plot = { x: left, y: top, w: right - left, h: box.y + box.h - 44 - top }
  const most = Math.max(...bars.map((bar) => bar.count))
  const atY = scaleLinear([0, most * 1.04], [plot.y + plot.h, plot.y])
  const hoveredBar = hovered === null ? undefined : bars[hovered]

  return (
    <g>
      <YGrid
        plot={plot}
        ticks={atY.ticks(Math.min(5, most)).filter(Number.isInteger)}
        at={atY}
        format={String}
        fonts={fonts}
      />
      <AxisName fonts={fonts} x={box.x} y={box.y + 12}>
        Players
      </AxisName>
      {bars.map((bar, i) => (
        <rect
          key={i}
          x={atX(bar.from) + 1}
          width={Math.max(1, atX(bar.to) - atX(bar.from) - 2)}
          y={atY(bar.count)}
          height={plot.y + plot.h - atY(bar.count)}
          fill={COLORS.mark}
          fillOpacity={hovered === i ? 0.75 : 0.5}
        />
      ))}
      <XAxis
        plot={plot}
        name={valueName(stat, perMatch)}
        ticks={axisTicks(stat, [low, high], plot.w > 700 ? 9 : 5).filter(
          (value) => !whole || Number.isInteger(value),
        )}
        at={atX}
        format={(value) => formatTick(stat, value)}
        fonts={fonts}
      />
      {markers.map((marker, i) => {
        const at = atX(marker.value)
        const nameTop = plot.y - 4 - (lanes[i] + 1) * laneHeight
        const line = { x1: at, x2: at, y1: nameTop + 2, y2: plot.y + plot.h }
        return (
          <g key={marker.key}>
            {!marker.dashed && <line {...line} stroke={COLORS.background} strokeWidth={4} />}
            <line
              {...line}
              stroke={marker.color}
              strokeWidth={marker.dashed ? 1.25 : 2}
              strokeDasharray={marker.dashed ? "2 4" : undefined}
            />
            <text
              x={at + 6}
              y={nameTop + laneHeight * 0.5 + LABEL_SIZE * 0.36}
              fontFamily={fonts.text}
              fontSize={Math.min(LABEL_SIZE, laneHeight - 1)}
              fontWeight={marker.weight}
              fill={marker.color}
            >
              {marker.text}
            </text>
          </g>
        )
      })}
      {bars.map((bar, i) => (
        <rect
          key={i}
          x={atX(bar.from)}
          width={atX(bar.to) - atX(bar.from)}
          y={plot.y}
          height={plot.h}
          fill="transparent"
          onPointerEnter={() => setHovered(i)}
          onPointerLeave={() => setHovered(null)}
        />
      ))}
      {hoveredBar && (
        <HoverCard
          bounds={plot}
          x={atX(hoveredBar.to) - 6}
          y={atY(hoveredBar.count)}
          title={formatBar(stat, hoveredBar, whole)}
          rows={[
            {
              label: hoveredBar.count === 1 ? "Player" : "Players",
              value: String(hoveredBar.count),
            },
          ]}
          fonts={fonts}
        />
      )}
    </g>
  )
}
